import { productPath } from "@/lib/product-url";
import type { Product, StoreSettings, StorefrontData } from "@/types";

const FALLBACK_SITE_URL = "https://aaparfums.com";

function resolveSiteUrl(raw: string | undefined): string {
  const value = raw?.trim();

  if (!value) {
    return FALLBACK_SITE_URL;
  }

  try {
    const url = new URL(value);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return FALLBACK_SITE_URL;
    }

    // La URL pública del sitio es la raíz; se descartan barras finales y rutas
    // accidentales para que todas las URLs absolutas sean consistentes.
    return url.origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
export const SITE_NAME = "AA Parfums";
export const SITE_TITLE = `${SITE_NAME} - Perfumería de alta gama`;
export const SITE_DESCRIPTION =
  "Perfumería de alta gama: fragancias de autor, clásicos atemporales y orientales profundos. Atención personalizada y pedidos por WhatsApp.";
export const SITE_LOGO = "/images/logo-parfums.jpg";
/** Imagen social por defecto: logo oficial; se usa como fallback si un producto no tiene foto. */
export const SITE_IMAGE = SITE_LOGO;
export const SITE_IMAGE_ALT = `Logo de ${SITE_NAME}`;

/** Convierte una ruta local en URL absoluta usando la URL pública del sitio. */
export function absoluteSiteUrl(path = "/"): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

/** URL absoluta de una imagen del CDN o de los assets locales. */
export function absoluteAssetUrl(
  src?: string | null,
  fallback = SITE_IMAGE,
): string {
  const value = src?.trim();

  if (!value) {
    return absoluteSiteUrl(fallback);
  }

  try {
    return new URL(value, `${SITE_URL}/`).toString();
  } catch {
    return absoluteSiteUrl(fallback);
  }
}

/** URL absoluta de la ficha individual de una fragancia. */
export function productUrl(slug: string): string {
  return absoluteSiteUrl(productPath(slug));
}

function truncateText(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  const candidate = normalized.slice(0, maxLength - 1);
  const lastSpace = candidate.lastIndexOf(" ");
  const clipped = lastSpace > 0 ? candidate.slice(0, lastSpace) : candidate;

  return `${clipped.trimEnd()}…`;
}

/** Resumen corto para meta description: marca, presentación, notas y texto. */
export function buildProductMetaDescription(
  product: Product,
  maxLength = 160,
): string {
  const notes = [
    ...product.notes.top,
    ...product.notes.heart,
    ...product.notes.base,
  ];
  const notesSummary =
    notes.length > 0
      ? `Notas: ${notes.slice(0, 5).join(", ")}.`
      : `Familia olfativa: ${product.family}.`;
  const intro = `${product.brand} ${product.name}, ${product.sizeMl} ml.`;
  const description = product.description.trim();

  return truncateText(
    [intro, notesSummary, description].filter(Boolean).join(" "),
    maxLength,
  );
}

/** JSON-LD seguro para incrustar en un `<script>` (evita cierres de etiqueta). */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** JSON-LD de la ficha individual de una fragancia. */
export function buildProductJsonLd(product: Product, settings: StoreSettings) {
  const url = productUrl(product.slug);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    image: [absoluteAssetUrl(product.image)],
    description: product.description || buildProductMetaDescription(product),
    sku: product.slug,
    brand: { "@type": "Brand", name: product.brand },
    category: product.category,
    url,
    offers: {
      "@type": "Offer",
      "@id": `${url}#offer`,
      url,
      price: product.price,
      priceCurrency: settings.currency,
      availability: product.isAvailable
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}

/**
 * Datos estructurados de la home: la tienda como `Store` y la primera página
 * del catálogo (la que se renderiza en el HTML inicial) como `ItemList`.
 */
export function buildStorefrontJsonLd(data: StorefrontData) {
  const products = data.catalog.products;
  const socialUrls = [
    data.settings.instagramUrl,
    data.settings.tiktokUrl,
    data.settings.facebookUrl,
  ].filter((url) => url.trim().length > 0);

  const store: Record<string, unknown> = {
    "@type": "Store",
    "@id": `${SITE_URL}/#store`,
    name: SITE_NAME,
    url: absoluteSiteUrl("/"),
    description: SITE_DESCRIPTION,
    logo: absoluteSiteUrl(SITE_LOGO),
    image: absoluteSiteUrl(SITE_IMAGE),
  };

  if (socialUrls.length > 0) {
    store.sameAs = socialUrls;
  }

  const graph: Record<string, unknown>[] = [store];

  if (products.length > 0) {
    graph.push({
      "@type": "ItemList",
      "@id": `${SITE_URL}/#catalogo`,
      name: "Colección de perfumes",
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => {
        const item: Record<string, unknown> = {
          "@type": "Product",
          name: product.name,
          brand: { "@type": "Brand", name: product.brand },
          sku: product.slug,
          category: product.category,
          description: product.description,
          url: productUrl(product.slug),
          offers: {
            "@type": "Offer",
            url: productUrl(product.slug),
            price: product.price,
            priceCurrency: data.settings.currency,
            availability: product.isAvailable
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        };

        if (product.image) {
          item.image = product.image;
        }

        return {
          "@type": "ListItem",
          position: index + 1,
          item,
        };
      }),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
