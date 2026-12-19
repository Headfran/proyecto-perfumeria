"use client";

import { useCallback, useMemo, useState } from "react";
import { useStore } from "@/context/StoreContext";
import {
  productMatchesSearch,
  sortProducts,
  tokenizeSearchQuery,
} from "@/lib/catalog";
import {
  CATALOG_FILTERS,
  type CatalogFilter,
  type CatalogSort,
  type Product,
} from "@/types";

export interface CatalogFiltersModel {
  query: string;
  activeCategory: CatalogFilter;
  sort: CatalogSort;
  categoryCounts: Record<CatalogFilter, number>;
  allProducts: Product[];
  products: Product[];
  totalCount: number;
  resultCount: number;
  hasActiveFilters: boolean;
  setQuery: (value: string) => void;
  setActiveCategory: (category: CatalogFilter) => void;
  setSort: (sort: CatalogSort) => void;
  clearFilters: () => void;
}

/**
 * Estado y lógica del catálogo:
 * búsqueda en tiempo real (nombre, marca, familia y notas), filtro por
 * categoría y ordenamiento. Lee los productos desde StoreContext para que
 * los cambios de /admin se reflejen sin recargar.
 */
export function useCatalogFilters(): CatalogFiltersModel {
  const { products, searchQuery, setSearchQuery } = useStore();
  const [activeCategory, setActiveCategory] =
    useState<CatalogFilter>("Todos");
  const [sort, setSort] = useState<CatalogSort>("destacados");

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
    const counts = {} as Record<CatalogFilter, number>;

    for (const filter of CATALOG_FILTERS) {
      counts[filter] =
        filter === "Todos"
          ? searchedProducts.length
          : searchedProducts.filter((product) => product.category === filter)
              .length;
    }

    return counts;
  }, [searchedProducts]);

  const categoryProducts = useMemo(
    () =>
      activeCategory === "Todos"
        ? searchedProducts
        : searchedProducts.filter(
            (product) => product.category === activeCategory,
          ),
    [activeCategory, searchedProducts],
  );

  const sortedProducts = useMemo(
    () => sortProducts(categoryProducts, sort),
    [categoryProducts, sort],
  );

  const hasActiveFilters =
    activeCategory !== "Todos" || searchQuery.trim().length > 0;

  const clearFilters = useCallback(() => {
    setActiveCategory("Todos");
    setSort("destacados");
    setSearchQuery("");
  }, [setSearchQuery]);

  return {
    query: searchQuery,
    activeCategory,
    sort,
    categoryCounts,
    allProducts: products,
    products: sortedProducts,
    totalCount: products.length,
    resultCount: sortedProducts.length,
    hasActiveFilters,
    setQuery: setSearchQuery,
    setActiveCategory,
    setSort,
    clearFilters,
  };
}
