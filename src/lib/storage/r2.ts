import { AwsClient } from "aws4fetch";
import {
  MAX_IMAGE_FILE_SIZE,
  isAllowedImageMimeType,
  type AllowedImageMimeType,
} from "@/lib/imageRules";

/**
 * Utilidades de Cloudflare R2 (API compatible con S3).
 *
 * · Solo para el servidor: no importar desde componentes "use client".
 *   Las credenciales se leen de process.env en cada llamada.
 * · Usa aws4fetch (fetch + Web Crypto) en lugar del SDK de AWS para mantener
 *   el bundle ligero y funcionar en el runtime de Cloudflare Workers/Pages.
 * · La validación de tamaño y MIME ocurre aquí, antes de firmar o subir.
 * · La base de datos no borra objetos de R2: guarda el image_key que devuelve
 *   uploadImage y se lo pasa a deleteImage cuando la imagen se reemplaza o se
 *   elimina el producto/banner.
 */

/** Caché agresiva: cada subida usa una clave nueva e inmutable. */
export const R2_CACHE_CONTROL = "public, max-age=31536000, immutable";

const REQUIRED_ENV_VARS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_URL",
] as const;

const EXTENSION_BY_MIME: Record<AllowedImageMimeType, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export interface UploadImageResult {
  imageUrl: string;
  imageKey: string;
}

function readR2Config(): R2Config {
  const missing = REQUIRED_ENV_VARS.filter(
    (name) => !process.env[name]?.trim(),
  );

  if (missing.length > 0) {
    throw new Error(
      `Configuración de Cloudflare R2 incompleta. Faltan: ${missing.join(", ")}.`,
    );
  }

  const publicUrl = (process.env.R2_PUBLIC_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  try {
    const parsed = new URL(publicUrl);

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Protocolo no permitido.");
    }
  } catch {
    throw new Error("R2_PUBLIC_URL no es una URL válida.");
  }

  return {
    accountId: (process.env.R2_ACCOUNT_ID ?? "").trim(),
    accessKeyId: (process.env.R2_ACCESS_KEY_ID ?? "").trim(),
    secretAccessKey: (process.env.R2_SECRET_ACCESS_KEY ?? "").trim(),
    bucketName: (process.env.R2_BUCKET_NAME ?? "").trim(),
    publicUrl,
  };
}

function createR2Client(config: R2Config): AwsClient {
  return new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
}

/**
 * Validación estricta en servidor, antes de firmar o tocar R2:
 *  - MIME permitido: image/webp, image/jpeg o image/png.
 *  - Archivo no vacío y de como máximo 1 MB (1024 * 1024 bytes).
 *
 * Lanza un Error con un mensaje apto para mostrar al usuario.
 */
export function validateImageForUpload(file: File): void {
  if (
    !file ||
    typeof file.size !== "number" ||
    typeof file.type !== "string" ||
    typeof file.arrayBuffer !== "function"
  ) {
    throw new Error("El archivo de imagen no es válido.");
  }

  if (!isAllowedImageMimeType(file.type.toLowerCase())) {
    throw new Error("Formato no permitido. Usa una imagen WebP, JPEG o PNG.");
  }

  if (file.size <= 0) {
    throw new Error("El archivo de imagen está vacío.");
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error(
      "La imagen supera el límite de 1 MB permitido para subir a Cloudflare R2.",
    );
  }
}

function normalizeFolder(folder: string): string {
  const normalized = folder.trim().replace(/^\/+|\/+$/g, "");

  if (!/^[a-z0-9]+(?:[-_/][a-z0-9]+)*$/i.test(normalized)) {
    throw new Error(
      "Carpeta de R2 no válida. Usa solo letras, números, guiones o barras (p. ej. products o banners).",
    );
  }

  return normalized;
}

function normalizeImageKey(imageKey: string): string {
  const key = imageKey.trim().replace(/^\/+/, "");
  const segments = key.split("/");

  if (
    !key ||
    key.includes("\\") ||
    /^[a-z][a-z0-9+.-]*:\/\//i.test(key) ||
    segments.some(
      (segment) => !segment || segment === "." || segment === "..",
    )
  ) {
    throw new Error("La clave de imagen de R2 no es válida.");
  }

  return key;
}

function encodeImageKey(imageKey: string): string {
  return imageKey.split("/").map(encodeURIComponent).join("/");
}

function buildR2ObjectUrl(config: R2Config, imageKey: string): string {
  return `https://${config.accountId}.r2.cloudflarestorage.com/${encodeURIComponent(config.bucketName)}/${encodeImageKey(imageKey)}`;
}

function buildPublicImageUrl(config: R2Config, imageKey: string): string {
  return `${config.publicUrl}/${encodeImageKey(imageKey)}`;
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const text = (await response.text()).trim();
    return text ? `: ${text.slice(0, 300)}` : "";
  } catch {
    return "";
  }
}

/**
 * Sube una imagen a R2 y devuelve su URL pública y su clave de objeto.
 *
 * @param file Archivo ya optimizado en el cliente (<= 1 MB, WebP/JPEG/PNG).
 * @param folder Carpeta lógica dentro del bucket: "products" o "banners".
 */
export async function uploadImage(
  file: File,
  folder: string,
): Promise<UploadImageResult> {
  validateImageForUpload(file);

  const config = readR2Config();
  const safeFolder = normalizeFolder(folder);
  const mimeType = file.type.toLowerCase() as AllowedImageMimeType;
  const imageKey = `${safeFolder}/${crypto.randomUUID()}.${EXTENSION_BY_MIME[mimeType]}`;
  const client = createR2Client(config);

  const response = await client.fetch(buildR2ObjectUrl(config, imageKey), {
    method: "PUT",
    body: file,
    headers: {
      "Content-Type": mimeType,
      "Cache-Control": R2_CACHE_CONTROL,
    },
  });

  if (!response.ok) {
    throw new Error(
      `No se pudo subir la imagen a Cloudflare R2 (HTTP ${response.status})${await readErrorDetail(response)}.`,
    );
  }

  return {
    imageUrl: buildPublicImageUrl(config, imageKey),
    imageKey,
  };
}

/**
 * Borra un objeto de R2 a partir del image_key guardado en la base de datos.
 * Es idempotente: una clave vacía/nula no hace nada y un 404 se considera
 * éxito (el objeto ya no existía).
 */
export async function deleteImage(
  imageKey: string | null | undefined,
): Promise<void> {
  if (!imageKey || !imageKey.trim()) {
    return;
  }

  const key = normalizeImageKey(imageKey);
  const config = readR2Config();
  const client = createR2Client(config);
  const response = await client.fetch(buildR2ObjectUrl(config, key), {
    method: "DELETE",
  });

  if (response.ok || response.status === 404) {
    return;
  }

  throw new Error(
    `No se pudo eliminar la imagen de Cloudflare R2 (HTTP ${response.status})${await readErrorDetail(response)}.`,
  );
}
