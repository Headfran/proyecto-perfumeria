"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { describeClientError } from "@/lib/client-errors";
import {
  CATALOG_ALL_FILTER,
  CATALOG_ALL_SUBCATEGORY,
  type CatalogPage,
  type CatalogSort,
  type Category,
  type Product,
  type SubcategoryFilterOption,
} from "@/types";

const SEARCH_DEBOUNCE_MS = 250;
const MAX_CACHED_CATALOG_PAGES = 40;
const DEFAULT_CATALOG_SORT: CatalogSort = "destacados";
const CATALOG_API_URL = "/api/catalog/";
// Coincide con PUBLIC_CATALOG_PAGE_SIZE (12) usado por el catálogo.
const CATALOG_API_PAGE_SIZE = 12;

interface CatalogPageQuery {
  categoryId: string;
  subcategory: string;
  search: string;
  sort: CatalogSort;
  page: number;
}

interface CatalogApiResponse {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totalCatalog: number;
  categoryCounts: Record<string, number>;
  subcategoryCounts: Record<string, number>;
}

interface InFlightCatalogRequest {
  promise: Promise<CatalogPage>;
  controller: AbortController;
}

function normalizeCatalogParam(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeCatalogSearch(value: string): string {
  return normalizeCatalogParam(value).replace(/\s+/g, " ");
}

/**
 * Construye la URL canónica del endpoint. Los parámetros se normalizan y se
 * ordenan alfabéticamente para que la URL sea idéntica para la misma consulta
 * y maximice los aciertos del caché del CDN.
 */
function buildCatalogApiUrl(query: CatalogPageQuery): string {
  const params = new URLSearchParams();

  params.set(
    "category",
    normalizeCatalogParam(query.categoryId) || CATALOG_ALL_FILTER,
  );
  params.set("page", String(query.page));
  params.set("pageSize", String(CATALOG_API_PAGE_SIZE));
  params.set(
    "sort",
    normalizeCatalogParam(query.sort) || DEFAULT_CATALOG_SORT,
  );

  const search = normalizeCatalogSearch(query.search);

  if (search) {
    params.set("search", search);
  }

  const subcategory = normalizeCatalogParam(query.subcategory);

  if (subcategory) {
    params.set("subcategory", subcategory);
  }

  params.sort();

  return `${CATALOG_API_URL}?${params.toString()}`;
}

function toCatalogPage(data: CatalogApiResponse): CatalogPage {
  return {
    products: data.items,
    total: data.total,
    page: data.page,
    pageSize: data.pageSize,
    totalPages: data.totalPages,
    totalCatalog: data.totalCatalog,
    categoryCounts: data.categoryCounts,
    subcategoryCounts: data.subcategoryCounts,
  };
}

function buildFilterKey(
  categoryId: string,
  subcategory: string,
  search: string,
  sort: CatalogSort,
): string {
  return JSON.stringify([categoryId, subcategory, search, sort]);
}

/**
 * Clave canónica de una página del catálogo. Se usa para el caché en cliente,
 * la deduplicación de peticiones y el control de respuestas vigentes.
 */
function buildRequestKey(
  categoryId: string,
  subcategory: string,
  search: string,
  sort: CatalogSort,
  page: number,
): string {
  return JSON.stringify([categoryId, subcategory, search, sort, page]);
}

function setCachedCatalogPage(
  cache: Map<string, CatalogPage>,
  key: string,
  page: CatalogPage,
): void {
  // Reinsertar mantiene el orden de uso y evita que una entrada recién
  // consultada sea la próxima en salir.
  cache.delete(key);
  cache.set(key, page);

  while (cache.size > MAX_CACHED_CATALOG_PAGES) {
    const oldestKey = cache.keys().next().value;

    if (oldestKey === undefined) {
      break;
    }

    cache.delete(oldestKey);
  }
}

export type CatalogTransitionDirection = "next" | "prev" | "neutral";

export interface CatalogFiltersModel {
  query: string;
  categories: Category[];
  /**
   * Opciones del selector de subcategorías para la categoría activa. Con
   * "Todos" se agrupan por slug (Dama, Caballero, ...) para permitir el filtro
   * directo entre todas las categorías.
   */
  subcategories: SubcategoryFilterOption[];
  /** `CATALOG_ALL_FILTER` o el id de una categoría. */
  activeCategory: string;
  /** `CATALOG_ALL_SUBCATEGORY` o el slug de la subcategoría activa. */
  activeSubcategory: string;
  sort: CatalogSort;
  categoryCounts: Record<string, number>;
  subcategoryCounts: Record<string, number>;
  /** Productos que ha devuelto la página actual. */
  products: Product[];
  /** Productos conocidos en cliente (página, bolsa y similares). */
  allProducts: Product[];
  /** Total de productos del catálogo sin filtros. */
  totalCount: number;
  /** Total de productos que coinciden con los filtros activos. */
  resultCount: number;
  page: number;
  totalPages: number;
  pageSize: number;
  isLoading: boolean;
  /**
   * Dirección del último cambio: "next"/"prev" al paginar y "neutral" al
   * cambiar filtros, búsqueda u orden.
   */
  direction: CatalogTransitionDirection;
  hasActiveFilters: boolean;
  setQuery: (value: string) => void;
  setActiveCategory: (categoryId: string) => void;
  setActiveSubcategory: (subcategorySlug: string) => void;
  setSort: (sort: CatalogSort) => void;
  setPage: (page: number) => void;
  clearFilters: () => void;
}

/**
 * Estado y lógica del catálogo: búsqueda, filtro por categoría dinámica,
 * subcategoría dependiente de la categoría (o directa por slug cuando se
 * muestran todas), orden y paginación. Los filtros y la página se resuelven en
 * PostgreSQL a través de GET /api/catalog; aquí solo se conserva la página
 * visible.
 */
export function useCatalogFilters(): CatalogFiltersModel {
  const {
    products: knownProducts,
    initialCatalog,
    registerProducts,
    categories,
    subcategories,
    searchQuery,
    setSearchQuery,
    catalogCategoryState,
    catalogSubcategoryState,
    catalogSort,
    setCatalogCategoryState,
    setCatalogSubcategoryState,
    setCatalogSort,
    resetCatalogFilters,
  } = useStore();

  // Si la categoría activa se elimina del panel, se vuelve a "Todos".
  const activeCategory =
    catalogCategoryState === CATALOG_ALL_FILTER ||
    categories.some((category) => category.id === catalogCategoryState)
      ? catalogCategoryState
      : CATALOG_ALL_FILTER;

  const subcategoryOptions = useMemo<SubcategoryFilterOption[]>(() => {
    if (activeCategory !== CATALOG_ALL_FILTER) {
      // El slug es único dentro de una categoría (unique(category_id, slug)).
      return subcategories
        .filter((subcategory) => subcategory.categoryId === activeCategory)
        .map((subcategory) => ({
          slug: subcategory.slug,
          name: subcategory.name,
        }));
    }

    // Con "Todos" se ofrece el filtro directo Dama / Caballero (y cualquier
    // otra subcategoría personalizada), agrupando por slug entre categorías.
    const uniqueBySlug = new Map<
      string,
      { slug: string; name: string; sortOrder: number }
    >();

    for (const subcategory of subcategories) {
      const existing = uniqueBySlug.get(subcategory.slug);

      if (
        !existing ||
        subcategory.sortOrder < existing.sortOrder ||
        (subcategory.sortOrder === existing.sortOrder &&
          subcategory.name.localeCompare(existing.name, "es", {
            sensitivity: "base",
          }) < 0)
      ) {
        uniqueBySlug.set(subcategory.slug, {
          slug: subcategory.slug,
          name: subcategory.name,
          sortOrder: subcategory.sortOrder,
        });
      }
    }

    return [...uniqueBySlug.values()]
      .sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          a.name.localeCompare(b.name, "es", { sensitivity: "base" }),
      )
      .map(({ slug, name }) => ({ slug, name }));
  }, [subcategories, activeCategory]);

  // Si la subcategoría activa no existe para la categoría actual, se limpia.
  const activeSubcategory =
    catalogSubcategoryState !== CATALOG_ALL_SUBCATEGORY &&
    subcategoryOptions.some(
      (option) => option.slug === catalogSubcategoryState,
    )
      ? catalogSubcategoryState
      : CATALOG_ALL_SUBCATEGORY;

  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery);
  const [catalogPage, setCatalogPage] = useState<CatalogPage>(initialCatalog);
  const [pageState, setPageState] = useState<{
    key: string;
    page: number;
  }>(() => ({
    key: buildFilterKey(
      activeCategory,
      activeSubcategory,
      searchQuery,
      catalogSort,
    ),
    page: 1,
  }));
  const [isLoading, setIsLoading] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [direction, setDirection] =
    useState<CatalogTransitionDirection>("neutral");
  const { notify } = useToast();

  const initialCatalogKey = buildRequestKey(
    CATALOG_ALL_FILTER,
    CATALOG_ALL_SUBCATEGORY,
    "",
    DEFAULT_CATALOG_SORT,
    initialCatalog.page,
  );
  // La primera página del servidor corresponde a los filtros por defecto.
  const loadedKeyRef = useRef(initialCatalogKey);
  // Caché en memoria de páginas ya cargadas. Se siembra con la página inicial
  // que ya vino del servidor para que volver a ella sea instantáneo. El Map
  // conserva el orden de inserción, así que la primera clave es la más antigua.
  // Se expone como estado estable (sin setters) para poder consultarlo durante
  // el render; las mutaciones se hacen a través de pageCacheRef.
  const [pageCache] = useState<Map<string, CatalogPage>>(
    () => new Map([[initialCatalogKey, initialCatalog]]),
  );
  const pageCacheRef = useRef(pageCache);
  // Peticiones en curso para compartir una misma promesa (prefetch + paginación).
  const inFlightRequestsRef = useRef<Map<string, InFlightCatalogRequest>>(
    new Map(),
  );
  // Identifica cada petición para descartar respuestas de peticiones viejas.
  const requestIdRef = useRef(0);

  const filterKey = buildFilterKey(
    activeCategory,
    activeSubcategory,
    searchQuery,
    catalogSort,
  );
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);

  // Al cambiar cualquier filtro, búsqueda u orden se vuelve siempre a la
  // página 1; incluso al regresar a un filtro usado antes. Se ajusta durante
  // el render (patrón de estado derivado) para no lanzar una petición con la
  // página vieja antes de que el efecto la restablezca.
  const filterChanged = lastFilterKey !== filterKey;

  if (filterChanged) {
    setLastFilterKey(filterKey);
    setPageState({ key: filterKey, page: 1 });
    setDirection("neutral");

    // La página 1 del nuevo filtro puede estar ya en caché: se muestra en este
    // mismo render y se evita el skeleton y la petición al servidor.
    const cachedPage = pageCache.get(
      buildRequestKey(
        activeCategory,
        activeSubcategory,
        searchQuery,
        catalogSort,
        1,
      ),
    );

    if (cachedPage) {
      setCatalogPage(cachedPage);
      setDebouncedSearch(searchQuery);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
  }

  const currentPage =
    filterChanged || pageState.key !== filterKey ? 1 : pageState.page;

  const fetchPage = useCallback(
    (
      key: string,
      query: CatalogPageQuery,
      signal?: AbortSignal,
    ): Promise<CatalogPage> => {
      const inFlight = inFlightRequestsRef.current;
      const existing = inFlight.get(key);

      if (existing) {
        return existing.promise;
      }

      if (signal?.aborted) {
        return Promise.reject(
          new DOMException(
            "La solicitud del catálogo fue cancelada.",
            "AbortError",
          ),
        );
      }

      const controller = new AbortController();
      const abortListener = () => {
        if (inFlight.get(key)?.controller === controller) {
          inFlight.delete(key);
        }

        controller.abort();
      };

      signal?.addEventListener("abort", abortListener, { once: true });

      const loadPage = async (): Promise<CatalogPage> => {
        try {
          const response = await fetch(buildCatalogApiUrl(query), {
            signal: controller.signal,
            headers: { Accept: "application/json" },
          });

          if (!response.ok) {
            throw new Error(`El catálogo respondió con ${response.status}.`);
          }

          const data = (await response.json()) as CatalogApiResponse;
          const result = toCatalogPage(data);
          const pageCache = pageCacheRef.current;

          setCachedCatalogPage(pageCache, key, result);

          const resultKey = buildRequestKey(
            query.categoryId,
            query.subcategory,
            query.search,
            query.sort,
            result.page,
          );

          if (resultKey !== key) {
            setCachedCatalogPage(pageCache, resultKey, result);
          }

          return result;
        } finally {
          signal?.removeEventListener("abort", abortListener);

          if (inFlight.get(key)?.controller === controller) {
            inFlight.delete(key);
          }
        }
      };

      const request: InFlightCatalogRequest = {
        promise: loadPage(),
        controller,
      };

      inFlight.set(key, request);
      return request.promise;
    },
    [],
  );

  const applyCachedPage = useCallback(
    (
      categoryId: string,
      subcategory: string,
      search: string,
      sort: CatalogSort,
      requestedPage: number,
      cachedPage: CatalogPage,
    ) => {
      const pageCache = pageCacheRef.current;
      const requestedKey = buildRequestKey(
        categoryId,
        subcategory,
        search,
        sort,
        requestedPage,
      );
      setCachedCatalogPage(pageCache, requestedKey, cachedPage);

      const resultKey = buildRequestKey(
        categoryId,
        subcategory,
        search,
        sort,
        cachedPage.page,
      );

      if (resultKey !== requestedKey) {
        setCachedCatalogPage(pageCache, resultKey, cachedPage);
      }

      setCatalogPage(cachedPage);
      registerProducts(cachedPage.products);
      loadedKeyRef.current = resultKey;
    },
    [registerProducts],
  );

  useEffect(() => {
    if (debouncedSearch === searchQuery) {
      return;
    }

    const timer = window.setTimeout(
      () => setDebouncedSearch(searchQuery),
      SEARCH_DEBOUNCE_MS,
    );

    return () => window.clearTimeout(timer);
  }, [debouncedSearch, searchQuery]);

  const requestKey = buildRequestKey(
    activeCategory,
    activeSubcategory,
    debouncedSearch,
    catalogSort,
    currentPage,
  );

  // Si el usuario vuelve a los filtros/página que ya estaban cargados antes de
  // que se dispare la petición (p. ej. escribe y borra rápido), no debe quedar
  // el skeleton activo indefinidamente.
  useEffect(() => {
    if (searchQuery !== debouncedSearch) {
      return;
    }

    if (requestKey === loadedKeyRef.current) {
      setIsLoading(false);
    }
  }, [debouncedSearch, isLoading, requestKey, searchQuery]);

  useEffect(() => {
    // Mientras la búsqueda está en debounce se evita pedir una página con el
    // texto anterior; el efecto se repetirá cuando cambie debouncedSearch.
    if (searchQuery !== debouncedSearch) {
      return;
    }

    if (requestKey === loadedKeyRef.current) {
      return;
    }

    const cachedPage = pageCacheRef.current.get(requestKey);

    if (cachedPage) {
      applyCachedPage(
        activeCategory,
        activeSubcategory,
        debouncedSearch,
        catalogSort,
        currentPage,
        cachedPage,
      );

      if (cachedPage.page !== currentPage) {
        setPageState({ key: filterKey, page: cachedPage.page });
      }

      setIsLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    const abortController = new AbortController();
    let cancelled = false;

    const loadPage = async () => {
      try {
        const result = await fetchPage(
          requestKey,
          {
            categoryId: activeCategory,
            subcategory: activeSubcategory,
            search: debouncedSearch,
            sort: catalogSort,
            page: currentPage,
          },
          abortController.signal,
        );

        // Ignora respuestas obsoletas si ya se lanzó otra petición o si el
        // efecto se limpió por un cambio rápido de filtros o página.
        if (cancelled || requestId !== requestIdRef.current) {
          return;
        }

        setCatalogPage(result);
        registerProducts(result.products);
        loadedKeyRef.current = buildRequestKey(
          activeCategory,
          activeSubcategory,
          debouncedSearch,
          catalogSort,
          result.page,
        );

        if (result.page !== currentPage) {
          setPageState({ key: filterKey, page: result.page });
        }

        setIsLoading(false);
      } catch (error) {
        if (cancelled || requestId !== requestIdRef.current) {
          return;
        }

        console.error("No se pudo cargar la página del catálogo:", error);
        const retry = () => setRetryTick((tick) => tick + 1);

        // Fuerza que el efecto vuelva a pedir la misma página al reintentar.
        loadedKeyRef.current = "";

        const feedback = describeClientError(error, retry);
        notify(feedback.message, {
          tone: "error",
          title: feedback.title,
          action: feedback.action,
        });
        setIsLoading(false);
      }
    };

    setIsLoading(true);
    void loadPage();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [
    activeCategory,
    activeSubcategory,
    applyCachedPage,
    catalogSort,
    currentPage,
    debouncedSearch,
    fetchPage,
    filterKey,
    notify,
    registerProducts,
    requestKey,
    retryTick,
    searchQuery,
  ]);

  // Prefetch silencioso de las páginas adyacentes a la que se está mostrando.
  // No toca isLoading, no muestra skeletons y no notifica errores.
  useEffect(() => {
    if (searchQuery !== debouncedSearch) {
      return;
    }

    if (isLoading) {
      return;
    }

    if (catalogPage.page !== currentPage) {
      return;
    }

    if (requestKey !== loadedKeyRef.current) {
      return;
    }

    const prefetchPage = (page: number) => {
      if (page < 1 || page > catalogPage.totalPages) {
        return;
      }

      const key = buildRequestKey(
        activeCategory,
        activeSubcategory,
        debouncedSearch,
        catalogSort,
        page,
      );

      if (pageCacheRef.current.has(key)) {
        return;
      }

      if (inFlightRequestsRef.current.has(key)) {
        return;
      }

      void fetchPage(key, {
        categoryId: activeCategory,
        subcategory: activeSubcategory,
        search: debouncedSearch,
        sort: catalogSort,
        page,
      }).catch(() => {
        // El prefetch es silencioso: no debe afectar a la UI.
      });
    };

    if (catalogPage.page < catalogPage.totalPages) {
      prefetchPage(catalogPage.page + 1);
    }

    if (catalogPage.page > 1) {
      prefetchPage(catalogPage.page - 1);
    }
  }, [
    activeCategory,
    activeSubcategory,
    catalogSort,
    catalogPage,
    currentPage,
    debouncedSearch,
    fetchPage,
    isLoading,
    requestKey,
    searchQuery,
  ]);

  const setActiveCategory = useCallback(
    (categoryId: string) => {
      const nextCategory =
        categoryId === CATALOG_ALL_FILTER ||
        categories.some((category) => category.id === categoryId)
          ? categoryId
          : CATALOG_ALL_FILTER;

      // Mantiene la subcategoría si existe en la nueva categoría ("Dama" sigue
      // siendo "Dama" al pasar de Árabes a Nicho); si no, vuelve a todas.
      const subcategoryExists =
        Boolean(catalogSubcategoryState) &&
        (nextCategory === CATALOG_ALL_FILTER
          ? subcategories.some(
              (subcategory) => subcategory.slug === catalogSubcategoryState,
            )
          : subcategories.some(
              (subcategory) =>
                subcategory.categoryId === nextCategory &&
                subcategory.slug === catalogSubcategoryState,
            ));
      setCatalogCategoryState(nextCategory);

      if (catalogSubcategoryState && !subcategoryExists) {
        setCatalogSubcategoryState(CATALOG_ALL_SUBCATEGORY);
      }
    },
    [
      categories,
      subcategories,
      catalogSubcategoryState,
      setCatalogCategoryState,
      setCatalogSubcategoryState,
    ],
  );

  const setActiveSubcategory = useCallback(
    (subcategorySlug: string) => {
      setCatalogSubcategoryState(
        subcategorySlug === CATALOG_ALL_SUBCATEGORY ||
          subcategoryOptions.some(
            (option) => option.slug === subcategorySlug,
          )
          ? subcategorySlug
          : CATALOG_ALL_SUBCATEGORY,
      );
    },
    [subcategoryOptions, setCatalogSubcategoryState],
  );

  const setPage = useCallback(
    (nextPage: number) => {
      if (!Number.isFinite(nextPage)) {
        return;
      }

      const targetPage = Math.max(1, Math.floor(nextPage));

      if (targetPage === currentPage) {
        return;
      }

      setDirection(targetPage > currentPage ? "next" : "prev");

      const targetKey = buildRequestKey(
        activeCategory,
        activeSubcategory,
        searchQuery,
        catalogSort,
        targetPage,
      );
      const cachedPage = pageCacheRef.current.get(targetKey);

      if (cachedPage) {
        applyCachedPage(
          activeCategory,
          activeSubcategory,
          searchQuery,
          catalogSort,
          targetPage,
          cachedPage,
        );
        setDebouncedSearch(searchQuery);
        setPageState({ key: filterKey, page: cachedPage.page });
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setPageState({ key: filterKey, page: targetPage });
    },
    [
      activeCategory,
      activeSubcategory,
      applyCachedPage,
      catalogSort,
      currentPage,
      filterKey,
      searchQuery,
      setDebouncedSearch,
    ],
  );

  const clearFilters = useCallback(() => {
    resetCatalogFilters();
  }, [resetCatalogFilters]);

  const hasActiveFilters =
    activeCategory !== CATALOG_ALL_FILTER ||
    activeSubcategory !== CATALOG_ALL_SUBCATEGORY ||
    searchQuery.trim().length > 0;

  return {
    query: searchQuery,
    categories,
    subcategories: subcategoryOptions,
    activeCategory,
    activeSubcategory,
    sort: catalogSort,
    categoryCounts: catalogPage.categoryCounts,
    subcategoryCounts: catalogPage.subcategoryCounts,
    products: catalogPage.products,
    allProducts: knownProducts,
    totalCount: catalogPage.totalCatalog,
    resultCount: catalogPage.total,
    page: currentPage,
    totalPages: catalogPage.totalPages,
    pageSize: catalogPage.pageSize,
    isLoading,
    direction,
    hasActiveFilters,
    setQuery: setSearchQuery,
    setActiveCategory,
    setActiveSubcategory,
    setSort: setCatalogSort,
    setPage,
    clearFilters,
  };
}
