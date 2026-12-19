import { MOCK_BANNERS, MOCK_PRODUCTS, MOCK_SETTINGS } from "@/data/mock";
import { normalizeCart } from "@/lib/cart";
import type {
  Banner,
  CartItem,
  Currency,
  Product,
  ProductCategory,
  ProductNotes,
  StoreSettings,
} from "@/types";
import { PRODUCT_CATEGORIES } from "@/types";

export const STORAGE_KEY = "aurum-perfumeria-demo-v1";

const STORAGE_VERSION = 1;

export interface PersistedStoreState {
  products: Product[];
  banners: Banner[];
  settings: StoreSettings;
  cart: CartItem[];
  isAdmin: boolean;
}

interface PersistedPayload extends PersistedStoreState {
  version: number;
}

export function createDefaultStoreState(): PersistedStoreState {
  return {
    products: MOCK_PRODUCTS.map((product) => ({
      ...product,
      notes: {
        top: [...product.notes.top],
        heart: [...product.notes.heart],
        base: [...product.notes.base],
      },
    })),
    banners: MOCK_BANNERS.map((banner) => ({ ...banner })),
    settings: { ...MOCK_SETTINGS },
    cart: [],
    isAdmin: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function isProductCategory(value: unknown): value is ProductCategory {
  return (
    typeof value === "string" &&
    (PRODUCT_CATEGORIES as readonly string[]).includes(value)
  );
}

function isCurrency(value: unknown): value is Currency {
  return value === "USD" || value === "EUR";
}

function sanitizeNotes(value: unknown): ProductNotes {
  if (!isRecord(value)) {
    return { top: [], heart: [], base: [] };
  }

  return {
    top: asStringArray(value.top),
    heart: asStringArray(value.heart),
    base: asStringArray(value.base),
  };
}

function sanitizeProduct(value: unknown): Product | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = asString(value.id).trim();
  const name = asString(value.name).trim();
  const brand = asString(value.brand).trim();
  const category = value.category;
  const price = asFiniteNumber(value.price);
  const sizeMl = asFiniteNumber(value.sizeMl);
  const stock = asFiniteNumber(value.stock);

  if (
    !id ||
    !name ||
    !brand ||
    !isProductCategory(category) ||
    price === null ||
    price < 0 ||
    sizeMl === null ||
    sizeMl <= 0 ||
    stock === null ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    return null;
  }

  return {
    id,
    name,
    brand,
    category,
    family: asString(value.family),
    notes: sanitizeNotes(value.notes),
    description: asString(value.description),
    sizeMl,
    price,
    stock,
    image: asString(value.image),
  };
}

function sanitizeBanner(value: unknown): Banner | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = asString(value.id).trim();
  const title = asString(value.title).trim();

  if (!id || !title) {
    return null;
  }

  return {
    id,
    title,
    subtitle: asString(value.subtitle),
    buttonText: asString(value.buttonText),
    link: asString(value.link),
    image: asString(value.image),
  };
}

function sanitizeSettings(
  value: unknown,
  defaults: StoreSettings,
): StoreSettings {
  if (!isRecord(value)) {
    return defaults;
  }

  const exchangeRate = asFiniteNumber(value.exchangeRate);

  return {
    currency: isCurrency(value.currency) ? value.currency : defaults.currency,
    exchangeRate:
      exchangeRate !== null && exchangeRate > 0
        ? exchangeRate
        : defaults.exchangeRate,
    whatsappNumber:
      typeof value.whatsappNumber === "string"
        ? value.whatsappNumber
        : defaults.whatsappNumber,
    instagramUrl:
      typeof value.instagramUrl === "string"
        ? value.instagramUrl
        : defaults.instagramUrl,
    tiktokUrl:
      typeof value.tiktokUrl === "string" ? value.tiktokUrl : defaults.tiktokUrl,
  };
}

function sanitizeCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!isRecord(item)) {
      return [];
    }

    const productId = asString(item.productId);
    const quantity = asFiniteNumber(item.quantity);

    if (!productId || quantity === null || !Number.isInteger(quantity)) {
      return [];
    }

    return quantity > 0 ? [{ productId, quantity }] : [];
  });
}

/**
 * Carga y valida el estado guardado en localStorage.
 * Devuelve null si no hay datos o si el JSON está corrupto.
 */
export function loadPersistedStore(): PersistedStoreState | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!isRecord(parsed) || parsed.version !== STORAGE_VERSION) {
      return null;
    }

    const defaults = createDefaultStoreState();

    const products = Array.isArray(parsed.products)
      ? parsed.products
          .map(sanitizeProduct)
          .filter((product): product is Product => product !== null)
      : defaults.products;

    const banners = Array.isArray(parsed.banners)
      ? parsed.banners
          .map(sanitizeBanner)
          .filter((banner): banner is Banner => banner !== null)
      : defaults.banners;

    const settings = sanitizeSettings(parsed.settings, defaults.settings);
    const cart = normalizeCart(sanitizeCart(parsed.cart), products);

    return {
      products,
      banners,
      settings,
      cart,
      isAdmin: parsed.isAdmin === true,
    };
  } catch (error) {
    console.warn("No se pudo leer el estado local de la tienda.", error);
    return null;
  }
}

/**
 * Guarda el estado en localStorage. Devuelve false si el navegador no tiene
 * espacio o bloquea el almacenamiento (modo privado, cuota excedida, etc.).
 */
export function savePersistedStore(state: PersistedStoreState): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const payload: PersistedPayload = {
      version: STORAGE_VERSION,
      ...state,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    console.warn("No se pudo guardar el estado local de la tienda.", error);
    return false;
  }
}
