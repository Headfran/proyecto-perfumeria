import { normalizeSearchText } from "@/lib/utils";
import type { CatalogSort, Product } from "@/types";

/** Divide la consulta en tokens normalizados (sin tildes ni mayúsculas). */
export function tokenizeSearchQuery(query: string): string[] {
  return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

/**
 * Coincidencia por nombre, marca, categoría, subcategoría, familia olfativa
 * o notas (salida, corazón y fondo). Todos los tokens deben aparecer en la
 * ficha del producto; así "árabe dama" o "nicho caballero" encuentran su
 * clasificación completa.
 */
export function productMatchesSearch(
  product: Product,
  tokens: string[],
): boolean {
  if (tokens.length === 0) {
    return true;
  }

  const haystack = normalizeSearchText(
    [
      product.name,
      product.brand,
      product.category,
      product.subcategory ?? "",
      product.family,
      ...product.notes.top,
      ...product.notes.heart,
      ...product.notes.base,
    ].join(" "),
  );

  return tokens.every((token) => haystack.includes(token));
}

/** Devuelve una copia ordenada sin mutar el arreglo original. */
export function sortProducts(
  products: Product[],
  sort: CatalogSort,
): Product[] {
  if (sort === "destacados") {
    return products;
  }

  const sorted = [...products];

  if (sort === "precio-asc") {
    sorted.sort((a, b) => a.price - b.price);
    return sorted;
  }

  if (sort === "precio-desc") {
    sorted.sort((a, b) => b.price - a.price);
    return sorted;
  }

  sorted.sort((a, b) =>
    a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
  );

  return sorted;
}
