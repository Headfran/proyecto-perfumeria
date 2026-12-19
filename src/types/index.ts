export const PRODUCT_CATEGORIES = [
  "Dama",
  "Caballero",
  "Unisex",
  "Árabes",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const CATALOG_FILTERS = ["Todos", ...PRODUCT_CATEGORIES] as const;

export type CatalogFilter = (typeof CATALOG_FILTERS)[number];

export const CATALOG_SORT_OPTIONS = [
  { value: "destacados", label: "Destacados" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "nombre-az", label: "Nombre (A-Z)" },
] as const;

export type CatalogSort = (typeof CATALOG_SORT_OPTIONS)[number]["value"];

export type Currency = "USD" | "EUR";

export interface ProductNotes {
  /** Notas de salida */
  top: string[];
  /** Notas de corazón */
  heart: string[];
  /** Notas de fondo */
  base: string[];
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  /** Familia olfativa, por ejemplo: "Amaderada especiada" */
  family: string;
  notes: ProductNotes;
  description: string;
  /** Presentación en mililitros */
  sizeMl: number;
  /** Precio en la moneda base configurada (USD o EUR) */
  price: number;
  stock: number;
  /** Ruta local, URL o data URL (imágenes subidas en modo demo) */
  image: string;
}

export type ProductDraft = Omit<Product, "id"> & { id?: string };

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  link: string;
  image: string;
}

export type BannerDraft = Omit<Banner, "id"> & { id?: string };

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CartLine extends CartItem {
  product: Product;
  lineTotal: number;
}

export interface StoreSettings {
  currency: Currency;
  /** Bolívares por cada unidad de la moneda base */
  exchangeRate: number;
  /** Número de WhatsApp del negocio, con código de país */
  whatsappNumber: string;
  instagramUrl: string;
  tiktokUrl: string;
}

export type AddToCartResult =
  | {
      ok: true;
      added: number;
      message?: string;
    }
  | {
      ok: false;
      reason: "not-found" | "out-of-stock" | "stock-limit";
      message: string;
    };
