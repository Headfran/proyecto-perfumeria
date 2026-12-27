import { NextResponse } from "next/server";
import { withDb } from "@/lib/db";
import {
  PUBLIC_CATALOG_PAGE_SIZE,
  loadCatalogPage,
} from "@/lib/product-queries";
import {
  CATALOG_SORT_OPTIONS,
  type CatalogQuery,
  type CatalogSort,
  type Product,
} from "@/types";

const MAX_CATALOG_PAGE_SIZE = 24;
const MAX_CATALOG_PAGE = 1_000_000;

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control":
    "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
  "CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
} as const;

const ERROR_CACHE_HEADERS = {
  "Cache-Control": "no-store",
  "CDN-Cache-Control": "no-store",
} as const;

function normalizeText(value: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

function normalizeSearch(value: string | null): string {
  return normalizeText(value).replace(/\s+/g, " ");
}

function parseBoundedInteger(
  value: string | null,
  fallback: number,
  max: number,
): number {
  if (value === null) {
    return fallback;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return fallback;
  }

  const parsed = Number(trimmed);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(max, Math.floor(parsed));
}

function normalizeSort(value: string | null): CatalogSort | undefined {
  const normalized = normalizeText(value);

  return CATALOG_SORT_OPTIONS.some((option) => option.value === normalized)
    ? (normalized as CatalogSort)
    : undefined;
}

function readCatalogQuery(request: Request): CatalogQuery {
  const { searchParams } = new URL(request.url);
  const category = normalizeText(searchParams.get("category"));
  const subcategory = normalizeText(searchParams.get("subcategory"));
  const search = normalizeSearch(
    searchParams.get("search") || searchParams.get("q"),
  );

  return {
    categoryId: category && category !== "all" ? category : null,
    subcategory: subcategory || null,
    search,
    sort: normalizeSort(searchParams.get("sort")),
    page: parseBoundedInteger(
      searchParams.get("page"),
      1,
      MAX_CATALOG_PAGE,
    ),
    pageSize: parseBoundedInteger(
      searchParams.get("pageSize"),
      PUBLIC_CATALOG_PAGE_SIZE,
      MAX_CATALOG_PAGE_SIZE,
    ),
  };
}

function stripImageKeys(products: Product[]): Product[] {
  return products.map((product) => ({ ...product, imageKey: null }));
}

export async function GET(request: Request) {
  try {
    const query = readCatalogQuery(request);
    const page = await withDb((client) => loadCatalogPage(client, query));

    return NextResponse.json(
      {
        items: stripImageKeys(page.products),
        total: page.total,
        page: page.page,
        pageSize: page.pageSize,
        totalPages: page.totalPages,
        totalCatalog: page.totalCatalog,
        categoryCounts: page.categoryCounts,
        subcategoryCounts: page.subcategoryCounts,
      },
      { headers: PUBLIC_CACHE_HEADERS },
    );
  } catch (error) {
    console.error("No se pudo cargar la página del catálogo:", error);

    return NextResponse.json(
      { error: "No se pudo cargar el catálogo." },
      { status: 500, headers: ERROR_CACHE_HEADERS },
    );
  }
}
