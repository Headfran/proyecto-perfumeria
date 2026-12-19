const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Normaliza el enlace de un banner.
 * Acepta anclas (#catalogo), rutas internas (/catalogo) y URLs http(s).
 * Rechaza esquemas peligrosos como javascript: o data:.
 */
export function normalizeBannerLink(value: string): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (trimmed.startsWith("#") || trimmed.startsWith("/")) {
    return trimmed;
  }

  if (SCHEME_PATTERN.test(trimmed)) {
    return /^https?:\/\//i.test(trimmed) ? trimmed : "";
  }

  return `https://${trimmed}`;
}

/** Normaliza una URL externa (por ejemplo, Instagram o TikTok). */
export function normalizeExternalUrl(value: string): string {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (SCHEME_PATTERN.test(trimmed)) {
    return "";
  }

  return `https://${trimmed}`;
}

export function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    /^https?:\/\//i.test(trimmed)
  );
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href.trim());
}
