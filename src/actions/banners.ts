"use server";

import { ActionError, actionFailure } from "@/lib/action-result";
import { getSession } from "@/lib/auth";
import { withDb, withTransaction } from "@/lib/db";
import { normalizeBannerLink } from "@/lib/link";
import { revalidateStorefrontAndAdmin } from "@/lib/revalidate";
import {
  deleteImage,
  uploadImage,
  validateImageForUpload,
  type UploadImageResult,
} from "@/lib/storage/r2";
import { isUuid } from "@/lib/validation";
import type { ActionResult, BannerInput } from "@/types";

const UNAUTHORIZED_MESSAGE =
  "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.";

interface NormalizedBannerInput {
  id?: string;
  title: string;
  subtitle: string;
  buttonText: string;
  link: string;
  isActive?: boolean;
  imageFile: File | null;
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
  const rawLink = typeof input.link === "string" ? input.link.trim() : "";
  const link = normalizeBannerLink(rawLink);

  if (rawLink && !link) {
    throw new ActionError(
      "Usa un enlace válido: #ancla, ruta interna o URL https://...",
      "link",
    );
  }

  if (buttonText && !link) {
    throw new ActionError(
      "Añade un enlace para el botón o deja el texto del botón vacío.",
      "link",
    );
  }

  if (input.isActive !== undefined && typeof input.isActive !== "boolean") {
    throw new ActionError("El estado del banner no es válido.", "isActive");
  }

  return {
    id: input.id,
    title,
    subtitle,
    buttonText,
    link,
    isActive: input.isActive,
    imageFile: input.imageFile ?? null,
  };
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
    console.error(
      "No se pudo limpiar la imagen de banner subida tras el error:",
      error,
    );
  }
}

/** Crea (sin id) o edita (con id) un banner. La imagen es obligatoria al crear. */
export async function saveBannerAction(
  input: BannerInput,
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();

  if (!session) {
    return { ok: false, message: UNAUTHORIZED_MESSAGE };
  }

  let data: NormalizedBannerInput;

  try {
    data = normalizeBannerInput(input);
  } catch (error) {
    return actionFailure(error, "No se pudo guardar el banner.");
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
      console.error("No se pudo subir la imagen del banner:", error);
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
            data.link,
          ];
          let sql = `UPDATE banners
                     SET title = $2, subtitle = $3, button_text = $4, link = $5`;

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

        const orderResult = await transaction.query<{ next_order: number }>(
          "SELECT COALESCE(MAX(sort_order), 0)::int + 10 AS next_order FROM banners",
        );
        const inserted = await transaction.query<{ id: string }>(
          `INSERT INTO banners
             (title, subtitle, button_text, link, sort_order, is_active,
              image_url, image_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            data.title,
            data.subtitle,
            data.buttonText,
            data.link,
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
    return actionFailure(error, "No se pudo guardar el banner.");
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
      console.error("No se pudo eliminar la imagen anterior del banner:", error);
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
    return { ok: false, message: UNAUTHORIZED_MESSAGE };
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
    return actionFailure(error, "No se pudo reordenar el banner.");
  }
}

/** Activa o desactiva un banner en el carrusel público. */
export async function setBannerActiveAction(
  bannerId: string,
  isActive: boolean,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return { ok: false, message: UNAUTHORIZED_MESSAGE };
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
    return actionFailure(error, "No se pudo actualizar el banner.");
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
    return { ok: false, message: UNAUTHORIZED_MESSAGE };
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
    return actionFailure(error, "No se pudo eliminar el banner.");
  }

  revalidateStorefrontAndAdmin();

  if (imageKey) {
    try {
      await deleteImage(imageKey);
    } catch (error) {
      console.error("No se pudo eliminar la imagen del banner en R2:", error);
    }
  }

  return { ok: true, data: null, message: "Banner eliminado." };
}
