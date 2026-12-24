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
  CATALOG_ALL_SUBCATEGORY,
  type CatalogSort,
  type Category,
  type Product,
  type SubcategoryFilterOption,
} from "@/types";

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
  allProducts: Product[];
  products: Product[];
  totalCount: number;
  resultCount: number;
  hasActiveFilters: boolean;
  setQuery: (value: string) => void;
  setActiveCategory: (categoryId: string) => void;
  setActiveSubcategory: (subcategorySlug: string) => void;
  setSort: (sort: CatalogSort) => void;
  clearFilters: () => void;
}

/**
 * Estado y lógica del catálogo: búsqueda, filtro por categoría dinámica,
 * subcategoría dependiente de la categoría (o directa por slug cuando se
 * muestran todas) y ordenamiento. Los datos vienen de StoreContext, que los
 * recibe del servidor en cada petición.
 */
export function useCatalogFilters(): CatalogFiltersModel {
  const { products, categories, subcategories, searchQuery, setSearchQuery } =
    useStore();
  const [activeCategoryState, setActiveCategoryState] =
    useState<string>(CATALOG_ALL_FILTER);
  const [activeSubcategoryState, setActiveSubcategoryState] =
    useState<string>(CATALOG_ALL_SUBCATEGORY);
  const [sort, setSort] = useState<CatalogSort>("destacados");

  // Si la categoría activa se elimina del panel, se vuelve a "Todos".
  const activeCategory =
    activeCategoryState === CATALOG_ALL_FILTER ||
    categories.some((category) => category.id === activeCategoryState)
      ? activeCategoryState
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
    activeSubcategoryState !== CATALOG_ALL_SUBCATEGORY &&
    subcategoryOptions.some(
      (option) => option.slug === activeSubcategoryState,
    )
      ? activeSubcategoryState
      : CATALOG_ALL_SUBCATEGORY;

  const tokens = useMemo(
    () => tokenizeSearchQuery(searchQuery),
    [searchQuery],
  );

  const searchedProducts = useMemo(
    () =>
      products.filter((product) => productMatchesSearch(product, tokens)),
    [products, tokens],
  );

  const subcategorySlugById = useMemo(
    () =>
      new Map(
        subcategories.map((subcategory) => [
          subcategory.id,
          subcategory.slug,
        ]),
      ),
    [subcategories],
  );

  const subcategoryMatchedProducts = useMemo(() => {
    if (activeSubcategory === CATALOG_ALL_SUBCATEGORY) {
      return searchedProducts;
    }

    return searchedProducts.filter((product) => {
      if (!product.subcategoryId) {
        return false;
      }

      return (
        subcategorySlugById.get(product.subcategoryId) === activeSubcategory
      );
    });
  }, [activeSubcategory, searchedProducts, subcategorySlugById]);

  // Los contadores de categoría reflejan la búsqueda y la subcategoría activa:
  // así el número de cada pill coincide con lo que se ve al pulsarlo.
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      [CATALOG_ALL_FILTER]: subcategoryMatchedProducts.length,
    };

    for (const category of categories) {
      counts[category.id] = subcategoryMatchedProducts.filter(
        (product) => product.categoryId === category.id,
      ).length;
    }

    return counts;
  }, [subcategoryMatchedProducts, categories]);

  // Los contadores de subcategoría reflejan la búsqueda y la categoría activa,
  // pero no la propia subcategoría seleccionada, para poder cambiar entre ellas.
  const subcategoryCounts = useMemo(() => {
    const idsBySlug = new Map<string, Set<string>>();

    for (const subcategory of subcategories) {
      if (
        activeCategory !== CATALOG_ALL_FILTER &&
        subcategory.categoryId !== activeCategory
      ) {
        continue;
      }

      const ids = idsBySlug.get(subcategory.slug) ?? new Set<string>();
      ids.add(subcategory.id);
      idsBySlug.set(subcategory.slug, ids);
    }

    const searchedInCategory = searchedProducts.filter(
      (product) =>
        activeCategory === CATALOG_ALL_FILTER ||
        product.categoryId === activeCategory,
    );
    const counts: Record<string, number> = {
      [CATALOG_ALL_SUBCATEGORY]: searchedInCategory.length,
    };

    for (const option of subcategoryOptions) {
      const ids = idsBySlug.get(option.slug);

      counts[option.slug] = ids
        ? searchedInCategory.filter(
            (product) =>
              product.subcategoryId !== null && ids.has(product.subcategoryId),
          ).length
        : 0;
    }

    return counts;
  }, [
    activeCategory,
    searchedProducts,
    subcategories,
    subcategoryOptions,
  ]);

  const categoryProducts = useMemo(
    () =>
      activeCategory === CATALOG_ALL_FILTER
        ? subcategoryMatchedProducts
        : subcategoryMatchedProducts.filter(
            (product) => product.categoryId === activeCategory,
          ),
    [activeCategory, subcategoryMatchedProducts],
  );

  const sortedProducts = useMemo(
    () => sortProducts(categoryProducts, sort),
    [categoryProducts, sort],
  );

  const hasActiveFilters =
    activeCategory !== CATALOG_ALL_FILTER ||
    activeSubcategory !== CATALOG_ALL_SUBCATEGORY ||
    searchQuery.trim().length > 0;

  const setActiveCategory = useCallback(
    (categoryId: string) => {
      const nextCategory =
        categoryId === CATALOG_ALL_FILTER ||
        categories.some((category) => category.id === categoryId)
          ? categoryId
          : CATALOG_ALL_FILTER;

      setActiveCategoryState(nextCategory);
      // Mantiene la subcategoría si existe en la nueva categoría ("Dama" sigue
      // siendo "Dama" al pasar de Árabes a Nicho); si no, vuelve a todas.
      setActiveSubcategoryState((previous) => {
        if (!previous) {
          return previous;
        }

        const existsInNextCategory =
          nextCategory === CATALOG_ALL_FILTER
            ? subcategories.some(
                (subcategory) => subcategory.slug === previous,
              )
            : subcategories.some(
                (subcategory) =>
                  subcategory.categoryId === nextCategory &&
                  subcategory.slug === previous,
              );

        return existsInNextCategory ? previous : CATALOG_ALL_SUBCATEGORY;
      });
    },
    [categories, subcategories],
  );

  const setActiveSubcategory = useCallback(
    (subcategorySlug: string) => {
      setActiveSubcategoryState(
        subcategorySlug === CATALOG_ALL_SUBCATEGORY ||
          subcategoryOptions.some(
            (option) => option.slug === subcategorySlug,
          )
          ? subcategorySlug
          : CATALOG_ALL_SUBCATEGORY,
      );
    },
    [subcategoryOptions],
  );

  const clearFilters = useCallback(() => {
    setActiveCategoryState(CATALOG_ALL_FILTER);
    setActiveSubcategoryState(CATALOG_ALL_SUBCATEGORY);
    setSort("destacados");
    setSearchQuery("");
  }, [setSearchQuery]);

  return {
    query: searchQuery,
    categories,
    subcategories: subcategoryOptions,
    activeCategory,
    activeSubcategory,
    sort,
    categoryCounts,
    subcategoryCounts,
    allProducts: products,
    products: sortedProducts,
    totalCount: products.length,
    resultCount: sortedProducts.length,
    hasActiveFilters,
    setQuery: setSearchQuery,
    setActiveCategory,
    setActiveSubcategory,
    setSort,
    clearFilters,
  };
}
