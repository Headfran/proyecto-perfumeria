import { productPath } from "@/lib/product-url";
import { isUuid } from "@/lib/validation";
import { isValidWhatsAppNumber, normalizeWhatsAppNumber } from "@/lib/whatsapp";
import type {
  Banner,
  BannerAction,
  BannerSocialNetwork,
  Category,
  ProductOption,
  StoreSettings,
  Subcategory,
} from "@/types";

/** Longitud máxima del mensaje predefinido de WhatsApp para un banner. */
export const BANNER_WHATSAPP_MESSAGE_MAX_LENGTH = 300;

type BannerSocialSettings = Pick<
  StoreSettings,
  "whatsappNumber" | "instagramUrl" | "facebookUrl"
>;

export type ResolvedBannerAction =
  | { kind: "catalog" }
  | {
      kind: "catalog-filtered";
      categoryId: string;
      subcategory: string | null;
    }
  | { kind: "footer" }
  | { kind: "product"; href: string }
  | { kind: "external"; href: string }
  | { kind: "social"; network: BannerSocialNetwork; href: string };

const PRODUCT_HREF_PATTERN = /^\/producto\/[a-z0-9]+(-[a-z0-9]+)*\/$/;

function isProductHref(value: string): boolean {
  return PRODUCT_HREF_PATTERN.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normaliza una URL externa y comprueba que sea segura: solo http(s), con
 * hostname válido. Rechaza javascript:, data:, anclas y rutas internas.
 */
export function normalizeSafeExternalUrl(value: string): string {
  const trimmed = value.trim();

  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("/")) {
    return "";
  }

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);

  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return "";
  }

  try {
    const url = new URL(hasScheme ? trimmed : `https://${trimmed}`);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      !url.hostname
    ) {
      return "";
    }

    return url.toString();
  } catch {
    return "";
  }
}

/** Enlace heredado de un banner (antes de existir las acciones estructuradas). */
function legacyActionFromLink(link: string | null | undefined): BannerAction {
  const trimmed = (link ?? "").trim();
  const external = normalizeSafeExternalUrl(trimmed);

  if (external) {
    return { type: "external", url: external };
  }

  if (trimmed === "#footer") {
    return { type: "section", section: "footer" };
  }

  // Cualquier otro enlace antiguo (ancla del catálogo, ruta interna, vacío)
  // se interpreta como el catálogo general para no romper banners existentes.
  return { type: "section", section: "catalog" };
}

/**
 * Convierte las columnas cta_action_type / cta_action_meta en una acción
 * tipada. Si la fila es antigua o el JSON no es válido, se usa `link`.
 */
export function parseStoredBannerAction(
  type: unknown,
  meta: unknown,
  legacyLink?: string | null,
): BannerAction {
  if (type === "section" && isRecord(meta)) {
    if (meta.section === "catalog") {
      return { type: "section", section: "catalog" };
    }

    if (meta.section === "footer") {
      return { type: "section", section: "footer" };
    }

    if (meta.section === "catalog_filtered") {
      const categoryId =
        typeof meta.categoryId === "string" ? meta.categoryId.trim() : "";
      const subcategory =
        typeof meta.subcategory === "string" && meta.subcategory.trim()
          ? meta.subcategory.trim()
          : null;

      if (categoryId) {
        return {
          type: "section",
          section: "catalog_filtered",
          categoryId,
          subcategory,
        };
      }
    }
  }

  if (type === "social" && isRecord(meta)) {
    if (meta.network === "whatsapp") {
      return {
        type: "social",
        network: "whatsapp",
        message: typeof meta.message === "string" ? meta.message : "",
      };
    }

    if (meta.network === "instagram" || meta.network === "facebook") {
      return { type: "social", network: meta.network };
    }
  }

  if (type === "external" && isRecord(meta) && typeof meta.url === "string") {
    const url = normalizeSafeExternalUrl(meta.url);

    if (url) {
      return { type: "external", url };
    }
  }

  if (type === "product" && isRecord(meta)) {
    const productId =
      typeof meta.productId === "string" ? meta.productId.trim() : "";

    if (isUuid(productId)) {
      return { type: "product", productId };
    }
  }

  return legacyActionFromLink(legacyLink);
}

/** URL de la red social indicada usando la configuración actual de la tienda. */
export function resolveSocialHref(
  network: BannerSocialNetwork,
  message: string,
  settings: BannerSocialSettings,
): string | null {
  if (network === "whatsapp") {
    if (!isValidWhatsAppNumber(settings.whatsappNumber)) {
      return null;
    }

    const digits = normalizeWhatsAppNumber(settings.whatsappNumber);
    const text = message.trim();

    return text
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/${digits}`;
  }

  const url =
    network === "instagram" ? settings.instagramUrl : settings.facebookUrl;

  return normalizeSafeExternalUrl(url) || null;
}

/** true si la red social elegida tiene datos suficientes en la configuración. */
export function isBannerSocialConfigured(
  network: BannerSocialNetwork,
  settings: BannerSocialSettings,
): boolean {
  return resolveSocialHref(network, "", settings) !== null;
}

function legacyResolvedAction(
  link: string | null | undefined,
): ResolvedBannerAction {
  const action = legacyActionFromLink(link);

  if (action.type === "external") {
    return { kind: "external", href: action.url };
  }

  if (action.type === "section" && action.section === "footer") {
    return { kind: "footer" };
  }

  return { kind: "catalog" };
}

/**
 * Resuelve qué debe hacer el botón en la tienda pública. Las redes sin
 * configurar caen al catálogo general para no dejar un botón sin destino.
 */
export function resolveBannerAction(
  banner: Pick<Banner, "action" | "link">,
  settings: BannerSocialSettings,
): ResolvedBannerAction {
  const { action } = banner;

  if (action.type === "product") {
    return isProductHref(banner.link)
      ? { kind: "product", href: banner.link }
      : { kind: "catalog" };
  }

  if (action.type === "section") {
    if (action.section === "footer") {
      return { kind: "footer" };
    }

    if (action.section === "catalog_filtered" && action.categoryId) {
      return {
        kind: "catalog-filtered",
        categoryId: action.categoryId,
        subcategory: action.subcategory || null,
      };
    }

    return { kind: "catalog" };
  }

  if (action.type === "social") {
    const href = resolveSocialHref(
      action.network,
      action.network === "whatsapp" ? action.message : "",
      settings,
    );

    return href
      ? { kind: "social", network: action.network, href }
      : { kind: "catalog" };
  }

  const href = normalizeSafeExternalUrl(action.url);

  return href
    ? { kind: "external", href }
    : legacyResolvedAction(banner.link);
}

/** Href seguro que se usa en el <a> del botón del carrusel. */
export function getBannerActionHref(resolved: ResolvedBannerAction): string {
  switch (resolved.kind) {
    case "catalog":
    case "catalog-filtered":
      return "#catalogo";
    case "footer":
      return "#footer";
    case "product":
    case "external":
    case "social":
      return resolved.href;
  }
}

/**
 * Enlace heredado que se guarda en banners.link: ancla para secciones,
 * `/producto/<slug>/` para productos y URL real (WhatsApp/red social/externa)
 * cuando existe un destino navegable.
 */
export function buildBannerLink(
  action: BannerAction,
  settings: BannerSocialSettings,
  productSlug?: string | null,
): string {
  if (action.type === "product") {
    return productSlug ? productPath(productSlug) : "";
  }

  return getBannerActionHref(
    resolveBannerAction({ action, link: "" }, settings),
  );
}

/** Texto legible para el listado del panel de banners. */
export function describeBannerAction(
  banner: Pick<Banner, "action" | "link">,
  settings: BannerSocialSettings,
  categories: Pick<Category, "id" | "name">[],
  subcategories: Pick<Subcategory, "categoryId" | "slug" | "name">[],
  products: Pick<ProductOption, "id" | "name">[],
): string {
  const { action } = banner;

  if (action.type === "product") {
    const product = products.find((item) => item.id === action.productId);

    return `Producto: ${product?.name ?? "producto no disponible"}`;
  }

  if (action.type === "section") {
    if (action.section === "footer") {
      return "Pie de página / Contacto";
    }

    if (action.section === "catalog_filtered") {
      const category = categories.find(
        (item) => item.id === action.categoryId,
      );
      const subcategory = action.subcategory
        ? subcategories.find(
            (item) =>
              item.categoryId === action.categoryId &&
              item.slug === action.subcategory,
          )
        : null;
      const categoryLabel = category?.name ?? "categoría no disponible";

      return action.subcategory
        ? `Catálogo: ${categoryLabel} · ${subcategory?.name ?? action.subcategory}`
        : `Catálogo: ${categoryLabel} · Todas`;
    }

    return "Catálogo general";
  }

  if (action.type === "social") {
    const labels: Record<BannerSocialNetwork, string> = {
      whatsapp: "WhatsApp",
      instagram: "Instagram",
      facebook: "Facebook",
    };

    return `Red social: ${labels[action.network]}${
      isBannerSocialConfigured(action.network, settings)
        ? ""
        : " (sin configurar)"
    }`;
  }

  return `Enlace externo: ${action.url}`;
}
