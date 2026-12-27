"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { parseStoredBannerAction } from "@/lib/banner-actions";
import { withDb } from "@/lib/db";
import {
  DEFAULT_WHATSAPP_MESSAGE,
  DEFAULT_WHATSAPP_ORDER_MESSAGE,
  DEFAULT_WHATSAPP_PRODUCT_MESSAGE,
} from "@/lib/whatsapp";
import {
  ADMIN_PRODUCTS_PAGE_SIZE,
  PUBLIC_CATALOG_PAGE_SIZE,
  loadAdminProductsPage,
  loadCatalogPage,
  loadProductBySlug,
  loadProductOptions,
  loadProductsByIds,
  loadSimilarProducts,
} from "@/lib/product-queries";
import { isUuid } from "@/lib/validation";
import type {
  AdminDashboardData,
  Banner,
  CatalogPage,
  CatalogQuery,
  Category,
  Product,
  ProductPageData,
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
  whatsapp_message: string;
  whatsapp_product_message: string;
  whatsapp_order_message: string;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  currency: "USD",
  exchangeRate: 1,
  whatsappNumber: "",
  whatsappMessage: DEFAULT_WHATSAPP_MESSAGE,
  whatsappProductMessage: DEFAULT_WHATSAPP_PRODUCT_MESSAGE,
  whatsappOrderMessage: DEFAULT_WHATSAPP_ORDER_MESSAGE,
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
            whatsapp_number, whatsapp_message, whatsapp_product_message,
            whatsapp_order_message, instagram_url, tiktok_url, facebook_url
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
    whatsappMessage: row.whatsapp_message,
    whatsappProductMessage: row.whatsapp_product_message,
    whatsappOrderMessage: row.whatsapp_order_message,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    facebookUrl: row.facebook_url,
  };
}

function stripImageKeys(products: Product[]): Product[] {
  return products.map((product) => ({ ...product, imageKey: null }));
}

function stripCatalogImageKeys(page: CatalogPage): CatalogPage {
  return { ...page, products: stripImageKeys(page.products) };
}

/**
 * Lectura pública: categorías, subcategorías, banners activos, configuración
 * y solo la primera página del catálogo. El resto se pide con getCatalogPage.
 * No expone image_key.
 */
export async function getStorefrontData(): Promise<StorefrontData> {
  return withDb(async (client) => {
    const categories = await loadCategories(client);
    const subcategories = await loadSubcategories(client);
    const catalog = await loadCatalogPage(client, {
      page: 1,
      pageSize: PUBLIC_CATALOG_PAGE_SIZE,
      sort: "destacados",
    });
    const banners = await loadBanners(client, true);
    const settings = await loadSettings(client);

    return {
      categories,
      subcategories,
      catalog: stripCatalogImageKeys(catalog),
      banners: banners.map((banner) => ({ ...banner, imageKey: null })),
      settings,
    };
  }, "getStorefrontData");
}

/**
 * Ficha pública de una fragancia: producto, similares y configuración de la
 * tienda, resueltos en una sola conexión. La usan la página y su metadata.
 */
export async function getProductPageData(
  slug: string,
): Promise<ProductPageData | null> {
  return withDb(async (client) => {
    const result = await loadProductBySlug(client, slug);

    if (!result) {
      return null;
    }

    return {
      ...result,
      settings: await loadSettings(client),
    };
  }, "getProductPageData");
}

/**
 * Página del catálogo público con filtros, búsqueda, orden y totales. Se usa
 * desde el cliente para paginar sin volver a cargar todos los productos.
 */
export async function getCatalogPage(query: CatalogQuery): Promise<CatalogPage> {
  return withDb(async (client) => {
    const page = await loadCatalogPage(client, query ?? {});
    return stripCatalogImageKeys(page);
  }, "getCatalogPage");
}

/** Productos puntuales de la bolsa (solo los ids presentes en el navegador). */
export async function getProductsByIds(
  productIds: string[],
): Promise<Product[]> {
  if (!Array.isArray(productIds)) {
    return [];
  }

  return withDb(async (client) => {
    const products = await loadProductsByIds(client, productIds);
    return stripImageKeys(products);
  }, "getProductsByIds");
}

/** Fragancias similares a una ficha, calculadas en base de datos. */
export async function getSimilarProducts(productId: string): Promise<Product[]> {
  if (!isUuid(productId)) {
    return [];
  }

  return withDb(async (client) => {
    const products = await loadSimilarProducts(client, productId);
    return stripImageKeys(products);
  }, "getSimilarProducts");
}

/**
 * Datos iniciales del panel: banners (activos e inactivos), configuración,
 * categorías y solo la primera página de productos con image_key. El resto de
 * páginas y las búsquedas se piden con getAdminProductsPage. Exige sesión.
 */
export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const session = await getSession();

  if (!session) {
    redirect("/admin/login");
  }

  return withDb(async (client) => {
    const categories = await loadCategories(client);
    const subcategories = await loadSubcategories(client);
    const productsPage = await loadAdminProductsPage(client, {
      page: 1,
      pageSize: ADMIN_PRODUCTS_PAGE_SIZE,
      search: "",
    });
    const productOptions = await loadProductOptions(client);
    const banners = await loadBanners(client, false);
    const settings = await loadSettings(client);

    return {
      categories,
      subcategories,
      banners,
      settings,
      productsPage,
      productOptions,
    };
  }, "getAdminDashboardData");
}
