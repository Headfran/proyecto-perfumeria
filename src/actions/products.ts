"use server";

import type { Client } from "pg";
import {
  ActionError,
  actionFailure,
  sessionExpiredFailure,
} from "@/lib/action-result";
import { getSession } from "@/lib/auth";
import { withDb, withTransaction } from "@/lib/db";
import { loadAdminProductsPage } from "@/lib/product-queries";
import { revalidateStorefrontAndAdmin } from "@/lib/revalidate";
import { logServerError } from "@/lib/server-log";
import { slugify } from "@/lib/slug";
import {
  deleteImage,
  uploadImage,
  validateImageForUpload,
  type UploadImageResult,
} from "@/lib/storage/r2";
import { isUuid } from "@/lib/validation";
import type {
  ActionResult,
  AdminProductsPage,
  AdminProductsQuery,
  ProductInput,
  ProductNotes,
} from "@/types";


interface NormalizedProductInput {
  id?: string;
  name: string;
  brand: string;
  categoryId: string;
  subcategoryId: string | null;
  family: string;
  description: string;
  sizeMl: number;
  price: number;
  isAvailable: boolean;
  featured?: boolean;
  removeImage: boolean;
  notes: ProductNotes;
  imageFile: File | null;
}

function getDatabaseErrorDetails(error: unknown): {
  code: string | null;
  constraint: string | null;
} {
  if (typeof error !== "object" || error === null) {
    return { code: null, constraint: null };
  }

  const candidate = error as { code?: unknown; constraint?: unknown };

  return {
    code: typeof candidate.code === "string" ? candidate.code : null,
    constraint:
      typeof candidate.constraint === "string" ? candidate.constraint : null,
  };
}

function cleanNotesList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const notes: string[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }

    const note = item.trim();

    if (!note || seen.has(note)) {
      continue;
    }

    seen.add(note);
    notes.push(note);
  }

  return notes;
}

function normalizeNotes(value: unknown): ProductNotes {
  const source =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};

  return {
    top: cleanNotesList(source.top),
    heart: cleanNotesList(source.heart),
    base: cleanNotesList(source.base),
  };
}

function normalizeProductInput(input: ProductInput): NormalizedProductInput {
  if (!input || typeof input !== "object") {
    throw new ActionError("Los datos del producto no son válidos.");
  }

  if (input.id !== undefined && !isUuid(input.id)) {
    throw new ActionError("El producto no es válido.");
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";

  if (!name) {
    throw new ActionError("El nombre es obligatorio.", "name");
  }

  const brand = typeof input.brand === "string" ? input.brand.trim() : "";

  if (!brand) {
    throw new ActionError("La marca es obligatoria.", "brand");
  }

  if (!isUuid(input.categoryId)) {
    throw new ActionError("Selecciona una categoría válida.", "category");
  }

  // La subcategoría es opcional: null, undefined o cadena vacía significan
  // "sin subcategoría" y conservan la compatibilidad con productos existentes.
  let subcategoryId: string | null = null;

  if (
    input.subcategoryId !== undefined &&
    input.subcategoryId !== null &&
    input.subcategoryId !== ""
  ) {
    if (!isUuid(input.subcategoryId)) {
      throw new ActionError(
        "La subcategoría seleccionada no es válida.",
        "subcategoryId",
      );
    }

    subcategoryId = input.subcategoryId;
  }

  const family = typeof input.family === "string" ? input.family.trim() : "";

  if (!family) {
    throw new ActionError("Indica la familia olfativa.", "family");
  }

  const sizeMl = Number(input.sizeMl);

  if (!Number.isInteger(sizeMl) || sizeMl <= 0) {
    throw new ActionError(
      "La presentación debe ser un número entero de mililitros mayor que 0.",
      "sizeMl",
    );
  }

  const price = Math.round(Number(input.price) * 100) / 100;

  if (!Number.isFinite(price) || price <= 0) {
    throw new ActionError("Ingresa un precio mayor que 0.", "price");
  }

  if (typeof input.isAvailable !== "boolean") {
    throw new ActionError(
      "La disponibilidad del producto no es válida.",
      "isAvailable",
    );
  }

  return {
    id: input.id,
    name,
    brand,
    categoryId: input.categoryId,
    subcategoryId,
    family,
    description:
      typeof input.description === "string" ? input.description.trim() : "",
    sizeMl,
    price,
    isAvailable: input.isAvailable,
    featured:
      typeof input.featured === "boolean" ? input.featured : undefined,
    removeImage: input.removeImage === true,
    notes: normalizeNotes(input.notes),
    imageFile: input.imageFile ?? null,
  };
}

async function createUniqueProductSlug(
  client: Client,
  name: string,
): Promise<string> {
  const base = slugify(name, "producto");
  let candidate = base;
  let suffix = 2;

  for (;;) {
    const result = await client.query(
      "SELECT 1 FROM products WHERE slug = $1 LIMIT 1",
      [candidate],
    );

    if (result.rowCount === 0) {
      return candidate;
    }

    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

async function replaceProductNotes(
  client: Client,
  productId: string,
  notes: ProductNotes,
): Promise<void> {
  await client.query("DELETE FROM product_notes WHERE product_id = $1", [
    productId,
  ]);

  for (const layer of ["top", "heart", "base"] as const) {
    const list = notes[layer];

    for (let index = 0; index < list.length; index += 1) {
      await client.query(
        `INSERT INTO product_notes (product_id, layer, position, note)
         VALUES ($1, $2, $3, $4)`,
        [productId, layer, index + 1, list[index]],
      );
    }
  }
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
    logServerError("product_image_cleanup_failed", error, {
      action: "saveProductAction",
    });
  }
}

/**
 * Crea (sin id) o edita (con id) un producto.
 * Las notas se reemplazan dentro de la misma transacción (DELETE + INSERT).
 * La imagen nueva se sube a R2 y la anterior se borra solo después del COMMIT.
 */
export async function saveProductAction(
  input: ProductInput,
): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  let data: NormalizedProductInput;

  try {
    data = normalizeProductInput(input);
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo guardar el producto.",
      "saveProductAction.validate",
    );
  }

  let uploadedImage: UploadImageResult | null = null;

  if (data.imageFile) {
    try {
      // Validación estricta en servidor (MIME y <= 1 MB) antes de tocar R2.
      validateImageForUpload(data.imageFile);
      uploadedImage = await uploadImage(data.imageFile, "products");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "No se pudo subir la imagen del producto.";
      logServerError("product_image_upload_failed", error, {
        action: "saveProductAction",
      });
      return { ok: false, message, fieldErrors: { image: message } };
    }
  }

  let oldImageKey: string | null = null;
  const imageReplacedOrRemoved = Boolean(uploadedImage) || data.removeImage;
  let productId: string;
  const isEditing = Boolean(data.id);

  try {
    productId = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        const categoryExists = await transaction.query(
          "SELECT 1 FROM categories WHERE id = $1 LIMIT 1",
          [data.categoryId],
        );

        if (categoryExists.rowCount === 0) {
          throw new ActionError(
            "La categoría seleccionada ya no existe. Elige otra.",
            "category",
          );
        }

        if (data.subcategoryId) {
          const subcategoryBelongsToCategory = await transaction.query(
            `SELECT 1
             FROM subcategories
             WHERE id = $1 AND category_id = $2
             LIMIT 1`,
            [data.subcategoryId, data.categoryId],
          );

          if (subcategoryBelongsToCategory.rowCount === 0) {
            throw new ActionError(
              "La subcategoría seleccionada no pertenece a la categoría elegida. Elige otra.",
              "subcategoryId",
            );
          }
        }

        if (data.id) {
          const existing = await transaction.query<{
            id: string;
            image_key: string | null;
          }>("SELECT id, image_key FROM products WHERE id = $1 FOR UPDATE", [
            data.id,
          ]);

          if (existing.rowCount === 0) {
            throw new ActionError("El producto ya no existe.");
          }

          oldImageKey = existing.rows[0].image_key;

          const params: unknown[] = [
            data.id,
            data.name,
            data.brand,
            data.categoryId,
            data.family,
            data.description,
            data.sizeMl,
            data.price,
            data.isAvailable,
            data.subcategoryId,
          ];
          let imageSql = "";
          let featuredSql = "";

          if (uploadedImage) {
            params.push(uploadedImage.imageUrl, uploadedImage.imageKey);
            imageSql = `, image_url = $${params.length - 1}, image_key = $${params.length}`;
          } else if (data.removeImage) {
            imageSql = ", image_url = NULL, image_key = NULL";
          }

          if (typeof data.featured === "boolean") {
            params.push(data.featured);
            featuredSql = `, featured = $${params.length}`;
          }

          await transaction.query(
            `UPDATE products
             SET name = $2, brand = $3, category_id = $4, family = $5,
                 description = $6, size_ml = $7, price = $8,
                 is_available = $9, subcategory_id = $10${imageSql}${featuredSql}
             WHERE id = $1`,
            params,
          );

          await replaceProductNotes(transaction, data.id, data.notes);
          return data.id;
        }

        const slug = await createUniqueProductSlug(transaction, data.name);
        const inserted = await transaction.query<{ id: string }>(
          `INSERT INTO products
             (slug, name, brand, category_id, subcategory_id, family,
              description, size_ml, price, is_available, featured, image_url,
              image_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING id`,
          [
            slug,
            data.name,
            data.brand,
            data.categoryId,
            data.subcategoryId,
            data.family,
            data.description,
            data.sizeMl,
            data.price,
            data.isAvailable,
            data.featured ?? false,
            uploadedImage?.imageUrl ?? null,
            uploadedImage?.imageKey ?? null,
          ],
        );
        const newId = inserted.rows[0].id;

        await replaceProductNotes(transaction, newId, data.notes);
        return newId;
      }),
    );
  } catch (error) {
    await cleanupUploadedImage(uploadedImage);
    const databaseError = getDatabaseErrorDetails(error);

    if (databaseError.code === "23503") {
      if (databaseError.constraint === "products_subcategory_id_fkey") {
        const message =
          "La subcategoría seleccionada ya no existe. Vuelve a elegirla.";
        return {
          ok: false,
          message,
          fieldErrors: { subcategoryId: message },
        };
      }

      if (databaseError.constraint === "products_category_id_fkey") {
        return {
          ok: false,
          message:
            "La categoría seleccionada ya no existe. Elige otra.",
          fieldErrors: { category: "La categoría seleccionada ya no existe." },
        };
      }
    }

    if (
      databaseError.code === "23514" &&
      databaseError.constraint === "products_subcategory_category_check"
    ) {
      const message =
        "La subcategoría seleccionada no pertenece a la categoría elegida. Elige otra.";
      return {
        ok: false,
        message,
        fieldErrors: { subcategoryId: message },
      };
    }

    return actionFailure(
      error,
      "No se pudo guardar el producto.",
      "saveProductAction",
    );
  }

  revalidateStorefrontAndAdmin();

  // La base ya está confirmada: si falla el borrado del objeto antiguo en R2
  // se registra el aviso, pero no se invalida el guardado.
  if (
    imageReplacedOrRemoved &&
    oldImageKey &&
    oldImageKey !== uploadedImage?.imageKey
  ) {
    try {
      await deleteImage(oldImageKey);
    } catch (error) {
      logServerError("product_previous_image_delete_failed", error, {
        action: "saveProductAction",
      });
    }
  }

  return {
    ok: true,
    data: { id: productId },
    message: isEditing
      ? "Producto actualizado."
      : "Producto creado y añadido al catálogo.",
  };
}

/** Elimina un producto (las notas caen por ON DELETE CASCADE) y su imagen R2. */
export async function deleteProductAction(
  productId: string,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(productId)) {
    return { ok: false, message: "El producto no es válido." };
  }

  let imageKey: string | null;

  try {
    imageKey = await withDb(async (client) => {
      const result = await client.query<{ image_key: string | null }>(
        "DELETE FROM products WHERE id = $1 RETURNING image_key",
        [productId],
      );

      if (result.rowCount === 0) {
        throw new ActionError("El producto ya no existe.");
      }

      return result.rows[0].image_key;
    });
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo eliminar el producto.",
      "deleteProductAction",
    );
  }

  revalidateStorefrontAndAdmin();

  if (imageKey) {
    try {
      await deleteImage(imageKey);
    } catch (error) {
      logServerError("product_image_delete_failed", error, {
        action: "deleteProductAction",
      });
    }
  }

  return { ok: true, data: null, message: "Producto eliminado." };
}

/**
 * Lectura paginada y buscada del panel. Solo devuelve una página de productos
 * (con notas e image_key) para no cargar todo el catálogo en cada petición.
 */
export async function getAdminProductsPage(
  query: AdminProductsQuery,
): Promise<ActionResult<AdminProductsPage>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  try {
    const data = await withDb((client) =>
      loadAdminProductsPage(client, query ?? {}),
    );

    return { ok: true, data, message: "Productos cargados." };
  } catch (error) {
    return actionFailure(
      error,
      "No se pudieron cargar los productos.",
      "getAdminProductsPage",
    );
  }
}
