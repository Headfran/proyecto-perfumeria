"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SearchX,
} from "lucide-react";
import { CatalogFilters } from "@/components/CatalogFilters/CatalogFilters";
import {
  useCatalogFilters,
  type CatalogTransitionDirection,
} from "@/components/CatalogFilters/useCatalogFilters";
import { ProductCard } from "@/components/features/ProductCard";
import { ProductModal } from "@/components/features/ProductModal";
import catalogStyles from "@/components/features/Catalog.module.scss";
import cardStyles from "@/components/features/ProductCard.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { cn } from "@/lib/utils";
import { CATALOG_ALL_SUBCATEGORY } from "@/types";

const MAX_SKELETON_CARDS = 12;

const enterAnimationClass: Record<CatalogTransitionDirection, string> = {
  next: catalogStyles.gridEnterNext,
  prev: catalogStyles.gridEnterPrev,
  neutral: catalogStyles.gridEnterFade,
};

const exitAnimationClass: Record<CatalogTransitionDirection, string> = {
  next: catalogStyles.gridExitNext,
  prev: catalogStyles.gridExitPrev,
  neutral: catalogStyles.gridExitFade,
};

function CatalogSkeletonCard() {
  return (
    <div className={cn(cardStyles.card, catalogStyles.skeletonCard)}>
      <div className={cn(cardStyles.media, catalogStyles.skeletonMedia)}>
        <div className={cardStyles.imageZoom} />
      </div>
      <div className={cn(cardStyles.body, catalogStyles.skeletonBody)}>
        <span
          className={cn(catalogStyles.skeletonBar, catalogStyles.skeletonBrand)}
        />
        <span
          className={cn(catalogStyles.skeletonBar, catalogStyles.skeletonName)}
        />
        <span
          className={cn(catalogStyles.skeletonBar, catalogStyles.skeletonMeta)}
        />
        <span
          className={cn(catalogStyles.skeletonBar, catalogStyles.skeletonLine)}
        />
        <span
          className={cn(
            catalogStyles.skeletonBar,
            catalogStyles.skeletonLineShort,
          )}
        />
        <div className={catalogStyles.skeletonPriceRow}>
          <span
            className={cn(
              catalogStyles.skeletonBar,
              catalogStyles.skeletonPrice,
            )}
          />
          <span
            className={cn(
              catalogStyles.skeletonBar,
              catalogStyles.skeletonDetails,
            )}
          />
        </div>
      </div>
    </div>
  );
}

export function Catalog() {
  const filters = useCatalogFilters();
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const [hasTransitioned, setHasTransitioned] = useState(false);

  const skeletonCount =
    filters.pageSize > 0
      ? Math.min(filters.pageSize, MAX_SKELETON_CARDS)
      : MAX_SKELETON_CARDS;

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

    // El scroll se inicia antes de pedir la página; no depende del fetch.
    setHasTransitioned(true);
    scrollToCatalogStart();
    filters.setPage(nextPage);
  };

  const handleQueryChange = (value: string) => {
    if (value !== filters.query) {
      setHasTransitioned(true);
    }

    // Mientras se escribe se conserva el foco y la posición del buscador.
    const searchInputFocused =
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLInputElement;

    if (!searchInputFocused) {
      scrollToCatalogStart();
    }

    filters.setQuery(value);
  };

  const handleCategoryChange = (categoryId: string) => {
    if (categoryId !== filters.activeCategory) {
      setHasTransitioned(true);
    }

    scrollToCatalogStart();
    filters.setActiveCategory(categoryId);
  };

  const handleSubcategoryChange = (subcategorySlug: string) => {
    if (subcategorySlug !== filters.activeSubcategory) {
      setHasTransitioned(true);
    }

    scrollToCatalogStart();
    filters.setActiveSubcategory(subcategorySlug);
  };

  const handleSortChange = (sort: typeof filters.sort) => {
    if (sort !== filters.sort) {
      setHasTransitioned(true);
    }

    scrollToCatalogStart();
    filters.setSort(sort);
  };

  const handleClearFilters = () => {
    if (filters.hasActiveFilters) {
      setHasTransitioned(true);
    }

    scrollToCatalogStart();
    filters.clearFilters();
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
          onQueryChange={handleQueryChange}
          categories={filters.categories}
          activeCategory={filters.activeCategory}
          onCategoryChange={handleCategoryChange}
          subcategories={filters.subcategories}
          activeSubcategory={filters.activeSubcategory}
          onSubcategoryChange={handleSubcategoryChange}
          sort={filters.sort}
          onSortChange={handleSortChange}
          categoryCounts={filters.categoryCounts}
          subcategoryCounts={filters.subcategoryCounts}
          resultCount={filters.resultCount}
          totalCount={filters.totalCount}
          hasActiveFilters={filters.hasActiveFilters}
          onClear={handleClearFilters}
        />

        {filters.isLoading ? (
          <div aria-busy="true" className={catalogStyles.gridStage}>
            <div aria-hidden="true" className={catalogStyles.grid}>
              {Array.from({ length: skeletonCount }, (_, index) => (
                <CatalogSkeletonCard key={index} />
              ))}
            </div>

            {filters.products.length > 0 ? (
              <div
                aria-hidden="true"
                inert
                className={cn(
                  catalogStyles.grid,
                  catalogStyles.gridOverlay,
                  exitAnimationClass[filters.direction],
                )}
              >
                {filters.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenDetails={setSelectedProductId}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : filters.resultCount > 0 ? (
          <div className={catalogStyles.gridStage}>
            <div
              key={filters.page}
              className={cn(
                catalogStyles.grid,
                hasTransitioned && enterAnimationClass[filters.direction],
              )}
            >
              {filters.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenDetails={setSelectedProductId}
                />
              ))}
            </div>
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
                onClick={handleClearFilters}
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
              aria-label="Página anterior"
              className={cn(
                buttonClasses("outline", "sm"),
                catalogStyles.paginationButton,
              )}
            >
              <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.6} />
              <span className={catalogStyles.paginationLabel}>Anterior</span>
            </button>

            <p aria-live="polite" className={catalogStyles.pageStatus}>
              <span
                aria-hidden="true"
                className={cn(
                  catalogStyles.pageSpinner,
                  filters.isLoading && catalogStyles.pageSpinnerVisible,
                )}
              />
              Página{" "}
              <strong className={catalogStyles.pageNumber}>
                {filters.page}
              </strong>{" "}
              de {filters.totalPages}
              {filters.isLoading ? (
                <span className={catalogStyles.srOnly}>
                  {" "}
                  Cargando catálogo
                </span>
              ) : null}
            </p>

            <button
              type="button"
              onClick={() => handlePageChange(filters.page + 1)}
              disabled={
                filters.page >= filters.totalPages || filters.isLoading
              }
              aria-label="Página siguiente"
              className={cn(
                buttonClasses("outline", "sm"),
                catalogStyles.paginationButton,
              )}
            >
              <span className={catalogStyles.paginationLabel}>Siguiente</span>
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
