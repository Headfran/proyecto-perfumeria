import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getProductPageData } from "@/actions/catalog";
import { ProductPageClient } from "./ProductPageClient";
import { StoreProvider } from "@/context/StoreContext";
import {
  absoluteAssetUrl,
  buildProductJsonLd,
  buildProductMetaDescription,
  productUrl,
  serializeJsonLd,
  SITE_NAME,
} from "@/lib/seo";
import type { StorefrontData } from "@/types";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

// `generateMetadata` y la página comparten la misma consulta por petición.
const getProductPage = cache(async (slug: string) =>
  getProductPageData(slug),
);

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProductPage(slug);

  if (!data) {
    return {
      title: "Fragancia no encontrada",
      robots: { index: false, follow: false },
    };
  }

  const { product } = data;
  const description = buildProductMetaDescription(product);
  const image = absoluteAssetUrl(product.image);
  const socialTitle = `${product.name} | ${SITE_NAME}`;
  const canonical = productUrl(product.slug);

  return {
    title: product.name,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      locale: "es_VE",
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      url: canonical,
      images: [
        {
          url: image,
          alt: `${product.brand} ${product.name}, ${product.sizeMl} ml`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const data = await getProductPage(slug);

  if (!data) {
    notFound();
  }

  const { product, similarProducts, settings } = data;
  const products = Array.from(
    new Map(
      [product, ...similarProducts].map((item) => [item.id, item] as const),
    ).values(),
  );
  const initialData: StorefrontData = {
    categories: [],
    subcategories: [],
    banners: [],
    settings,
    catalog: {
      products,
      total: products.length,
      page: 1,
      pageSize: Math.max(products.length, 1),
      totalPages: 1,
      totalCatalog: products.length,
      categoryCounts: {},
      subcategoryCounts: {},
    },
  };
  const jsonLd = buildProductJsonLd(product, settings);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <StoreProvider key={product.id} initialData={initialData}>
        <ProductPageClient
          product={product}
          similarProducts={similarProducts}
        />
      </StoreProvider>
    </>
  );
}
