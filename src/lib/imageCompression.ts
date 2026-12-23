import {
  IDEAL_IMAGE_FILE_SIZE,
  IMAGE_MAX_WIDTH,
  MAX_IMAGE_FILE_SIZE,
  MAX_SOURCE_IMAGE_FILE_SIZE,
  formatImageSize,
  getSourceImageMimeType,
  isSupportedSourceImageMimeType,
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
const MAX_DOWNSCALE_ROUNDS = 6;

/** Límites de tiempo para no dejar el formulario colgado en móviles lentos. */
const DECODE_TIMEOUT_MS = 30_000;
const ENCODE_TIMEOUT_MS = 20_000;

/** Cabecera suficiente para leer las dimensiones de JPEG, PNG y WebP. */
const HEADER_SCAN_BYTES = 512 * 1024;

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
  originalWidth: number;
  originalHeight: number;
  release: () => void;
}

interface ImageDimensions {
  width: number;
  height: number;
}

const DECODE_TIMEOUT_MESSAGE =
  "La imagen tardó demasiado en abrirse. Prueba con una foto más pequeña o vuelve a intentarlo.";

const SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function parseJpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  let offset = 2;

  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }

    if (offset >= bytes.length) {
      return null;
    }

    const marker = bytes[offset];
    offset += 1;

    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      continue;
    }

    if (marker === 0xd9 || marker === 0xda) {
      return null;
    }

    if (offset + 1 >= bytes.length) {
      return null;
    }

    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];

    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      return null;
    }

    if (SOF_MARKERS.has(marker)) {
      if (segmentLength < 7) {
        return null;
      }

      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];

      return width > 0 && height > 0 ? { width, height } : null;
    }

    offset += segmentLength;
  }

  return null;
}

function parseWebpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 30) {
    return null;
  }

  const chunk = String.fromCharCode(
    bytes[12],
    bytes[13],
    bytes[14],
    bytes[15],
  );

  if (chunk === "VP8X") {
    const width =
      1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    const height =
      1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));

    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (chunk === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      return null;
    }

    const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
    const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;

    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (chunk === "VP8L") {
    if (bytes[20] !== 0x2f) {
      return null;
    }

    const bits =
      (bytes[21] |
        (bytes[22] << 8) |
        (bytes[23] << 16) |
        (bytes[24] << 24)) >>>
      0;
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;

    return width > 0 && height > 0 ? { width, height } : null;
  }

  return null;
}

/**
 * Lee las dimensiones reales de la foto desde su cabecera. Es importante
 * hacerlo antes de decodificarla: así podemos pedirle al navegador que la
 * reduzca al decodificar y evitar bitmaps de 48 MP en memoria (causa habitual
 * de que la pestaña móvil se cuelgue o se cierre).
 */
async function readImageDimensions(file: File): Promise<ImageDimensions | null> {
  try {
    const buffer = await file
      .slice(0, Math.min(file.size, HEADER_SCAN_BYTES))
      .arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    if (
      bytes.length >= 24 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      const width = view.getUint32(16);
      const height = view.getUint32(20);
      return width > 0 && height > 0 ? { width, height } : null;
    }

    if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      return parseJpegDimensions(bytes);
    }

    if (
      bytes.length >= 16 &&
      String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF" &&
      String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === "WEBP"
    ) {
      return parseWebpDimensions(bytes);
    }

    return null;
  } catch {
    return null;
  }
}

async function createBitmapWithTimeout(
  file: File,
  options: ImageBitmapOptions,
): Promise<ImageBitmap> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const bitmapPromise = createImageBitmap(file, options);
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      reject(new Error(DECODE_TIMEOUT_MESSAGE));
    }, DECODE_TIMEOUT_MS);
  });

  try {
    return await Promise.race([bitmapPromise, timeoutPromise]);
  } catch (error) {
    if (timedOut) {
      void bitmapPromise
        .then((bitmap) => bitmap.close())
        .catch(() => undefined);
    }

    throw error;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function loadImageElement(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }

      settled = true;
      image.onload = null;
      image.onerror = null;
      reject(new Error(DECODE_TIMEOUT_MESSAGE));
    }, DECODE_TIMEOUT_MS);

    const finish = (callback: () => void) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      callback();
    };

    image.decoding = "async";
    image.onload = () => finish(() => resolve(image));
    image.onerror = () =>
      finish(() =>
        reject(new Error("No se pudo leer la imagen. Prueba con otro archivo.")),
      );
    image.src = source;
  });
}

async function decodeImage(
  file: File,
  maxWidth: number,
): Promise<DecodedImage> {
  const sourceDimensions = await readImageDimensions(file);
  const sourceMime = getSourceImageMimeType(file);
  const isHeicSource =
    sourceMime === "image/heic" || sourceMime === "image/heif";
  const shouldResize = sourceDimensions
    ? sourceDimensions.width > maxWidth
    : isHeicSource;

  const withOriginalDimensions = (
    width: number,
    height: number,
  ): Pick<DecodedImage, "originalWidth" | "originalHeight"> => ({
    originalWidth: sourceDimensions?.width ?? width,
    originalHeight: sourceDimensions?.height ?? height,
  });

  if (typeof createImageBitmap === "function") {
    const optionSets: ImageBitmapOptions[] = shouldResize
      ? [
          {
            imageOrientation: "from-image",
            resizeWidth: maxWidth,
            resizeQuality: "high",
          },
          {},
        ]
      : [{ imageOrientation: "from-image" }, {}];

    for (const options of optionSets) {
      try {
        const bitmap = await createBitmapWithTimeout(file, options);

        if (bitmap.width > 0 && bitmap.height > 0) {
          return {
            source: bitmap,
            width: bitmap.width,
            height: bitmap.height,
            ...withOriginalDimensions(bitmap.width, bitmap.height),
            release: () => bitmap.close(),
          };
        }

        bitmap.close();
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === DECODE_TIMEOUT_MESSAGE
        ) {
          throw error;
        }
        // Fallback con <img> para navegadores sin createImageBitmap o que no
        // aceptan sus opciones.
      }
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
      originalWidth: image.naturalWidth,
      originalHeight: image.naturalHeight,
      release: () => {
        image.src = "";
        URL.revokeObjectURL(objectUrl);
      },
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
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }

      settled = true;
      reject(
        new Error(
          "La optimización de la imagen tardó demasiado. Prueba con una foto más ligera.",
        ),
      );
    }, ENCODE_TIMEOUT_MS);

    const finish = (callback: () => void) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      callback();
    };

    canvas.toBlob(
      (blob) => {
        finish(() => {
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
        });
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
  decoded: Pick<DecodedImage, "originalWidth" | "originalHeight">,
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
    originalWidth: decoded.originalWidth,
    originalHeight: decoded.originalHeight,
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
  const sourceMime = getSourceImageMimeType(file);

  if (!isSupportedSourceImageMimeType(sourceMime)) {
    throw new Error(
      "Formato no compatible. Usa una imagen JPG, PNG, WebP, HEIC o HEIF.",
    );
  }

  if (file.size <= 0) {
    throw new Error("El archivo de imagen está vacío.");
  }

  if (file.size > MAX_SOURCE_IMAGE_FILE_SIZE) {
    throw new Error(
      `La foto original pesa ${formatImageSize(file.size)} y supera el máximo de ${formatImageSize(MAX_SOURCE_IMAGE_FILE_SIZE)}. Elige una foto más ligera.`,
    );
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

  const isHeicSource = sourceMime === "image/heic" || sourceMime === "image/heif";
  let decoded: DecodedImage;

  try {
    // Se pasa el ancho máximo para que el navegador pueda decodificar ya
    // reducido y no reservar un bitmap de cámara completo en memoria.
    decoded = await decodeImage(file, maxWidth);
  } catch (error) {
    if (
      isHeicSource &&
      !(error instanceof Error && error.message === DECODE_TIMEOUT_MESSAGE)
    ) {
      throw new Error(
        "Este navegador no pudo leer la foto HEIC/HEIF. Ábrela en Fotos y compártela como JPG, o cambia la cámara a formato «Más compatible», y vuelve a intentarlo.",
      );
    }

    throw error;
  }

  try {
    const sourceWidth = decoded.width;
    const sourceHeight = decoded.height;
    const initialScale = Math.min(1, maxWidth / sourceWidth);
    let width = Math.max(1, Math.round(sourceWidth * initialScale));
    let height = Math.max(1, Math.round(sourceHeight * initialScale));

    for (let round = 0; round < MAX_DOWNSCALE_ROUNDS; round += 1) {
      const canvas = drawOnCanvas(decoded.source, width, height);

      try {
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
      } finally {
        // Libera el backing store del canvas antes de la siguiente ronda.
        canvas.width = 0;
        canvas.height = 0;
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
