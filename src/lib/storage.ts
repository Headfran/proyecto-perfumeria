import type { CartItem } from "@/types";

/**
 * Persistencia local exclusivamente para la bolsa de compra.
 * Los productos, categorías, banners y configuración viven en PostgreSQL.
 */
export const CART_STORAGE_KEY = "aurum-perfumeria-cart-v1";
const CART_STORAGE_VERSION = 1;

interface PersistedCart {
  version: number;
  cart: CartItem[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const quantities = new Map<string, number>();
  const order: string[] = [];

  for (const item of value) {
    if (!isRecord(item)) {
      continue;
    }

    const productId = item.productId;
    const quantity = item.quantity;

    if (
      typeof productId !== "string" ||
      !productId ||
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      continue;
    }

    if (!quantities.has(productId)) {
      order.push(productId);
      quantities.set(productId, 0);
    }

    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }

  return order.map((productId) => ({
    productId,
    quantity: quantities.get(productId) ?? 0,
  }));
}

/** Carga la bolsa guardada en este navegador. Devuelve [] si no hay datos válidos. */
export function loadCart(): CartItem[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    if (
      !isRecord(parsed) ||
      parsed.version !== CART_STORAGE_VERSION ||
      !Array.isArray(parsed.cart)
    ) {
      return [];
    }

    return sanitizeCart(parsed.cart);
  } catch (error) {
    console.warn("No se pudo leer la bolsa guardada en este navegador.", error);
    return [];
  }
}

/** Guarda la bolsa en localStorage. Devuelve false si el navegador lo bloquea. */
export function saveCart(cart: CartItem[]): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const payload: PersistedCart = {
      version: CART_STORAGE_VERSION,
      cart,
    };
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (error) {
    console.warn("No se pudo guardar la bolsa en este navegador.", error);
    return false;
  }
}
