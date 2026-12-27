import type { MetadataRoute } from "next";
import { withDb } from "@/lib/db";
import {
  loadProductSitemapEntries,
  type ProductSitemapEntry,
} from "@/lib/product-queries";
import { productUrl, SITE_URL } from "@/lib/seo";

// La home y las fichas viven en PostgreSQL. Se generan por petición para que
// `next build` no dependa de la base de datos y los precios/stock estén al día.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let products: ProductSitemapEntry[] = [];

  try {
    products = await withDb((client) => loadProductSitemapEntries(client));
  } catch (error) {
    console.error(
      "No se pudieron cargar los productos para el sitemap:",
      error,
    );
  }

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: productUrl(product.slug),
    lastModified: product.updatedAt,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...productEntries,
  ];
}
