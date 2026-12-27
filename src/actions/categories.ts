"use server";

import type { Client } from "pg";
import {
  ActionError,
  actionFailure,
  sessionExpiredFailure,
} from "@/lib/action-result";
import { getSession } from "@/lib/auth";
import { withDb, withTransaction } from "@/lib/db";
import { revalidateStorefrontAndAdmin } from "@/lib/revalidate";
import { slugify } from "@/lib/slug";
import { isUuid } from "@/lib/validation";
import type { ActionResult, Category } from "@/types";

const MAX_CATEGORY_NAME_LENGTH = 60;

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    productCount: 0,
  };
}

function normalizeCategoryName(value: unknown): string {
  if (typeof value !== "string") {
    throw new ActionError("El nombre de la categoría es obligatorio.", "name");
  }

  const name = value.trim().replace(/\s+/g, " ");

  if (!name) {
    throw new ActionError("El nombre de la categoría es obligatorio.", "name");
  }

  if (name.length > MAX_CATEGORY_NAME_LENGTH) {
    throw new ActionError(
      `El nombre no puede superar ${MAX_CATEGORY_NAME_LENGTH} caracteres.`,
      "name",
    );
  }

  return name;
}

function getDatabaseErrorCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }

  return null;
}

async function ensureNameIsAvailable(
  client: Client,
  name: string,
  excludeId?: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM categories
     WHERE lower(name) = lower($1)
       AND ($2::uuid IS NULL OR id <> $2::uuid)
     LIMIT 1`,
    [name, excludeId ?? null],
  );

  if (result.rowCount && result.rowCount > 0) {
    throw new ActionError(
      `Ya existe una categoría llamada «${name}».`,
      "name",
    );
  }
}

async function buildUniqueCategorySlug(
  client: Client,
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name, "categoria");
  let candidate = base;
  let suffix = 2;

  for (;;) {
    const result = await client.query(
      `SELECT 1 FROM categories
       WHERE slug = $1
         AND ($2::uuid IS NULL OR id <> $2::uuid)
       LIMIT 1`,
      [candidate, excludeId ?? null],
    );

    if (result.rowCount === 0) {
      return candidate;
    }

    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
}

/**
 * Toda categoría nueva nace con las subcategorías por defecto. Se insertan en
 * la misma transacción que la categoría para que no existan categorías a medias.
 */
async function insertDefaultSubcategories(
  client: Client,
  categoryId: string,
): Promise<void> {
  await client.query(
    `INSERT INTO subcategories (category_id, name, slug, sort_order)
     VALUES
         ($1, 'Dama', 'dama', 10),
         ($1, 'Caballero', 'caballero', 20),
         ($1, 'Unisex', 'unisex', 30)
     ON CONFLICT DO NOTHING`,
    [categoryId],
  );
}

/** Crea una categoría al final del orden actual. */
export async function createCategoryAction(
  nameInput: string,
): Promise<ActionResult<Category>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  let name: string;

  try {
    name = normalizeCategoryName(nameInput);
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo crear la categoría.",
      "createCategoryAction.validate",
    );
  }

  try {
    const category = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        await ensureNameIsAvailable(transaction, name);
        const slug = await buildUniqueCategorySlug(transaction, name);
        const orderResult = await transaction.query<{ next_order: number }>(
          "SELECT COALESCE(MAX(sort_order), 0)::int + 10 AS next_order FROM categories",
        );
        const inserted = await transaction.query<CategoryRow>(
          `INSERT INTO categories (name, slug, sort_order)
           VALUES ($1, $2, $3)
           RETURNING id, name, slug, sort_order`,
          [name, slug, orderResult.rows[0].next_order],
        );
        const createdCategory = mapCategoryRow(inserted.rows[0]);

        await insertDefaultSubcategories(transaction, createdCategory.id);

        return createdCategory;
      }),
    );

    revalidateStorefrontAndAdmin();

    return {
      ok: true,
      data: category,
      message: `Categoría «${category.name}» creada.`,
    };
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23505") {
      return {
        ok: false,
        message: "Ya existe una categoría con ese nombre.",
        fieldErrors: { name: "Ya existe una categoría con ese nombre." },
      };
    }

    return actionFailure(
      error,
      "No se pudo crear la categoría.",
      "createCategoryAction",
    );
  }
}

/** Renombra una categoría y regenera su slug de forma única. */
export async function renameCategoryAction(
  categoryId: string,
  nameInput: string,
): Promise<ActionResult<Category>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(categoryId)) {
    return { ok: false, message: "La categoría no es válida." };
  }

  let name: string;

  try {
    name = normalizeCategoryName(nameInput);
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo renombrar la categoría.",
      "renameCategoryAction.validate",
    );
  }

  try {
    const category = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        const existing = await transaction.query<CategoryRow>(
          `SELECT id, name, slug, sort_order
           FROM categories
           WHERE id = $1
           FOR UPDATE`,
          [categoryId],
        );

        if (existing.rowCount === 0) {
          throw new ActionError("La categoría ya no existe.");
        }

        await ensureNameIsAvailable(transaction, name, categoryId);
        const slug = await buildUniqueCategorySlug(
          transaction,
          name,
          categoryId,
        );
        const updated = await transaction.query<CategoryRow>(
          `UPDATE categories
           SET name = $2, slug = $3
           WHERE id = $1
           RETURNING id, name, slug, sort_order`,
          [categoryId, name, slug],
        );

        return mapCategoryRow(updated.rows[0]);
      }),
    );

    revalidateStorefrontAndAdmin();

    return {
      ok: true,
      data: category,
      message: `Categoría renombrada a «${category.name}».`,
    };
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23505") {
      return {
        ok: false,
        message: "Ya existe una categoría con ese nombre.",
        fieldErrors: { name: "Ya existe una categoría con ese nombre." },
      };
    }

    return actionFailure(
      error,
      "No se pudo renombrar la categoría.",
      "renameCategoryAction",
    );
  }
}

/** Mueve una categoría una posición arriba (-1) o abajo (+1). */
export async function moveCategoryAction(
  categoryId: string,
  direction: -1 | 1,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(categoryId) || (direction !== -1 && direction !== 1)) {
    return { ok: false, message: "El movimiento de la categoría no es válido." };
  }

  try {
    const moved = await withDb(async (client) =>
      withTransaction(client, async (transaction) => {
        const rows = await transaction.query<{ id: string }>(
          `SELECT id FROM categories
           ORDER BY sort_order ASC, created_at ASC, id ASC
           FOR UPDATE`,
        );
        const ids = rows.rows.map((row) => row.id);
        const currentIndex = ids.indexOf(categoryId);

        if (currentIndex === -1) {
          throw new ActionError("La categoría ya no existe.");
        }

        const nextIndex = currentIndex + direction;

        if (nextIndex < 0 || nextIndex >= ids.length) {
          return false;
        }

        [ids[currentIndex], ids[nextIndex]] = [
          ids[nextIndex],
          ids[currentIndex],
        ];

        for (let index = 0; index < ids.length; index += 1) {
          await transaction.query(
            "UPDATE categories SET sort_order = $2 WHERE id = $1",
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
        ? "Orden de las categorías actualizado."
        : "La categoría ya está en el extremo.",
    };
  } catch (error) {
    return actionFailure(
      error,
      "No se pudo reordenar la categoría.",
      "moveCategoryAction",
    );
  }
}

/**
 * Elimina una categoría solo si no tiene productos asociados. La FK
 * ON DELETE RESTRICT es la última barrera ante condiciones de carrera.
 */
export async function deleteCategoryAction(
  categoryId: string,
): Promise<ActionResult<null>> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredFailure();
  }

  if (!isUuid(categoryId)) {
    return { ok: false, message: "La categoría no es válida." };
  }

  try {
    await withDb(async (client) => {
      const countResult = await client.query<{ count: number }>(
        "SELECT COUNT(*)::int AS count FROM products WHERE category_id = $1",
        [categoryId],
      );
      const productCount = countResult.rows[0]?.count ?? 0;

      if (productCount > 0) {
        throw new ActionError(
          `No se puede eliminar esta categoría porque tiene ${productCount} ${
            productCount === 1 ? "producto asociado" : "productos asociados"
          }. Cambia esos productos a otra categoría primero.`,
        );
      }

      const deleted = await client.query(
        "DELETE FROM categories WHERE id = $1 RETURNING id",
        [categoryId],
      );

      if (deleted.rowCount === 0) {
        throw new ActionError("La categoría ya no existe.");
      }
    });
  } catch (error) {
    if (getDatabaseErrorCode(error) === "23503") {
      return {
        ok: false,
        message:
          "No se puede eliminar la categoría porque tiene productos asociados. Cambia esos productos a otra categoría primero.",
      };
    }

    return actionFailure(
      error,
      "No se pudo eliminar la categoría.",
      "deleteCategoryAction",
    );
  }

  revalidateStorefrontAndAdmin();

  return { ok: true, data: null, message: "Categoría eliminada." };
}
