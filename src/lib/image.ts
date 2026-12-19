const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_IMAGE_FILE_SIZE = 8 * 1024 * 1024;

interface OptimizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("No se pudo leer la imagen. Prueba con otro archivo."));
    image.src = source;
  });
}

/**
 * Convierte una imagen local en data URL optimizada (WebP con fallback a JPEG).
 *
 * Así la vista previa del admin funciona al instante y la imagen sobrevive a
 * una recarga en modo demo. Al conectar R2, esta función se reemplaza por una
 * subida directa y se guarda solo la URL pública.
 *
 * TODO: Subir el archivo original a Cloudflare R2 y guardar su URL pública.
 */
export async function fileToOptimizedDataUrl(
  file: File,
  options: OptimizeOptions = {},
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      "Formato no compatible. Usa una imagen JPG, PNG o WebP.",
    );
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error("La imagen no puede superar los 8 MB.");
  }

  const { maxWidth = 1600, maxHeight = 1800, quality = 0.82 } = options;
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImage(objectUrl);

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("La imagen no tiene una dimensión válida.");
    }

    const scale = Math.min(
      1,
      maxWidth / image.naturalWidth,
      maxHeight / image.naturalHeight,
    );
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Tu navegador no permite procesar imágenes.");
    }

    context.drawImage(image, 0, 0, width, height);

    const webp = canvas.toDataURL("image/webp", quality);

    if (webp.startsWith("data:image/webp")) {
      return webp;
    }

    // Fallback para navegadores que no codifican WebP desde canvas.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#121212";
    context.fillRect(0, 0, width, height);

    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
