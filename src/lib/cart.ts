import type { CartItem, CartLine, Product } from "@/types";

/**
 * Convierte los items guardados en el carrito en líneas completas.
 * Si un producto fue eliminado o se quedó sin stock, la línea desaparece;
 * si la cantidad supera el stock actual, se ajusta automáticamente.
 */
export function getCartLines(cart: CartItem[], products: Product[]): CartLine[] {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines: CartLine[] = [];

  for (const item of cart) {
    const product = productMap.get(item.productId);

    if (!product || product.stock <= 0 || item.quantity <= 0) {
      continue;
    }

    const quantity = Math.min(Math.floor(item.quantity), product.stock);

    if (quantity <= 0) {
      continue;
    }

    lines.push({
      productId: item.productId,
      quantity,
      product,
      lineTotal: product.price * quantity,
    });
  }

  return lines;
}

/**
 * Limpia, fusiona duplicados y ajusta cantidades al stock disponible.
 * Se usa al cargar el estado persistido y después de editar/eliminar productos.
 */
export function normalizeCart(cart: CartItem[], products: Product[]): CartItem[] {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const quantityByProduct = new Map<string, number>();
  const order: string[] = [];

  for (const item of cart) {
    const product = productMap.get(item.productId);
    const quantity = Math.floor(item.quantity);

    if (!product || product.stock <= 0 || quantity <= 0) {
      continue;
    }

    if (!quantityByProduct.has(item.productId)) {
      order.push(item.productId);
      quantityByProduct.set(item.productId, 0);
    }

    const nextQuantity = (quantityByProduct.get(item.productId) ?? 0) + quantity;
    quantityByProduct.set(
      item.productId,
      Math.min(nextQuantity, product.stock),
    );
  }

  return order
    .map((productId) => ({
      productId,
      quantity: quantityByProduct.get(productId) ?? 0,
    }))
    .filter((item) => item.quantity > 0);
}
