"use client";

import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import filterStyles from "@/components/CatalogFilters/CatalogFilters.module.scss";
import { cn } from "@/lib/utils";
import {
  CATALOG_ALL_FILTER,
  CATALOG_SORT_OPTIONS,
  type CatalogSort,
  type Category,
} from "@/types";

interface CatalogFiltersProps {
  query: string;
  onQueryChange: (value: string) => void;
  categories: Category[];
  activeCategory: string;
  onCategoryChange: (categoryId: string) => void;
  sort: CatalogSort;
  onSortChange: (sort: CatalogSort) => void;
  categoryCounts: Record<string, number>;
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
  sort,
  onSortChange,
  categoryCounts,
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
            placeholder="Nombre, marca, familia o notas..."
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
          <p className={filterStyles.resultCount} aria-live="polite">
            Mostrando{" "}
            <span className={filterStyles.countNumber}>{resultCount}</span> de{" "}
            <span className={filterStyles.countTotal}>{totalCount}</span>{" "}
            {totalCount === 1 ? "fragancia" : "fragancias"}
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
