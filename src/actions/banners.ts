"use server";

import {
  ActionError,
  actionFailure,
  sessionExpiredFailure,
} from "@/lib/action-result";
import { getSession } from "@/lib/auth";
import {
  BANNER_WHATSAPP_MESSAGE_MAX_LENGTH,
  buildBannerLink,
  normalizeSafeExternalUrl,
} from "@/lib/banner-actions";
import { withDb, withTransaction } from "@/lib/db";
import { revalidateStorefrontAndAdmin } from "@/lib/revalidate";
import { logServerError } from "@/lib/server-log";
import {
  deleteImage,
  uploadImage,
  validateImageForUpload,
  type UploadImageResult,
} from "@/lib/storage/r2";
import { isUuid } from "@/lib/validation";
import type { Client } from "pg";
import type { ActionResult, BannerAction, BannerInput } from "@/types";


interface NormalizedBannerInput {
  id?: string;
  title: string;
  subtitle: string;
  buttonText: string;
  action: BannerAction;
  isActive?: boolean;
  imageFile: File | null;
}

const SUBCATEGORY_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Valida la acción del botón recibida del cliente (nunca confiar en su forma). */
function normalizeBannerAction(input: unknown): BannerAction {
  if (!input || typeof input !== "object") {
    throw new ActionError("Elige qué debe hacer el botón.", "action");
  }

  const raw = input as Record<string, unknown>;

  if (raw.type === "section") {
    if (raw.section === "catalog" || raw.section === "footer") {
      return { type: "section", section: raw.section };
    }

    if (raw.section === "catalog_filtered") {
      const categoryId =
        typeof raw.categoryId === "string" ? raw.categoryId.trim() : "";

      if (!categoryId) {
        throw new ActionError(
          "Elige una categoría para el catálogo filtrado.",
          "categoryId",
        );
      }

      const rawSubcategory =
        typeof raw.subcategory === "string" ? raw.subcategory.trim() : "";

      if (
        rawSubcategory &&
        !SUBCATEGORY_SLUG_PATTERN.test(rawSubcategory)
      ) {
        throw new ActionError(
          "La subcategoría elegida no es válida.",
          "subcategory",
        );
      }

      return {
        type: "section",
        section: "catalog_filtered",
        categoryId,
        subcategory: rawSubcategory || null,
      };
    }

    throw new ActionError(
      "Elige a qué parte de la página debe llevar el botón.",
      "action",
    );
  }

  if (raw.type === "social") {
    if (
      raw.network !== "whatsapp" &&
      raw.network !== "instagram" &&
      raw.network !== "facebook"
    ) {
      throw new ActionError("Elige una red social válida.", "socialNetwork");
    }

    if (raw.network === "whatsapp") {
      const message =
        typeof raw.message === "string" ? raw.message.trim() : "";

      if (message.length > BANNER_WHATSAPP_MESSAGE_MAX_LENGTH) {
        throw new ActionError(
          `El mensaje de WhatsApp no puede superar los ${BANNER_WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`,
          "whatsappMessage",
        );
      }

      return { type: "social", network: "whatsapp", message };
    }

    return { type: "social", network: raw.network };
  }

  if (raw.type === "product") {
    const productId =
      typeof raw.productId === "string" ? raw.productId.trim() : "";

    if (!productId) {
      throw new ActionError(
        "Elige la fragancia que debe abrir el botón.",
        "productId",
      );
    }

    if (!isUuid(productId)) {
      throw new ActionError(
        "La fragancia elegida no es válida.",
        "productId",
      );
    }

    return { type: "product", productId };
  }

  if (raw.type === "external") {
    const rawUrl = typeof raw.url === "string" ? raw.url.trim() : "";

    if (!rawUrl) {
      throw new ActionError(
        "Escribe el enlace externo al que debe llevar el botón.",
        "externalUrl",
      );
    }

    const url = normalizeSafeExternalUrl(rawUrl);

    if (!url) {
      throw new ActionError(
        "Escribe un enlace válido que empiece por http:// o https://.",
        "externalUrl",
      );
    }

    return { type: "external", url };
  }

  throw new ActionError("Elige qué debe hacer el botón.", "action");
}

function normalizeBannerInput(input: BannerInput): NormalizedBannerInput {
  if (!input || typeof input !== "object") {
    throw new ActionError("Los datos del banner no son válidos.");
  }

  if (input.id !== undefined && !isUuid(input.id)) {
    throw new ActionError("El banner no es válido.");
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";

  if (!title) {
    throw new ActionError("El título es obligatorio.", "title");
  }

  const subtitle =
    typeof input.subtitle === "string" ? input.subtitle.trim() : "";
  const buttonText =
    typeof input.buttonText === "string" ? input.buttonText.trim() : "";
  const action = normalizeBannerAction(input.action);

  if (input.isActive !== undefined && typeof input.isActive !== "boolean") {
    throw new ActionError("El estado del banner no es válido.", "isActive");
  }

  return {
    id: input.id,
    title,
    subtitle,
    buttonText,
    action,
    isActive: input.isActive,
    imageFile: input.imageFile ?? null,
  };
}

interface BannerLegacySettings {
  whatsappNumber: string;
  instagramUrl: string;
  facebookUrl: string;
}

async function loadBannerLegacySettings(
  client: Client,
): Promise<BannerLegacySettings> {
  const result = await client.query<{
    whatsapp_number: string;
    instagram_url: string;
    facebook_url: string;
  }>(
    `SELECT whatsapp_number, instagram_url, facebook_url
     FROM store_settings
     WHERE id = 1`,
  );
  const row = result.rows[0];

  return {
    whatsappNumber: row?.whatsapp_number ?? "",
    instagramUrl: row?.instagram_url ?? "",
    facebookUrl: row?.facebook_url ?? "",
  };
}

/**
 * Comprueba en la BD que la categoría/subcategoría o el producto referenciados
 * existan. Devuelve el slug del producto cuando la acción es `product`.
 */
async function validateBannerActionReferences(
  client: Client,
  action: BannerAction,
): Promise<string | null> {
  if (action.type === "product") {
    if (!isUuid(action.productId)) {
      throw new ActionError(
        "La fragancia elegida ya no está disponible. Elige otra.",
        "productId",
      );
    }

    const product = await client.query<{ slug: string }>(
      "SELECT slug FROM products WHERE id = $1",
      [action.productId],
    );
    const row = product.rows[0];

    if (!row) {
      throw new ActionError(
        "La fragancia elegida ya no está disponible. Elige otra.",
        "productId",
      );
    }

    return row.slug;
  }

  if (
    action.type !== "section" ||
    action.section !== "catalog_filtered"
  ) {
    return null;
  }

  if (!isUuid(action.categoryId)) {
    throw new ActionError(
      "La categoría elegida ya no está disponible. Elige otra.",
      "categoryId",
    );
  }

  const category = await client.query(
    "SELECT 1 FROM categories WHERE id = $1",
    [action.categoryId],
  );

  if (category.rowCount === 0) {
    throw new ActionError(
      "La categoría elegida ya no está disponible. Elige otra.",
      "categoryId",
    );
  }

  if (action.subcategory) {
    const subcategory = await client.query(
      `SELECT 1
       FROM subcategories
       WHERE category_id = $1 AND slug = $2`,
      [action.categoryId, action.subcategory],
    );

    if (subcategory.rowCount === 0) {
      throw new ActionError(
        "La subcategoría elegida ya no está disponible para esa categoría.",
        "subcategory",
      );
    }
  }

  return null;
}

async function cleanupUploadedImage(
  uploadedImage: UploadImageResult | null,
): Promise<void> {
  if (!uploadedImage) {
    return;
  }

  try {
    await deleteImage(uploadedImage.imageKey);
  } catch (error) {
    logServerError("banner_image_cleanup_failed", error, {
      action: "saveBannerAction",
    });
  }
}

/** Crea (sin id) o edita (con id) un banner. La imagen es obligatoria al crear. */
export async function saveBannerAction(
  input: BannerInput,
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  let data: NormalizedBannerInput;

  try {
    data = normalizeBannerInput(input);
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo guardar el banner.",
      "saveBannerAction.validate",
    );
  }

  if (!data.imageFile && !data.id) {
    return {
      ok: false,
      message: "Añade una imagen de fondo para el banner.",
      fieldErrors: { image: "Añade una imagen de fondo para el banner." },
    };
  }

  let uploadedImage: UploadImageResult | null = null;

  if (data.imageFile) {
    try {
      validateImageForUpload(data.imageFile);
      uploadedImage = await uploadImage(data.imageFile, "banners");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo subir la imagen del banner.";
      logServerError("banner_image_upload_failed", error, {
        action: "saveBannerAction",
      });
      return { ok: false, message, fieldErrors: { image: message } };
    }
  }

  const isEditing = Boolean(data.id);
  let oldImageKey: string | null = null;
  let bannerId: string;

  try {
    bannerId = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        if (data.id) {
          const productSlug = await validateBannerActionReferences(
            transaction,
            data.action,
          );
          const settings = await loadBannerLegacySettings(transaction);
          const link = buildBannerLink(
            data.action,
            settings,
            productSlug,
          );
          const actionMeta = JSON.stringify(data.action);
          const existing = await transaction.query<{
            id: string;
            image_key: string | null;
          }>("SELECT id, image_key FROM banners WHERE id = $1 FOR UPDATE", [
            data.id,
          ]);

          if (existing.rowCount === 0) {
            throw new ActionError("El banner ya no existe.");
          }

          oldImageKey = existing.rows[0].image_key;
          const params: unknown[] = [
            data.id,
            data.title,
            data.subtitle,
            data.buttonText,
            data.action.type,
            actionMeta,
            link,
          ];
          let sql = `UPDATE banners
                     SET title = $2, subtitle = $3, button_text = $4,
                         cta_action_type = $5, cta_action_meta = $6::jsonb,
                         link = $7`;

          if (typeof data.isActive === "boolean") {
            params.push(data.isActive);
            sql += `, is_active = $${params.length}`;
          }

          if (uploadedImage) {
            params.push(uploadedImage.imageUrl, uploadedImage.imageKey);
            sql += `, image_url = $${params.length - 1}, image_key = $${params.length}`;
          }

          sql += " WHERE id = $1";
          await transaction.query(sql, params);
          return data.id;
        }

        const productSlug = await validateBannerActionReferences(
          transaction,
          data.action,
        );
        const settings = await loadBannerLegacySettings(transaction);
        const link = buildBannerLink(
          data.action,
          settings,
          productSlug,
        );
        const orderResult = await transaction.query<{ next_order: number }>(
          "SELECT COALESCE(MAX(sort_order), 0)::int + 10 AS next_order FROM banners",
        );
        const inserted = await transaction.query<{ id: string }>(
          `INSERT INTO banners
             (title, subtitle, button_text, cta_action_type, cta_action_meta,
              link, sort_order, is_active, image_url, image_key)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
           RETURNING id`,
          [
            data.title,
            data.subtitle,
            data.buttonText,
            data.action.type,
            JSON.stringify(data.action),
            link,
            orderResult.rows[0].next_order,
            data.isActive ?? true,
            uploadedImage?.imageUrl,
            uploadedImage?.imageKey,
          ],
        );

        return inserted.rows[0].id;
      }),
    );
  } catch (error) {
    await cleanupUploadedImage(uploadedImage);
    return actionFailure(
      error,
      "No se pudo guardar el banner.",
      "saveBannerAction",
    );
  }

  revalidateStorefrontAndAdmin();

  // Solo se borra la imagen anterior si esta edición subió una nueva.
  // Editar textos sin tocar la imagen debe conservar el objeto actual.
  if (
    uploadedImage &&
    oldImageKey &&
    oldImageKey !== uploadedImage.imageKey
  ) {
    try {
      await deleteImage(oldImageKey);
    } catch (error) {
      logServerError("banner_previous_image_delete_failed", error, {
        action: "saveBannerAction",
      });
    }
  }

  return {
    ok: true,
    data: { id: bannerId },
    message: isEditing ? "Banner actualizado." : "Banner creado.",
  };
}

/** Mueve un banner una posición arriba (-1) o abajo (+1). */
export async function moveBannerAction(
  bannerId: string,
  direction: -1 | 1,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(bannerId) || (direction !== -1 && direction !== 1)) {
    return { ok: false, message: "El movimiento del banner no es válido." };
  }

  try {
    const moved = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        const rows = await transaction.query<{ id: string }>(
          `SELECT id FROM banners
           ORDER BY sort_order ASC, created_at ASC, id ASC
           FOR UPDATE`,
        );
        const ids = rows.rows.map((row) => row.id);
        const currentIndex = ids.indexOf(bannerId);

        if (currentIndex === -1) {
          throw new ActionError("El banner ya no existe.");
        }

        const nextIndex = currentIndex + direction;

        if (nextIndex < 0 || nextIndex >= ids.length) {
          return false;
        }

        [ids[currentIndex], ids[nextIndex]] = [
          ids[nextIndex],
          ids[currentIndex],
        ];

        // Renumera para que el orden quede estable aunque hubiera empates.
        for (let index = 0; index < ids.length; index += 1) {
          await transaction.query(
            "UPDATE banners SET sort_order = $2 WHERE id = $1",
            [ids[index], (index + 1) * 10],
          );
        }

        return true;
      }),
    );

    if (moved) {
      revalidateStorefrontAndAdmin();
    }

    return {
      ok: true,
      data: null,
      message: moved
        ? "Orden de los banners actualizado."
        : "El banner ya está en el extremo.",
    };
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo reordenar el banner.",
      "moveBannerAction",
    );
  }
}

/** Activa o desactiva un banner en el carrusel público. */
export async function setBannerActiveAction(
  bannerId: string,
  isActive: boolean,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(bannerId) || typeof isActive !== "boolean") {
    return { ok: false, message: "El estado del banner no es válido." };
  }

  try {
    await withDb(async (client) => {
      const result = await client.query(
        "UPDATE banners SET is_active = $2 WHERE id = $1 RETURNING id",
        [bannerId, isActive],
      );

      if (result.rowCount === 0) {
        throw new ActionError("El banner ya no existe.");
      }
    });
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo actualizar el banner.",
      "setBannerActiveAction",
    );
  }

  revalidateStorefrontAndAdmin();

  return {
    ok: true,
    data: null,
    message: isActive
      ? "Banner activado en el carrusel."
      : "Banner desactivado; seguirá en el panel.",
  };
}

/** Elimina un banner y su imagen de R2. */
export async function deleteBannerAction(
  bannerId: string,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(bannerId)) {
    return { ok: false, message: "El banner no es válido." };
  }

  let imageKey: string | null;

  try {
    imageKey = await withDb(async (client) => {
      const result = await client.query<{ image_key: string | null }>(
        "DELETE FROM banners WHERE id = $1 RETURNING image_key",
        [bannerId],
      );

      if (result.rowCount === 0) {
        throw new ActionError("El banner ya no existe.");
      }

      return result.rows[0].image_key;
    });
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo eliminar el banner.",
      "deleteBannerAction",
    );
  }

  revalidateStorefrontAndAdmin();

  if (imageKey) {
    try {
      await deleteImage(imageKey);
    } catch (error) {
      logServerError("banner_image_delete_failed", error, {
        action: "deleteBannerAction",
      });
    }
  }

  return { ok: true, data: null, message: "Banner eliminado." };
}
