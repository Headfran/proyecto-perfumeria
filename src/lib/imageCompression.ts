import {
  IDEAL_IMAGE_FILE_SIZE,
  IMAGE_MAX_WIDTH,
  MAX_IMAGE_FILE_SIZE,
  isAllowedImageMimeType,
} from "@/lib/imageRules";

/**
 * Escalera de calidad WebP: empieza en 0.85 y desciende hasta 0.22.
 * Se prueba cada escalón hasta encontrar un archivo <= 600 KB (objetivo ideal)
 * o, si no es posible, el más pequeño que quede por debajo de 1 MB.
 */
const QUALITY_STEPS = [
  0.85, 0.78, 0.71, 0.64, 0.57, 0.5, 0.43, 0.36, 0.29, 0.22,
] as const;

/** Si ni con la calidad mínima se baja de 1 MB, se reduce la dimensión un 20 %. */
const DOWNSCALE_FACTOR = 0.8;
const MAX_DOWNSCALE_ROUNDS = 8;

export interface CompressImageOptions {
  /** Ancho máximo en píxeles. Nunca amplía una imagen más pequeña. */
  maxWidth?: number;
  /** Límite duro en bytes. Por defecto 1 MB (1024 * 1024). */
  maxBytes?: number;
  /** Peso ideal en bytes. Por defecto 600 KB. */
  idealBytes?: number;
}

export interface CompressedImage {
  /** Archivo WebP listo para subir. */
  file: File;
  originalSize: number;
  optimizedSize: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  /** Calidad WebP final usada por el canvas (0-1). */
  quality: number;
  /** true si el resultado quedó dentro del objetivo ideal (<= 600 KB). */
  meetsIdealTarget: boolean;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

function loadImageElement(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("No se pudo leer la imagen. Prueba con otro archivo."));
    image.src = source;
  });
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });

      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      }

      bitmap.close();
    } catch {
      // Fallback con <img> para navegadores sin createImageBitmap o que no
      // aceptan sus opciones.
    }
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImageElement(objectUrl);

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("La imagen no tiene unas dimensiones válidas.");
    }

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function drawOnCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Tu navegador no permite procesar imágenes.");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);

  return canvas;
}

function encodeWebp(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new Error(
              "No se pudo procesar la imagen. Prueba con otro archivo.",
            ),
          );
          return;
        }

        if (blob.type !== "image/webp") {
          reject(
            new Error(
              "Tu navegador no puede generar imágenes WebP. Actualízalo para continuar.",
            ),
          );
          return;
        }

        resolve(blob);
      },
      "image/webp",
      quality,
    );
  });
}

function toWebpFileName(originalName: string): string {
  const base = originalName
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `${base || "imagen"}.webp`;
}

function buildResult(
  originalFile: File,
  decoded: Pick<DecodedImage, "width" | "height">,
  blob: Blob,
  quality: number,
  width: number,
  height: number,
  idealBytes: number,
): CompressedImage {
  const file = new File([blob], toWebpFileName(originalFile.name), {
    type: "image/webp",
    lastModified: Date.now(),
  });

  return {
    file,
    originalSize: originalFile.size,
    optimizedSize: file.size,
    originalWidth: decoded.width,
    originalHeight: decoded.height,
    width,
    height,
    quality,
    meetsIdealTarget: file.size <= idealBytes,
  };
}

/**
 * Comprime una imagen en el navegador antes de subirla:
 *  - redimensiona manteniendo la proporción (sin ampliar),
 *  - convierte siempre a WebP,
 *  - baja la calidad desde 0.85 hasta lograr <= 600 KB,
 *  - si no lo consigue, devuelve el mejor resultado < 1 MB; si ni así alcanza,
 *    reduce las dimensiones progresivamente. Si es imposible, lanza un error
 *    en lugar de devolver un archivo demasiado grande.
 */
export async function compressImage(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedImage> {
  if (!isAllowedImageMimeType(file.type.toLowerCase())) {
    throw new Error("Formato no compatible. Usa una imagen JPG, PNG o WebP.");
  }

  if (file.size <= 0) {
    throw new Error("El archivo de imagen está vacío.");
  }

  if (typeof document === "undefined") {
    throw new Error("La compresión de imágenes solo funciona en el navegador.");
  }

  const maxWidth = Math.floor(options.maxWidth ?? IMAGE_MAX_WIDTH.product);

  if (!Number.isFinite(maxWidth) || maxWidth <= 0) {
    throw new Error("El ancho máximo de la imagen no es válido.");
  }

  const maxBytes = Math.min(
    options.maxBytes ?? MAX_IMAGE_FILE_SIZE,
    MAX_IMAGE_FILE_SIZE,
  );
  const idealBytes = Math.min(
    options.idealBytes ?? IDEAL_IMAGE_FILE_SIZE,
    maxBytes,
  );

  const decoded = await decodeImage(file);

  try {
    const originalWidth = decoded.width;
    const originalHeight = decoded.height;
    const initialScale = Math.min(1, maxWidth / originalWidth);
    let width = Math.max(1, Math.round(originalWidth * initialScale));
    let height = Math.max(1, Math.round(originalHeight * initialScale));

    for (let round = 0; round < MAX_DOWNSCALE_ROUNDS; round += 1) {
      const canvas = drawOnCanvas(decoded.source, width, height);
      let bestUnderLimit: { blob: Blob; quality: number } | null = null;

      for (const quality of QUALITY_STEPS) {
        const blob = await encodeWebp(canvas, quality);

        if (blob.size >= maxBytes) {
          continue;
        }

        if (!bestUnderLimit || blob.size < bestUnderLimit.blob.size) {
          bestUnderLimit = { blob, quality };
        }

        if (blob.size <= idealBytes) {
          return buildResult(
            file,
            decoded,
            blob,
            quality,
            width,
            height,
            idealBytes,
          );
        }
      }

      if (bestUnderLimit) {
        return buildResult(
          file,
          decoded,
          bestUnderLimit.blob,
          bestUnderLimit.quality,
          width,
          height,
          idealBytes,
        );
      }

      width = Math.max(1, Math.round(width * DOWNSCALE_FACTOR));
      height = Math.max(1, Math.round(height * DOWNSCALE_FACTOR));
    }

    throw new Error(
      "No se pudo optimizar la imagen por debajo de 1 MB. Prueba con otra fotografía.",
    );
  } finally {
    decoded.release();
  }
}

/** Atajo para fotos de producto: ancho máximo 1200 px. */
export function compressProductImage(file: File): Promise<CompressedImage> {
  return compressImage(file, { maxWidth: IMAGE_MAX_WIDTH.product });
}

/** Atajo para banners: ancho máximo 1920 px. */
export function compressBannerImage(file: File): Promise<CompressedImage> {
  return compressImage(file, { maxWidth: IMAGE_MAX_WIDTH.banner });
}
