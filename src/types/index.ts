export const CATALOG_SORT_OPTIONS = [
  { value: "destacados", label: "Destacados" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "nombre-az", label: "Nombre (A-Z)" },
] as const;

export type CatalogSort = (typeof CATALOG_SORT_OPTIONS)[number]["value"];

/** Clave reservada para el pill "Todos" del catálogo. */
export const CATALOG_ALL_FILTER = "all";

export type Currency = "USD" | "EUR";

export const CURRENCIES: readonly Currency[] = ["USD", "EUR"];

export interface ProductNotes {
  /** Notas de salida */
  top: string[];
  /** Notas de corazón */
  heart: string[];
  /** Notas de fondo */
  base: string[];
}

/** Categoría/línea del catálogo (tabla categories). */
export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  /** Número de productos asociados; se usa en el panel para bloquear borrados. */
  productCount: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categoryId: string;
  /** Nombre de la categoría (JOIN con categories) para mostrar en la UI. */
  category: string;
  /** Familia olfativa, por ejemplo: "Amaderada especiada" */
  family: string;
  notes: ProductNotes;
  description: string;
  /** Presentación en mililitros */
  sizeMl: number;
  /** Precio en la moneda base configurada (USD o EUR) */
  price: number;
  /**
   * Disponibilidad manual del producto. No se lleva inventario numérico:
   * `false` equivale a "Agotado" y bloquea añadirlo a la bolsa.
   */
  isAvailable: boolean;
  featured: boolean;
  /** URL pública/CDN de la imagen (R2 o URL externa) o cadena vacía. */
  image: string;
  /** Clave del objeto en R2; null si la imagen no vive en R2 o no hay imagen. */
  imageKey: string | null;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  link: string;
  sortOrder: number;
  isActive: boolean;
  image: string;
  imageKey: string | null;
}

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
      reason: "not-found" | "out-of-stock";
      message: string;
    };

/** Datos que alimentan la tienda pública (solo banners activos). */
export interface StorefrontData {
  products: Product[];
  categories: Category[];
  banners: Banner[];
  settings: StoreSettings;
}

/** Datos del panel: incluye todos los banners (activos e inactivos). */
export type AdminDashboardData = StorefrontData;

/** Entrada de la Server Action de productos (validada en servidor). */
export interface ProductInput {
  id?: string;
  name: string;
  brand: string;
  categoryId: string;
  family: string;
  notes: ProductNotes;
  description: string;
  sizeMl: number;
  price: number;
  isAvailable: boolean;
  featured?: boolean;
  /** true si el usuario quitó la imagen existente. */
  removeImage?: boolean;
  /** Archivo ya optimizado en el cliente (WebP, < 1 MB). */
  imageFile?: File | null;
}

/** Entrada de la Server Action de banners. */
export interface BannerInput {
  id?: string;
  title: string;
  subtitle: string;
  buttonText: string;
  link: string;
  isActive?: boolean;
  /** Archivo ya optimizado en el cliente (WebP, < 1 MB). */
  imageFile?: File | null;
}

export type ActionResult<T = null> =
  | {
      ok: true;
      data: T;
      message: string;
    }
  | {
      ok: false;
      message: string;
      fieldErrors?: Record<string, string>;
    };

/** Estado que usa useActionState en el login. */
export interface AdminLoginState {
  error: string | null;
}
