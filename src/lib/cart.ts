import type { CartItem, CartLine, Product } from "@/types";

/**
 * Convierte los items guardados en el carrito en líneas completas.
 * Si un producto fue eliminado o está agotado, la línea desaparece.
 * La disponibilidad es booleana: no hay un máximo de unidades por producto.
 */
export function getCartLines(cart: CartItem[], products: Product[]): CartLine[] {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines: CartLine[] = [];

  for (const item of cart) {
    const product = productMap.get(item.productId);
    const quantity = Math.floor(item.quantity);

    if (
      !product ||
      !product.isAvailable ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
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
 * Limpia, fusiona duplicados y descarta productos agotados o eliminados.
 * Se usa al cargar el estado persistido y después de editar/eliminar productos.
 * No recorta cantidades: ya no existe un contador numérico de stock.
 */
export function normalizeCart(cart: CartItem[], products: Product[]): CartItem[] {
  const productMap = new Map(products.map((product) => [product.id, product]));
  const quantityByProduct = new Map<string, number>();
  const order: string[] = [];

  for (const item of cart) {
    const product = productMap.get(item.productId);
    const quantity = Math.floor(item.quantity);

    if (
      !product ||
      !product.isAvailable ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      continue;
    }

    if (!quantityByProduct.has(item.productId)) {
      order.push(item.productId);
      quantityByProduct.set(item.productId, 0);
    }

    const nextQuantity = (quantityByProduct.get(item.productId) ?? 0) + quantity;
    quantityByProduct.set(item.productId, nextQuantity);
  }

  return order
    .map((productId) => ({
      productId,
      quantity: quantityByProduct.get(productId) ?? 0,
    }))
    .filter((item) => item.quantity > 0);
}
