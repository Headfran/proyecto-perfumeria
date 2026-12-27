"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { getCatalogPage } from "@/actions/catalog";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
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

function buildFilterKey(
  categoryId: string,
  subcategory: string,
  search: string,
  sort: CatalogSort,
): string {
  return JSON.stringify([categoryId, subcategory, search, sort]);
}

function buildRequestKey(
  categoryId: string,
  subcategory: string,
  search: string,
  sort: CatalogSort,
  page: number,
): string {
  return JSON.stringify([categoryId, subcategory, search, sort, page]);
}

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
 * PostgreSQL mediante getCatalogPage; aquí solo se conserva la página visible.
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
  const [isLoading, startTransition] = useTransition();
  const { notify } = useToast();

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
  }

  const currentPage =
    filterChanged || pageState.key !== filterKey ? 1 : pageState.page;

  // La primera página del servidor corresponde a los filtros por defecto.
  const loadedKeyRef = useRef(
    buildRequestKey(
      CATALOG_ALL_FILTER,
      CATALOG_ALL_SUBCATEGORY,
      "",
      "destacados",
      initialCatalog.page,
    ),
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

  useEffect(() => {
    // Mientras la búsqueda está en debounce se evita pedir una página con el
    // texto anterior; el efecto se repetirá cuando cambie debouncedSearch.
    if (searchQuery !== debouncedSearch) {
      return;
    }

    if (requestKey === loadedKeyRef.current) {
      return;
    }

    let cancelled = false;

    startTransition(async () => {
      try {
        const result = await getCatalogPage({
          categoryId: activeCategory,
          subcategory: activeSubcategory,
          search: debouncedSearch,
          sort: catalogSort,
          page: currentPage,
        });

        if (cancelled) {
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
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error("No se pudo cargar la página del catálogo:", error);
        notify("No se pudo cargar el catálogo. Inténtalo de nuevo.", {
          tone: "error",
          title: "Catálogo",
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeCategory,
    activeSubcategory,
    catalogSort,
    currentPage,
    debouncedSearch,
    filterKey,
    notify,
    registerProducts,
    requestKey,
    searchQuery,
    startTransition,
  ]);

  const setActiveCategory = useCallback(
    (categoryId: string) => {
      const nextCategory =
        categoryId === CATALOG_ALL_FILTER ||
        categories.some((category) => category.id === categoryId)
          ? categoryId
          : CATALOG_ALL_FILTER;

      setCatalogCategoryState(nextCategory);
      // Mantiene la subcategoría si existe en la nueva categoría ("Dama" sigue
      // siendo "Dama" al pasar de Árabes a Nicho); si no, vuelve a todas.
      if (!catalogSubcategoryState) {
        return;
      }

      const existsInNextCategory =
        nextCategory === CATALOG_ALL_FILTER
          ? subcategories.some(
              (subcategory) => subcategory.slug === catalogSubcategoryState,
            )
          : subcategories.some(
              (subcategory) =>
                subcategory.categoryId === nextCategory &&
                subcategory.slug === catalogSubcategoryState,
            );

      if (!existsInNextCategory) {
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

      setPageState({
        key: filterKey,
        page: Math.max(1, Math.floor(nextPage)),
      });
    },
    [filterKey],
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
    hasActiveFilters,
    setQuery: setSearchQuery,
    setActiveCategory,
    setActiveSubcategory,
    setSort: setCatalogSort,
    setPage,
    clearFilters,
  };
}
