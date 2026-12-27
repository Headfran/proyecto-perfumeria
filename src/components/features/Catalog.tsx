"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SearchX,
} from "lucide-react";
import { CatalogFilters } from "@/components/CatalogFilters/CatalogFilters";
import { useCatalogFilters } from "@/components/CatalogFilters/useCatalogFilters";
import { ProductCard } from "@/components/features/ProductCard";
import { ProductModal } from "@/components/features/ProductModal";
import catalogStyles from "@/components/features/Catalog.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { cn } from "@/lib/utils";
import { CATALOG_ALL_SUBCATEGORY } from "@/types";

export function Catalog() {
  const filters = useCatalogFilters();
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );

  const selectedProduct =
    filters.allProducts.find(
      (product) => product.id === selectedProductId,
    ) ?? null;
  const activeSubcategoryName =
    filters.activeSubcategory !== CATALOG_ALL_SUBCATEGORY
      ? filters.subcategories.find(
          (option) => option.slug === filters.activeSubcategory,
        )?.name
      : null;

  const scrollToCatalogStart = () => {
    const target = document.getElementById("catalogo");

    if (!target) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage === filters.page || filters.isLoading) {
      return;
    }

    filters.setPage(nextPage);
    scrollToCatalogStart();
  };

  return (
    <section id="catalogo" className={catalogStyles.section}>
      <div className={catalogStyles.container}>
        <div className={catalogStyles.header}>
          <span className={catalogStyles.eyebrow}>Catálogo exclusivo</span>
          <h2 className={catalogStyles.title}>Nuestra colección</h2>
        </div>

        <CatalogFilters
          query={filters.query}
          onQueryChange={filters.setQuery}
          categories={filters.categories}
          activeCategory={filters.activeCategory}
          onCategoryChange={filters.setActiveCategory}
          subcategories={filters.subcategories}
          activeSubcategory={filters.activeSubcategory}
          onSubcategoryChange={filters.setActiveSubcategory}
          sort={filters.sort}
          onSortChange={filters.setSort}
          categoryCounts={filters.categoryCounts}
          subcategoryCounts={filters.subcategoryCounts}
          resultCount={filters.resultCount}
          totalCount={filters.totalCount}
          hasActiveFilters={filters.hasActiveFilters}
          onClear={filters.clearFilters}
        />

        {filters.resultCount > 0 ? (
          <div
            aria-busy={filters.isLoading}
            className={catalogStyles.grid}
          >
            {filters.products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenDetails={setSelectedProductId}
              />
            ))}
          </div>
        ) : (
          <div className={catalogStyles.empty}>
            <SearchX
              aria-hidden="true"
              size={28}
              strokeWidth={1.4}
              className={catalogStyles.emptyIcon}
            />
            <h3 className={catalogStyles.emptyTitle}>
              {filters.totalCount === 0
                ? "La colección está tomando forma"
                : "No encontramos esa estela"}
            </h3>
            <p className={catalogStyles.emptyText}>
              {filters.totalCount === 0
                ? "La maison está preparando su próxima selección. Vuelve pronto."
                : activeSubcategoryName
                  ? `No hay fragancias en la subcategoría «${activeSubcategoryName}» con esos criterios. Prueba con otra palabra o cambia de subcategoría.`
                  : "Prueba con otra palabra, cambia de subcategoría o explora todas las categorías. La fragancia indicada te espera."}
            </p>
            {filters.hasActiveFilters ? (
              <button
                type="button"
                onClick={filters.clearFilters}
                className={cn(
                  buttonClasses("outline", "sm"),
                  catalogStyles.emptyAction,
                )}
              >
                <RotateCcw aria-hidden="true" size={14} strokeWidth={1.6} />
                Restablecer filtros
              </button>
            ) : null}
          </div>
        )}

        {filters.resultCount > 0 && filters.totalPages > 1 ? (
          <nav
            aria-label="Paginación del catálogo"
            aria-busy={filters.isLoading}
            className={catalogStyles.pagination}
          >
            <button
              type="button"
              onClick={() => handlePageChange(filters.page - 1)}
              disabled={filters.page <= 1 || filters.isLoading}
              className={cn(
                buttonClasses("outline", "sm"),
                catalogStyles.paginationButton,
              )}
            >
              <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.6} />
              Anterior
            </button>

            <p aria-live="polite" className={catalogStyles.pageStatus}>
              Página{" "}
              <strong className={catalogStyles.pageNumber}>
                {filters.page}
              </strong>{" "}
              de {filters.totalPages}
            </p>

            <button
              type="button"
              onClick={() => handlePageChange(filters.page + 1)}
              disabled={
                filters.page >= filters.totalPages || filters.isLoading
              }
              className={cn(
                buttonClasses("outline", "sm"),
                catalogStyles.paginationButton,
              )}
            >
              Siguiente
              <ChevronRight aria-hidden="true" size={14} strokeWidth={1.6} />
            </button>
          </nav>
        ) : null}
      </div>

      {selectedProduct ? (
        <ProductModal
          key={selectedProduct.id}
          product={selectedProduct}
          onClose={() => setSelectedProductId(null)}
          onSelectProduct={setSelectedProductId}
        />
      ) : null}
    </section>
  );
}
