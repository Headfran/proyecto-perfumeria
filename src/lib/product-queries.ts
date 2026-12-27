import type { Client } from "pg";
import { isUuid } from "@/lib/validation";
import { normalizeSearchText } from "@/lib/utils";
import {
  CATALOG_ALL_FILTER,
  CATALOG_ALL_SUBCATEGORY,
  CATALOG_SORT_OPTIONS,
  type AdminProductsPage,
  type AdminProductsQuery,
  type CatalogPage,
  type CatalogQuery,
  type CatalogSort,
  type Product,
  type ProductNotes,
  type ProductOption,
} from "@/types";

/**
 * Consultas de productos compartidas por el catálogo público y el panel.
 *
 * Todo el filtrado (texto, categoría, subcategoría), el orden y la
 * paginación se resuelven en PostgreSQL con LIMIT/OFFSET. Solo se cargan las
 * notas olfativas de los productos de la página solicitada.
 */

export const PUBLIC_CATALOG_PAGE_SIZE = 12;
const PUBLIC_MAX_PAGE_SIZE = 48;
export const ADMIN_PRODUCTS_PAGE_SIZE = 15;
const ADMIN_MAX_PAGE_SIZE = 60;
const MAX_SEARCH_TOKENS = 12;

const SUBCATEGORY_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category_id: string;
  category_name: string;
  subcategory_id: string | null;
  subcategory_name: string | null;
  family: string;
  description: string;
  size_ml: number;
  price: number;
  is_available: boolean;
  featured: boolean;
  image_url: string | null;
  image_key: string | null;
}

interface NoteRow {
  product_id: string;
  layer: "top" | "heart" | "base";
  note: string;
}

export interface ProductWithSimilarProducts {
  product: Product;
  similarProducts: Product[];
}

export interface ProductSitemapEntry {
  slug: string;
  updatedAt: Date;
}

const EMPTY_NOTES: ProductNotes = { top: [], heart: [], base: [] };

const PRODUCT_SELECT = `SELECT p.id, p.slug, p.name, p.brand, p.category_id,
       c.name AS category_name, p.subcategory_id,
       s.name AS subcategory_name, p.family, p.description, p.size_ml,
       p.price::float8 AS price, p.is_available, p.featured,
       p.image_url, p.image_key`;

const PRODUCT_FROM = `FROM products p
JOIN categories c ON c.id = p.category_id
LEFT JOIN subcategories s
       ON s.id = p.subcategory_id AND s.category_id = p.category_id`;

const DEFAULT_ORDER_BY =
  "p.featured DESC, c.sort_order ASC, p.name ASC, p.id ASC";

/**
 * Normaliza en SQL el mismo texto que la búsqueda del cliente: minúsculas y
 * sin tildes. Así "arabe" encuentra "Árabe" también al paginar en servidor.
 */
const SEARCH_ACCENTS_FROM =
  "áàâäãåÁÀÂÄÃÅéèêëÉÈÊËíìîïÍÌÎÏóòôöõÓÒÔÖÕúùûüÚÙÛÜñÑçÇ";
const SEARCH_ACCENTS_TO =
  "aaaaaaaaaaaaeeeeeeeeiiiiiiiioooooooooouuuuuuuunncc";

function normalizePositiveInteger(
  value: unknown,
  fallback: number,
  max: number,
): number {
  const parsed = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(1, Math.floor(parsed)));
}

function normalizeCatalogSort(value: unknown): CatalogSort {
  return CATALOG_SORT_OPTIONS.some((option) => option.value === value)
    ? (value as CatalogSort)
    : "destacados";
}

function tokenizeSearch(value: unknown): string[] {
  if (typeof value !== "string") {
    return [];
  }

  return normalizeSearchText(value)
    .slice(0, 200)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_SEARCH_TOKENS);
}

function buildSearchHaystackSql(includeDescription: boolean): string {
  const fields = [
    "p.name",
    "p.brand",
    "c.name",
    "coalesce(s.name, '')",
    "p.family",
  ];

  if (includeDescription) {
    fields.push("coalesce(p.description, '')");
  }

  fields.push(
    "coalesce((SELECT string_agg(pn.note, ' ') FROM product_notes pn WHERE pn.product_id = p.id), '')",
  );

  return `lower(translate(concat_ws(' ', ${fields.join(", ")}), '${SEARCH_ACCENTS_FROM}', '${SEARCH_ACCENTS_TO}'))`;
}

/** Añade una condición `strpos` por token y sus parámetros al arreglo. */
function appendSearchConditions(
  conditions: string[],
  params: unknown[],
  tokens: string[],
  includeDescription: boolean,
): void {
  if (tokens.length === 0) {
    return;
  }

  const haystack = buildSearchHaystackSql(includeDescription);

  for (const token of tokens) {
    params.push(token);
    conditions.push(`strpos(${haystack}, $${params.length}) > 0`);
  }
}

function buildWhereClause(conditions: string[]): string {
  return conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
}

function getOrderBy(sort: CatalogSort): string {
  if (sort === "precio-asc") {
    return "p.price ASC, p.featured DESC, c.sort_order ASC, p.name ASC, p.id ASC";
  }

  if (sort === "precio-desc") {
    return "p.price DESC, p.featured DESC, c.sort_order ASC, p.name ASC, p.id ASC";
  }

  if (sort === "nombre-az") {
    return "p.name ASC, p.featured DESC, c.sort_order ASC, p.id ASC";
  }

  return DEFAULT_ORDER_BY;
}

async function loadNotes(
  client: Client,
  productIds: string[],
): Promise<Map<string, ProductNotes>> {
  const notesByProduct = new Map<string, ProductNotes>();

  if (productIds.length === 0) {
    return notesByProduct;
  }

  const result = await client.query<NoteRow>(
    `SELECT product_id, layer, note
     FROM product_notes
     WHERE product_id = ANY($1::uuid[])
     ORDER BY product_id,
              CASE layer WHEN 'top' THEN 1 WHEN 'heart' THEN 2 ELSE 3 END,
              position ASC`,
    [productIds],
  );

  for (const row of result.rows) {
    let notes = notesByProduct.get(row.product_id);

    if (!notes) {
      notes = { top: [], heart: [], base: [] };
      notesByProduct.set(row.product_id, notes);
    }

    notes[row.layer].push(row.note);
  }

  return notesByProduct;
}

function mapProducts(
  rows: ProductRow[],
  notesByProduct: Map<string, ProductNotes>,
): Product[] {
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    categoryId: row.category_id,
    category: row.category_name,
    subcategoryId: row.subcategory_id,
    subcategory: row.subcategory_name,
    family: row.family,
    notes: notesByProduct.get(row.id) ?? { ...EMPTY_NOTES },
    description: row.description,
    sizeMl: row.size_ml,
    price: Number(row.price),
    isAvailable: row.is_available,
    featured: row.featured,
    image: row.image_url ?? "",
    imageKey: row.image_key,
  }));
}

async function countCatalogProducts(client: Client): Promise<number> {
  const result = await client.query<{ total: number }>(
    "SELECT COUNT(*)::int AS total FROM products",
  );
  return result.rows[0]?.total ?? 0;
}

/**
 * Página del catálogo público. `total` es el total filtrado (para el contador
 * y la paginación) y `totalCatalog` el total absoluto (para el estado vacío).
 */
export async function loadCatalogPage(
  client: Client,
  query: CatalogQuery,
): Promise<CatalogPage> {
  const pageSize = normalizePositiveInteger(
    query.pageSize,
    PUBLIC_CATALOG_PAGE_SIZE,
    PUBLIC_MAX_PAGE_SIZE,
  );
  const requestedPage = normalizePositiveInteger(query.page, 1, 1_000_000);
  const categoryId = isUuid(query.categoryId) ? query.categoryId : null;
  const subcategory =
    typeof query.subcategory === "string" &&
    SUBCATEGORY_SLUG_PATTERN.test(query.subcategory)
      ? query.subcategory
      : null;
  const sort = normalizeCatalogSort(query.sort);
  const tokens = tokenizeSearch(query.search);

  const pageParams: unknown[] = [];
  const pageConditions: string[] = [];

  if (categoryId) {
    pageParams.push(categoryId);
    pageConditions.push(`p.category_id = $${pageParams.length}`);
  }

  if (subcategory) {
    pageParams.push(subcategory);
    pageConditions.push(`s.slug = $${pageParams.length}`);
  }

  appendSearchConditions(pageConditions, pageParams, tokens, false);

  const totalResult = await client.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     ${PRODUCT_FROM}
     ${buildWhereClause(pageConditions)}`,
    pageParams,
  );
  const total = totalResult.rows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const productParams = [...pageParams, pageSize, offset];
  const productResult = await client.query<ProductRow>(
    `${PRODUCT_SELECT}
     ${PRODUCT_FROM}
     ${buildWhereClause(pageConditions)}
     ORDER BY ${getOrderBy(sort)}
     LIMIT $${productParams.length - 1} OFFSET $${productParams.length}`,
    productParams,
  );
  const productIds = productResult.rows.map((row) => row.id);
  const notesByProduct = await loadNotes(client, productIds);
  const products = mapProducts(productResult.rows, notesByProduct);

  // Contadores de categoría: reflejan búsqueda y subcategoría, pero no la
  // categoría activa (se muestran en los pills para poder cambiar de categoría).
  const categoryParams: unknown[] = [];
  const categoryConditions: string[] = [];

  if (subcategory) {
    categoryParams.push(subcategory);
    categoryConditions.push(`s.slug = $${categoryParams.length}`);
  }

  appendSearchConditions(categoryConditions, categoryParams, tokens, false);

  const categoryResult = await client.query<{
    category_id: string;
    count: number;
  }>(
    `SELECT p.category_id, COUNT(*)::int AS count
     ${PRODUCT_FROM}
     ${buildWhereClause(categoryConditions)}
     GROUP BY p.category_id`,
    categoryParams,
  );
  const categoryCounts: Record<string, number> = {
    [CATALOG_ALL_FILTER]: 0,
  };

  for (const row of categoryResult.rows) {
    categoryCounts[row.category_id] = row.count;
    categoryCounts[CATALOG_ALL_FILTER] += row.count;
  }

  // Contadores de subcategoría: reflejan búsqueda y categoría, pero no la
  // subcategoría activa (para poder cambiar entre ellas).
  const subcategoryParams: unknown[] = [];
  const subcategoryConditions: string[] = [];

  if (categoryId) {
    subcategoryParams.push(categoryId);
    subcategoryConditions.push(`p.category_id = $${subcategoryParams.length}`);
  }

  appendSearchConditions(subcategoryConditions, subcategoryParams, tokens, false);

  const subcategoryResult = await client.query<{
    slug: string | null;
    count: number;
  }>(
    `SELECT s.slug, COUNT(*)::int AS count
     ${PRODUCT_FROM}
     ${buildWhereClause(subcategoryConditions)}
     GROUP BY s.slug`,
    subcategoryParams,
  );
  const subcategoryCounts: Record<string, number> = {
    [CATALOG_ALL_SUBCATEGORY]: 0,
  };

  for (const row of subcategoryResult.rows) {
    subcategoryCounts[CATALOG_ALL_SUBCATEGORY] += row.count;

    if (row.slug) {
      subcategoryCounts[row.slug] = row.count;
    }
  }

  return {
    products,
    total,
    page,
    pageSize,
    totalPages,
    totalCatalog: await countCatalogProducts(client),
    categoryCounts,
    subcategoryCounts,
  };
}

/** Productos ligeros para selectores del panel (banners, por ejemplo). */
export async function loadProductOptions(
  client: Client,
): Promise<ProductOption[]> {
  const result = await client.query<{
    id: string;
    name: string;
    brand: string;
    category_name: string;
    is_available: boolean;
  }>(
    `SELECT p.id, p.name, p.brand, c.name AS category_name, p.is_available
     FROM products p
     JOIN categories c ON c.id = p.category_id
     ORDER BY p.is_available DESC, c.sort_order ASC, p.name ASC, p.id ASC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category_name,
    isAvailable: row.is_available,
  }));
}

/** Página del panel con búsqueda (incluye descripción y notas) y `imageKey`. */
export async function loadAdminProductsPage(
  client: Client,
  query: AdminProductsQuery,
): Promise<AdminProductsPage> {
  const pageSize = normalizePositiveInteger(
    query.pageSize,
    ADMIN_PRODUCTS_PAGE_SIZE,
    ADMIN_MAX_PAGE_SIZE,
  );
  const requestedPage = normalizePositiveInteger(query.page, 1, 1_000_000);
  const tokens = tokenizeSearch(query.search);
  const params: unknown[] = [];
  const conditions: string[] = [];

  appendSearchConditions(conditions, params, tokens, true);

  const whereSql = buildWhereClause(conditions);
  const totalResult = await client.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     ${PRODUCT_FROM}
     ${whereSql}`,
    params,
  );
  const total = totalResult.rows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;
  const productParams = [...params, pageSize, offset];

  const productResult = await client.query<ProductRow>(
    `${PRODUCT_SELECT}
     ${PRODUCT_FROM}
     ${whereSql}
     ORDER BY ${DEFAULT_ORDER_BY}
     LIMIT $${productParams.length - 1} OFFSET $${productParams.length}`,
    productParams,
  );
  const notesByProduct = await loadNotes(
    client,
    productResult.rows.map((row) => row.id),
  );

  return {
    products: mapProducts(productResult.rows, notesByProduct),
    total,
    page,
    pageSize,
    totalPages,
    totalCatalog: await countCatalogProducts(client),
  };
}

/** Productos puntuales de la bolsa: solo se leen los ids solicitados. */
export async function loadProductsByIds(
  client: Client,
  productIds: string[],
): Promise<Product[]> {
  const ids = Array.from(
    new Set(productIds.filter((id) => isUuid(id))),
  ).slice(0, 100);

  if (ids.length === 0) {
    return [];
  }

  const result = await client.query<ProductRow>(
    `${PRODUCT_SELECT}
     ${PRODUCT_FROM}
     WHERE p.id = ANY($1::uuid[])
     ORDER BY p.name ASC, p.id ASC`,
    [ids],
  );
  const notesByProduct = await loadNotes(
    client,
    result.rows.map((row) => row.id),
  );

  return mapProducts(result.rows, notesByProduct);
}

/**
 * Ficha pública por slug. `products.slug` ya es único y se genera al guardar
 * desde el panel, así que no hace falta migración ni un slug derivado.
 */
export async function loadProductBySlug(
  client: Client,
  slug: string,
): Promise<ProductWithSimilarProducts | null> {
  const normalizedSlug = slug.trim().toLowerCase();

  if (!PRODUCT_SLUG_PATTERN.test(normalizedSlug)) {
    return null;
  }

  const result = await client.query<ProductRow>(
    `${PRODUCT_SELECT}
     ${PRODUCT_FROM}
     WHERE p.slug = $1
     LIMIT 1`,
    [normalizedSlug],
  );
  const row = result.rows[0];

  if (!row) {
    return null;
  }

  const notesByProduct = await loadNotes(client, [row.id]);
  const [product] = mapProducts([row], notesByProduct);

  if (!product) {
    return null;
  }

  return {
    product,
    similarProducts: await loadSimilarProducts(client, product.id),
  };
}

/** URLs de productos disponibles para el sitemap, con su última modificación. */
export async function loadProductSitemapEntries(
  client: Client,
): Promise<ProductSitemapEntry[]> {
  const result = await client.query<{ slug: string; updated_at: Date }>(
    `SELECT slug, updated_at
     FROM products
     WHERE is_available = TRUE
     ORDER BY updated_at DESC, slug ASC`,
  );

  return result.rows.map((row) => ({
    slug: row.slug,
    updatedAt: row.updated_at,
  }));
}

/** Fragancias similares calculadas en base de datos, sin cargar el catálogo. */
export async function loadSimilarProducts(
  client: Client,
  productId: string,
  limit = 8,
): Promise<Product[]> {
  if (!isUuid(productId)) {
    return [];
  }

  const safeLimit = normalizePositiveInteger(limit, 8, 24);
  const result = await client.query<ProductRow>(
    `WITH current_product AS (
       SELECT id, category_id, subcategory_id, family
       FROM products
       WHERE id = $1
     )
     ${PRODUCT_SELECT},
            (CASE WHEN p.category_id = current_product.category_id THEN 2 ELSE 0 END +
             CASE
               WHEN p.subcategory_id IS NOT NULL
                AND p.subcategory_id = current_product.subcategory_id
               THEN 1
               ELSE 0
             END +
             CASE WHEN p.family = current_product.family THEN 1 ELSE 0 END) AS similarity
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN subcategories s
            ON s.id = p.subcategory_id AND s.category_id = p.category_id
     CROSS JOIN current_product
     WHERE p.id <> current_product.id
     ORDER BY similarity DESC,
              p.featured DESC,
              c.sort_order ASC,
              p.name ASC,
              p.id ASC
     LIMIT $2`,
    [productId, safeLimit],
  );
  const notesByProduct = await loadNotes(
    client,
    result.rows.map((row) => row.id),
  );

  return mapProducts(result.rows, notesByProduct);
}
