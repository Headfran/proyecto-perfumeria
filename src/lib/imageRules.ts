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
 * Formatos que el cliente intenta decodificar antes de optimizarlos.
 * HEIC/HEIF se incluyen porque las cámaras de iPhone los generan: si el
 * navegador sabe leerlos se optimizan; si no, se muestra un error claro.
 * El servidor sigue aceptando únicamente WebP/JPEG/PNG ya optimizados.
 */
export const SOURCE_IMAGE_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  "image/heic",
  "image/heif",
] as const;

/** Formatos que puede producir el canvas (WebP con fallback JPEG en iOS). */
export const OUTPUT_IMAGE_MIME_TYPES = ["image/webp", "image/jpeg"] as const;

export type OutputImageMimeType = (typeof OUTPUT_IMAGE_MIME_TYPES)[number];

export type DetectedImageMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/heic"
  | "image/heif";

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

function asciiBytes(bytes: Uint8Array, start: number, length: number): string {
  let value = "";

  for (let index = 0; index < length; index += 1) {
    value += String.fromCharCode(bytes[start + index]);
  }

  return value;
}

/**
 * Detecta el formato real por magic bytes. Es la fuente de verdad en iOS,
 * donde File.type puede llegar vacío y el nombre de la foto de Fotos puede
 * no tener extensión (p. ej. "copy_08066B5B-...").
 */
export function detectImageMimeTypeFromBytes(
  bytes: Uint8Array,
): DetectedImageMimeType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    asciiBytes(bytes, 0, 4) === "RIFF" &&
    asciiBytes(bytes, 8, 4) === "WEBP"
  ) {
    return "image/webp";
  }

  if (bytes.length >= 12 && asciiBytes(bytes, 4, 4) === "ftyp") {
    const brand = asciiBytes(bytes, 8, 4);

    if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "hevx") {
      return "image/heic";
    }

    if (brand === "mif1" || brand === "msf1") {
      return "image/heif";
    }
  }

  return null;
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
