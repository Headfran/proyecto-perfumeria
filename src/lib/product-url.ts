/** Ruta canónica de una ficha, respetando `trailingSlash: true`. */
export function productPath(slug: string): string {
  return `/producto/${encodeURIComponent(slug)}/`;
}
