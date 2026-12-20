/**
 * Reglas de imágenes compartidas entre cliente y servidor.
 * Módulo puro (sin APIs de navegador ni de Node) para poder importarlo tanto
 * desde el Canvas del admin como desde el runtime de servidor/Workers.
 */

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/png",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

/** Límite duro de subida: cualquier archivo de más de 1 MiB se rechaza. */
export const MAX_IMAGE_FILE_SIZE = 1024 * 1024;

/** Objetivo ideal de la compresión en el cliente (600 KiB). */
export const IDEAL_IMAGE_FILE_SIZE = 600 * 1024;

/** Ancho máximo en píxeles de cada variante. Nunca se amplía una imagen. */
export const IMAGE_MAX_WIDTH = {
  product: 1200,
  banner: 1920,
} as const;

export type ImageVariant = keyof typeof IMAGE_MAX_WIDTH;

export function isAllowedImageMimeType(
  value: string,
): value is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

/** Formatea bytes para mostrarlos en el formulario del panel. */
export function formatImageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }

  if (bytes < MAX_IMAGE_FILE_SIZE) {
    const kilobytes = bytes / 1024;
    return `${kilobytes < 10 ? kilobytes.toFixed(1) : Math.round(kilobytes)} KB`;
  }

  return `${(bytes / MAX_IMAGE_FILE_SIZE).toFixed(2)} MB`;
}
