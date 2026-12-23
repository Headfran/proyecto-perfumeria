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

/**
 * Formatos que el cliente intenta decodificar antes de convertir a WebP.
 * HEIC/HEIF se incluyen porque las cámaras de iPhone los generan: si el
 * navegador sabe leerlos se optimizan; si no, se muestra un error claro.
 * El servidor sigue aceptando únicamente WebP/JPEG/PNG ya optimizados.
 */
export const SOURCE_IMAGE_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  "image/heic",
  "image/heif",
] as const;

/** Límite duro de subida: cualquier archivo de más de 1 MiB se rechaza. */
export const MAX_IMAGE_FILE_SIZE = 1024 * 1024;

/**
 * Límite de la foto original en el cliente, antes de optimizarla. Se deja
 * margen para fotos de cámara móvil (4-12 MB) sin permitir archivos enormes
 * que tumben la pestaña durante la decodificación.
 */
export const MAX_SOURCE_IMAGE_FILE_SIZE = 40 * 1024 * 1024;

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

/** MIME de la foto que se intentará decodificar en el navegador. */
export function isSupportedSourceImageMimeType(value: string): boolean {
  return (SOURCE_IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

const EXTENSION_IMAGE_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

/**
 * Deduce el MIME de la foto original. Algunos navegadores móviles entregan
 * File.type vacío o "application/octet-stream" para las fotos de cámara; en
 * ese caso se usa la extensión para poder intentar decodificarla.
 */
export function getSourceImageMimeType(file: {
  name: string;
  type: string;
}): string {
  const declared = file.type.trim().toLowerCase();

  if (declared === "image/jpg" || declared === "image/pjpeg") {
    return "image/jpeg";
  }

  if (declared.startsWith("image/")) {
    return declared;
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_IMAGE_MIME_TYPES[extension] ?? declared;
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
