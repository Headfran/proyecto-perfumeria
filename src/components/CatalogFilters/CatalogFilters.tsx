"use client";

import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tags,
  X,
} from "lucide-react";
import filterStyles from "@/components/CatalogFilters/CatalogFilters.module.scss";
import { cn } from "@/lib/utils";
import {
  CATALOG_ALL_FILTER,
  CATALOG_ALL_SUBCATEGORY,
  CATALOG_SORT_OPTIONS,
  type CatalogSort,
  type Category,
  type SubcategoryFilterOption,
} from "@/types";

interface CatalogFiltersProps {
  query: string;
  onQueryChange: (value: string) => void;
  categories: Category[];
  activeCategory: string;
  onCategoryChange: (categoryId: string) => void;
  subcategories: SubcategoryFilterOption[];
  activeSubcategory: string;
  onSubcategoryChange: (subcategorySlug: string) => void;
  sort: CatalogSort;
  onSortChange: (sort: CatalogSort) => void;
  categoryCounts: Record<string, number>;
  subcategoryCounts: Record<string, number>;
  resultCount: number;
  totalCount: number;
  hasActiveFilters: boolean;
  onClear: () => void;
}

export function CatalogFilters({
  query,
  onQueryChange,
  categories,
  activeCategory,
  onCategoryChange,
  subcategories,
  activeSubcategory,
  onSubcategoryChange,
  sort,
  onSortChange,
  categoryCounts,
  subcategoryCounts,
  resultCount,
  totalCount,
  hasActiveFilters,
  onClear,
}: CatalogFiltersProps) {
  const categoryPills = [
    { id: CATALOG_ALL_FILTER, name: "Todos" },
    ...categories.map((category) => ({
      id: category.id,
      name: category.name,
    })),
  ];

  return (
    <div className={filterStyles.root}>
      <div className={filterStyles.toolbar}>
        <div className={filterStyles.searchWrap}>
          <label htmlFor="catalog-search" className={filterStyles.srOnly}>
            Buscar perfumes
          </label>
          <Search
            aria-hidden="true"
            size={16}
            strokeWidth={1.6}
            className={filterStyles.searchIcon}
          />
          <input
            id="catalog-search"
            name="q"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Nombre, marca, categoría, subcategoría o notas..."
            className={filterStyles.searchInput}
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Limpiar búsqueda"
              className={filterStyles.clearSearch}
            >
              <X aria-hidden="true" size={14} strokeWidth={1.6} />
            </button>
          ) : null}
        </div>

        <div className={filterStyles.subcategoryWrap}>
          <label htmlFor="catalog-subcategory" className={filterStyles.srOnly}>
            Filtrar por subcategoría
          </label>
          <Tags
            aria-hidden="true"
            size={16}
            strokeWidth={1.6}
            className={filterStyles.subcategoryIcon}
          />
          <select
            id="catalog-subcategory"
            value={activeSubcategory}
            onChange={(event) =>
              onSubcategoryChange(event.target.value)
            }
            disabled={subcategories.length === 0}
            className={filterStyles.subcategorySelect}
          >
            {subcategories.length === 0 ? (
              <option value={CATALOG_ALL_SUBCATEGORY}>
                Sin subcategorías
              </option>
            ) : (
              <>
                <option value={CATALOG_ALL_SUBCATEGORY}>
                  Todas las subcategorías
                </option>
                {subcategories.map((subcategory) => (
                  <option key={subcategory.slug} value={subcategory.slug}>
                    {`${subcategory.name} (${subcategoryCounts[subcategory.slug] ?? 0})`}
                  </option>
                ))}
              </>
            )}
          </select>
          {subcategories.length > 0 ? (
            <ChevronDown
              aria-hidden="true"
              size={16}
              strokeWidth={1.6}
              className={filterStyles.subcategoryChevron}
            />
          ) : null}
        </div>

        <div className={filterStyles.sortWrap}>
          <label htmlFor="catalog-sort" className={filterStyles.srOnly}>
            Ordenar perfumes
          </label>
          <SlidersHorizontal
            aria-hidden="true"
            size={16}
            strokeWidth={1.6}
            className={filterStyles.sortIcon}
          />
          <select
            id="catalog-sort"
            value={sort}
            onChange={(event) =>
              onSortChange(event.target.value as CatalogSort)
            }
            className={filterStyles.sortSelect}
          >
            {CATALOG_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            size={16}
            strokeWidth={1.6}
            className={filterStyles.sortChevron}
          />
        </div>
      </div>

      <div className={filterStyles.secondRow}>
        <div
          role="group"
          aria-label="Filtrar por categoría"
          className={filterStyles.pills}
        >
          {categoryPills.map((filter) => {
            const isActive = filter.id === activeCategory;

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => onCategoryChange(filter.id)}
                aria-pressed={isActive}
                className={cn(
                  filterStyles.pill,
                  isActive && filterStyles.pillActive,
                )}
              >
                {filter.name}
                <span
                  className={cn(
                    filterStyles.pillCount,
                    isActive && filterStyles.pillCountActive,
                  )}
                >
                  {categoryCounts[filter.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className={filterStyles.meta}>
          <p
            aria-live="polite"
            aria-atomic="true"
            className={filterStyles.resultCount}
          >
            <span className={filterStyles.countNumber}>{resultCount}</span>
            {hasActiveFilters && resultCount !== totalCount ? (
              <>
                {" de "}
                <span className={filterStyles.countTotal}>{totalCount}</span>
              </>
            ) : null}{" "}
            {resultCount === 1 ? "fragancia" : "fragancias"}
          </p>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClear}
              className={filterStyles.clearButton}
            >
              <RotateCcw aria-hidden="true" size={14} strokeWidth={1.6} />
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
