import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
import { withDb } from "@/lib/db";
import { logServerError } from "@/lib/server-log";
import {
  PUBLIC_CATALOG_PAGE_SIZE,
  loadCatalogPage,
} from "@/lib/product-queries";
import { isUuid } from "@/lib/validation";
import {
  CATALOG_ALL_FILTER,
  CATALOG_SORT_OPTIONS,
  type CatalogQuery,
  type CatalogSort,
  type Product,
} from "@/types";

const MAX_CATALOG_PAGE_SIZE = 24;
const MAX_CATALOG_PAGE = 1_000_000;
const DEFAULT_CATALOG_SORT: CatalogSort = "destacados";
const CANONICAL_CATALOG_PATH = "/api/catalog/";
const SUBCATEGORY_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control":
    "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
  "CDN-Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
} as const;

const ERROR_CACHE_HEADERS = {
  "Cache-Control": "no-store",
  "CDN-Cache-Control": "no-store",
} as const;

type CatalogCacheStatus = "HIT" | "MISS" | "BYPASS";

interface EdgeCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

interface EdgeCacheEnvironment {
  cache: EdgeCache;
  waitUntil: (promise: Promise<unknown>) => void;
}

function getEdgeCacheEnvironment(): EdgeCacheEnvironment | null {
  const edgeCaches = (
    globalThis as typeof globalThis & {
      caches?: { default?: EdgeCache };
    }
  ).caches;
  const cache = edgeCaches?.default;

  if (
    !cache ||
    typeof cache.match !== "function" ||
    typeof cache.put !== "function"
  ) {
    return null;
  }

  try {
    const { ctx } = getCloudflareContext();

    if (typeof ctx.waitUntil !== "function") {
      return null;
    }

    return {
      cache,
      waitUntil: (promise) => ctx.waitUntil(promise),
    };
  } catch {
    // En next dev o fuera de Workers no hay ExecutionContext de Cloudflare.
    return null;
  }
}

function createResponseHeaders(cacheStatus: CatalogCacheStatus): Headers {
  const headers = new Headers(PUBLIC_CACHE_HEADERS);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Catalog-Cache", cacheStatus);
  return headers;
}

function createCatalogResponse(
  body: string,
  cacheStatus: CatalogCacheStatus,
): Response {
  return new Response(body, {
    status: 200,
    headers: createResponseHeaders(cacheStatus),
  });
}

function createCatalogCacheResponse(body: string): Response {
  const headers = createResponseHeaders("MISS");
  headers.delete("Vary");
  return new Response(body, {
    status: 200,
    headers,
  });
}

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
    categoryId:
      category && category !== "all" && isUuid(category) ? category : null,
    subcategory:
      subcategory && SUBCATEGORY_SLUG_PATTERN.test(subcategory)
        ? subcategory
        : null,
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

/**
 * URL canónica usada como clave de la Cache API. Incluye los parámetros
 * efectivos ya normalizados y ordenados alfabéticamente, sin cookies ni
 * cabeceras de la petición original.
 */
function buildCanonicalCatalogUrl(
  request: Request,
  query: CatalogQuery,
): string {
  const url = new URL(request.url);
  url.pathname = CANONICAL_CATALOG_PATH;
  url.hash = "";

  const params = new URLSearchParams();
  params.set("category", query.categoryId ?? CATALOG_ALL_FILTER);
  params.set("page", String(query.page ?? 1));
  params.set("pageSize", String(query.pageSize ?? PUBLIC_CATALOG_PAGE_SIZE));
  params.set("sort", query.sort ?? DEFAULT_CATALOG_SORT);

  if (query.search) {
    params.set("search", query.search);
  }

  if (query.subcategory) {
    params.set("subcategory", query.subcategory);
  }

  params.sort();
  url.search = params.toString();

  return url.toString();
}

function stripImageKeys(products: Product[]): Product[] {
  return products.map((product) => ({ ...product, imageKey: null }));
}

export async function GET(request: Request) {
  try {
    const query = readCatalogQuery(request);
    const canonicalUrl = buildCanonicalCatalogUrl(request, query);
    const edgeEnvironment = getEdgeCacheEnvironment();
    const cacheKey = edgeEnvironment
      ? new Request(canonicalUrl, { method: "GET" })
      : null;

    if (edgeEnvironment && cacheKey) {
      try {
        const cachedResponse = await edgeEnvironment.cache.match(cacheKey);

        if (cachedResponse) {
          return new Response(cachedResponse.body, {
            status: cachedResponse.status,
            statusText: cachedResponse.statusText,
            headers: createResponseHeaders("HIT"),
          });
        }
      } catch (error) {
        logServerError("catalog_cache_read_failed", error, {
          route: "GET /api/catalog",
        });
      }
    }

    const page = await withDb(
      (client) => loadCatalogPage(client, query),
      "GET /api/catalog",
    );
    const body = JSON.stringify({
      items: stripImageKeys(page.products),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
      totalPages: page.totalPages,
      totalCatalog: page.totalCatalog,
      categoryCounts: page.categoryCounts,
      subcategoryCounts: page.subcategoryCounts,
    });

    if (edgeEnvironment && cacheKey) {
      const response = createCatalogResponse(body, "MISS");

      try {
        edgeEnvironment.waitUntil(
          edgeEnvironment.cache
            .put(cacheKey, createCatalogCacheResponse(body))
            .catch((error) => {
              logServerError("catalog_cache_write_failed", error, {
                route: "GET /api/catalog",
              });
            }),
        );
      } catch (error) {
        logServerError("catalog_cache_schedule_failed", error, {
          route: "GET /api/catalog",
        });
      }

      return response;
    }

    return createCatalogResponse(body, "BYPASS");
  } catch (error) {
    logServerError("catalog_api_failed", error, {
      route: "GET /api/catalog",
      method: request.method,
    });

    return NextResponse.json(
      { error: "No se pudo cargar el catálogo." },
      { status: 500, headers: ERROR_CACHE_HEADERS },
    );
  }
}
