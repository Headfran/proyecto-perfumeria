"use server";

import { getSession } from "@/lib/auth";
import { parseStoredBannerAction } from "@/lib/banner-actions";
import { withDb } from "@/lib/db";
import type {
  AdminDashboardData,
  Banner,
  Category,
  Product,
  ProductNotes,
  StoreSettings,
  StorefrontData,
  Subcategory,
} from "@/types";
import type { Client } from "pg";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  product_count: number;
}

interface SubcategoryRow {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
  product_count: number;
}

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

interface BannerRow {
  id: string;
  title: string;
  subtitle: string;
  button_text: string;
  link: string;
  cta_action_type: string;
  cta_action_meta: unknown;
  sort_order: number;
  is_active: boolean;
  image_url: string;
  image_key: string | null;
}

interface SettingsRow {
  currency: string;
  exchange_rate: number;
  whatsapp_number: string;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
}

const EMPTY_NOTES: ProductNotes = { top: [], heart: [], base: [] };

const DEFAULT_SETTINGS: StoreSettings = {
  currency: "USD",
  exchangeRate: 1,
  whatsappNumber: "",
  instagramUrl: "",
  tiktokUrl: "",
  facebookUrl: "",
};

async function loadCategories(client: Client): Promise<Category[]> {
  const result = await client.query<CategoryRow>(
    `SELECT c.id, c.name, c.slug, c.sort_order,
            COUNT(p.id)::int AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    productCount: row.product_count,
  }));
}

async function loadSubcategories(client: Client): Promise<Subcategory[]> {
  const result = await client.query<SubcategoryRow>(
    `SELECT s.id, s.category_id, s.name, s.slug, s.sort_order,
            COUNT(p.id)::int AS product_count
     FROM subcategories s
     LEFT JOIN products p ON p.subcategory_id = s.id
     GROUP BY s.id
     ORDER BY s.category_id ASC, s.sort_order ASC, s.name ASC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    productCount: row.product_count,
  }));
}

async function loadProducts(client: Client): Promise<Product[]> {
  const [productResult, notesResult] = [
    await client.query<ProductRow>(
      `SELECT p.id, p.slug, p.name, p.brand, p.category_id,
              c.name AS category_name, p.subcategory_id,
              s.name AS subcategory_name, p.family, p.description, p.size_ml,
              p.price::float8 AS price, p.is_available, p.featured,
              p.image_url, p.image_key
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN subcategories s
              ON s.id = p.subcategory_id AND s.category_id = p.category_id
       ORDER BY p.featured DESC, c.sort_order ASC, p.name ASC`,
    ),
    await client.query<NoteRow>(
      `SELECT product_id, layer, note
       FROM product_notes
       ORDER BY product_id,
                CASE layer WHEN 'top' THEN 1 WHEN 'heart' THEN 2 ELSE 3 END,
                position ASC`,
    ),
  ];

  const notesByProduct = new Map<string, ProductNotes>();

  for (const row of notesResult.rows) {
    let notes = notesByProduct.get(row.product_id);

    if (!notes) {
      notes = { top: [], heart: [], base: [] };
      notesByProduct.set(row.product_id, notes);
    }

    notes[row.layer].push(row.note);
  }

  return productResult.rows.map((row) => ({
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

async function loadBanners(
  client: Client,
  onlyActive: boolean,
): Promise<Banner[]> {
  const result = await client.query<BannerRow>(
    `SELECT id, title, subtitle, button_text, link, cta_action_type,
            cta_action_meta, sort_order, is_active, image_url, image_key
     FROM banners
     ${onlyActive ? "WHERE is_active = TRUE" : ""}
     ORDER BY sort_order ASC, created_at ASC, id ASC`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    buttonText: row.button_text,
    link: row.link,
    action: parseStoredBannerAction(
      row.cta_action_type,
      row.cta_action_meta,
      row.link,
    ),
    sortOrder: row.sort_order,
    isActive: row.is_active,
    image: row.image_url,
    imageKey: row.image_key,
  }));
}

async function loadSettings(client: Client): Promise<StoreSettings> {
  const result = await client.query<SettingsRow>(
    `SELECT currency, exchange_rate::float8 AS exchange_rate,
            whatsapp_number, instagram_url, tiktok_url, facebook_url
     FROM store_settings
     WHERE id = 1`,
  );
  const row = result.rows[0];

  if (!row) {
    return { ...DEFAULT_SETTINGS };
  }

  return {
    currency: row.currency === "EUR" ? "EUR" : "USD",
    exchangeRate: Number(row.exchange_rate),
    whatsappNumber: row.whatsapp_number,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    facebookUrl: row.facebook_url,
  };
}

/**
 * Lectura pública: todos los productos con notas y categoría, solo banners
 * activos en su orden y la configuración de la tienda. No expone image_key.
 */
export async function getStorefrontData(): Promise<StorefrontData> {
  return withDb(async (client) => {
    const categories = await loadCategories(client);
    const subcategories = await loadSubcategories(client);
    const products = await loadProducts(client);
    const banners = await loadBanners(client, true);
    const settings = await loadSettings(client);

    return {
      categories,
      subcategories,
      products: products.map((product) => ({ ...product, imageKey: null })),
      banners: banners.map((banner) => ({ ...banner, imageKey: null })),
      settings,
    };
  });
}

/**
 * Lectura del panel: todos los banners (activos e inactivos), productos con
 * image_key y categorías con conteo de productos. Exige sesión válida.
 */
export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const session = await getSession();

  if (!session) {
    throw new Error("No autorizado.");
  }

  return withDb(async (client) => {
    const categories = await loadCategories(client);
    const subcategories = await loadSubcategories(client);
    const products = await loadProducts(client);
    const banners = await loadBanners(client, false);
    const settings = await loadSettings(client);

    return { categories, subcategories, products, banners, settings };
  });
}
