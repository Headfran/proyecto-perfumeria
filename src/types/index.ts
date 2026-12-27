export const CATALOG_SORT_OPTIONS = [
  { value: "destacados", label: "Destacados" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
  { value: "nombre-az", label: "Nombre (A-Z)" },
] as const;

export type CatalogSort = (typeof CATALOG_SORT_OPTIONS)[number]["value"];

/** Clave reservada para el pill "Todos" del catálogo. */
export const CATALOG_ALL_FILTER = "all";

/**
 * Valor reservado del filtro de subcategoría: sin subcategoría activa.
 * Se usa cadena vacía porque los slugs de subcategoría nunca pueden estarlo.
 */
export const CATALOG_ALL_SUBCATEGORY = "";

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

/** Subcategoría del catálogo (tabla subcategories), siempre ligada a una categoría. */
export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  sortOrder: number;
  /** Número de productos asociados; se muestra en el panel de categorías. */
  productCount: number;
}

/** Opción agregada que consume el selector de subcategorías del catálogo público. */
export interface SubcategoryFilterOption {
  slug: string;
  name: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categoryId: string;
  /** Nombre de la categoría (JOIN con categories) para mostrar en la UI. */
  category: string;
  /** Id de la subcategoría o null si el producto no tiene una asignada. */
  subcategoryId: string | null;
  /** Nombre de la subcategoría (JOIN con subcategories) o null. */
  subcategory: string | null;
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

export type BannerActionType = "section" | "product" | "social" | "external";

export type BannerSectionTarget = "catalog" | "catalog_filtered" | "footer";

export type BannerSocialNetwork = "whatsapp" | "instagram" | "facebook";

/**
 * Destino configurado para el botón de un banner. El valor viaja al frontend
 * ya normalizado; la Server Action valida cada variante contra la BD.
 */
export type BannerAction =
  | { type: "section"; section: "catalog" | "footer" }
  | {
      type: "section";
      section: "catalog_filtered";
      categoryId: string;
      /** Slug de la subcategoría o null para "Todas". */
      subcategory: string | null;
    }
  | { type: "product"; productId: string }
  | { type: "social"; network: "whatsapp"; message: string }
  | { type: "social"; network: "instagram" | "facebook" }
  | { type: "external"; url: string };

/** Opción ligera de producto para selectores del panel. */
export interface ProductOption {
  id: string;
  name: string;
  brand: string;
  category: string;
  isAvailable: boolean;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  buttonText: string;
  /**
   * Enlace heredado (ancla/ruta/URL) que se mantiene sincronizado con la
   * acción para compatibilidad con consumidores antiguos.
   */
  link: string;
  action: BannerAction;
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
  /** Mensaje inicial del botón general/contacto de WhatsApp. */
  whatsappMessage: string;
  /**
   * Plantilla para consultar por un producto. Admite las variables
   * `{marca}`, `{producto}`, `{ml}` y `{cantidad}`.
   */
  whatsappProductMessage: string;
  /** Texto inicial del resumen de pedido que se envía desde la bolsa. */
  whatsappOrderMessage: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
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

/** Filtros y paginación que acepta la lectura paginada del catálogo público. */
export interface CatalogQuery {
  page?: number;
  pageSize?: number;
  /** `CATALOG_ALL_FILTER`/null o el id de una categoría. */
  categoryId?: string | null;
  /** `CATALOG_ALL_SUBCATEGORY`/null o el slug de la subcategoría. */
  subcategory?: string | null;
  search?: string;
  sort?: CatalogSort;
}

/** Página del catálogo público junto con los totales para los controles. */
export interface CatalogPage {
  products: Product[];
  /** Productos que coinciden con los filtros activos, en todas las páginas. */
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  /** Total de productos del catálogo sin aplicar filtros. */
  totalCatalog: number;
  categoryCounts: Record<string, number>;
  subcategoryCounts: Record<string, number>;
}

/** Filtros y paginación de la lectura paginada del panel de productos. */
export interface AdminProductsQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

/** Página de productos del panel (incluye `imageKey` para editar/borrar). */
export interface AdminProductsPage {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totalCatalog: number;
}

/** Datos que alimentan la tienda pública (solo banners activos). */
export interface StorefrontData {
  categories: Category[];
  subcategories: Subcategory[];
  banners: Banner[];
  settings: StoreSettings;
  /** Primera página del catálogo; el resto se pide paginado al servidor. */
  catalog: CatalogPage;
}

/** Datos del panel: banners activos e inactivos y la primera página de productos. */
export interface AdminDashboardData {
  categories: Category[];
  subcategories: Subcategory[];
  banners: Banner[];
  settings: StoreSettings;
  productsPage: AdminProductsPage;
  /** Todos los productos (id, nombre, categoría) para selectores de banners. */
  productOptions: ProductOption[];
}

/** Ficha pública de una fragancia: producto, similares y configuración de tienda. */
export interface ProductPageData {
  product: Product;
  similarProducts: Product[];
  settings: StoreSettings;
}

/** Entrada de la Server Action de productos (validada en servidor). */
export interface ProductInput {
  id?: string;
  name: string;
  brand: string;
  categoryId: string;
  /** Subcategoría opcional; debe pertenecer a categoryId. null/undefined = ninguna. */
  subcategoryId?: string | null;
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
  action: BannerAction;
  isActive?: boolean;
  /** Archivo ya optimizado en el cliente (WebP, < 1 MB). */
  imageFile?: File | null;
}

export const SESSION_EXPIRED = "SESSION_EXPIRED" as const;

export const SESSION_EXPIRED_MESSAGE =
  "Tu sesión expiró. Vuelve a iniciar sesión.";

export type ActionErrorKind =
  | "validation"
  | "server"
  | "timeout"
  | typeof SESSION_EXPIRED;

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
      errorKind?: ActionErrorKind;
    };

/** Estado que usa useActionState en el login. */
export interface AdminLoginState {
  error: string | null;
}
