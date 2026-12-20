"use client";

import { useCallback, useMemo, useState } from "react";
import { useStore } from "@/context/StoreContext";
import {
  productMatchesSearch,
  sortProducts,
  tokenizeSearchQuery,
} from "@/lib/catalog";
import {
  CATALOG_ALL_FILTER,
  type CatalogSort,
  type Category,
  type Product,
} from "@/types";

export interface CatalogFiltersModel {
  query: string;
  categories: Category[];
  /** `CATALOG_ALL_FILTER` o el id de una categoría. */
  activeCategory: string;
  sort: CatalogSort;
  categoryCounts: Record<string, number>;
  allProducts: Product[];
  products: Product[];
  totalCount: number;
  resultCount: number;
  hasActiveFilters: boolean;
  setQuery: (value: string) => void;
  setActiveCategory: (categoryId: string) => void;
  setSort: (sort: CatalogSort) => void;
  clearFilters: () => void;
}

/**
 * Estado y lógica del catálogo: búsqueda, filtro por categoría dinámica y
 * ordenamiento. Los datos (productos y categorías) vienen de StoreContext,
 * que a su vez los recibe del servidor en cada petición.
 */
export function useCatalogFilters(): CatalogFiltersModel {
  const { products, categories, searchQuery, setSearchQuery } = useStore();
  const [activeCategoryState, setActiveCategoryState] =
    useState<string>(CATALOG_ALL_FILTER);
  const [sort, setSort] = useState<CatalogSort>("destacados");

  // Si la categoría activa se elimina del panel, se vuelve a "Todos".
  const activeCategory =
    activeCategoryState === CATALOG_ALL_FILTER ||
    categories.some((category) => category.id === activeCategoryState)
      ? activeCategoryState
      : CATALOG_ALL_FILTER;

  const tokens = useMemo(
    () => tokenizeSearchQuery(searchQuery),
    [searchQuery],
  );

  const searchedProducts = useMemo(
    () =>
      products.filter((product) => productMatchesSearch(product, tokens)),
    [products, tokens],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      [CATALOG_ALL_FILTER]: searchedProducts.length,
    };

    for (const category of categories) {
      counts[category.id] = searchedProducts.filter(
        (product) => product.categoryId === category.id,
      ).length;
    }

    return counts;
  }, [searchedProducts, categories]);

  const categoryProducts = useMemo(
    () =>
      activeCategory === CATALOG_ALL_FILTER
        ? searchedProducts
        : searchedProducts.filter(
            (product) => product.categoryId === activeCategory,
          ),
    [activeCategory, searchedProducts],
  );

  const sortedProducts = useMemo(
    () => sortProducts(categoryProducts, sort),
    [categoryProducts, sort],
  );

  const hasActiveFilters =
    activeCategory !== CATALOG_ALL_FILTER || searchQuery.trim().length > 0;

  const clearFilters = useCallback(() => {
    setActiveCategoryState(CATALOG_ALL_FILTER);
    setSort("destacados");
    setSearchQuery("");
  }, [setSearchQuery]);

  return {
    query: searchQuery,
    categories,
    activeCategory,
    sort,
    categoryCounts,
    allProducts: products,
    products: sortedProducts,
    totalCount: products.length,
    resultCount: sortedProducts.length,
    hasActiveFilters,
    setQuery: setSearchQuery,
    setActiveCategory: setActiveCategoryState,
    setSort,
    clearFilters,
  };
}
