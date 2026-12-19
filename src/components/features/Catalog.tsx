"use client";

import { useState } from "react";
import { RotateCcw, SearchX } from "lucide-react";
import { CatalogFilters } from "@/components/CatalogFilters/CatalogFilters";
import { useCatalogFilters } from "@/components/CatalogFilters/useCatalogFilters";
import { ProductCard } from "@/components/features/ProductCard";
import { ProductModal } from "@/components/features/ProductModal";
import catalogStyles from "@/components/features/Catalog.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { cn } from "@/lib/utils";

export function Catalog() {
  const filters = useCatalogFilters();
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );

  const selectedProduct =
    filters.allProducts.find(
      (product) => product.id === selectedProductId,
    ) ?? null;

  return (
    <section id="catalogo" className={catalogStyles.section}>
      <div className={catalogStyles.container}>
        <div className={catalogStyles.header}>
          <div>
            <div className={catalogStyles.eyebrowRow}>
              <span aria-hidden="true" className={catalogStyles.eyebrowLine} />
              <span className={catalogStyles.eyebrowText}>
                La colección
              </span>
            </div>
            <h2 className={catalogStyles.title}>
              Fragancias que{" "}
              <em className={catalogStyles.titleEm}>permanecen</em>
            </h2>
          </div>
          <p className={catalogStyles.description}>
            Una selección editorial de alta perfumería. Explora por familia,
            encuentra tu signo olfativo y llévalo contigo en un pedido.
          </p>
        </div>

        <CatalogFilters
          query={filters.query}
          onQueryChange={filters.setQuery}
          activeCategory={filters.activeCategory}
          onCategoryChange={filters.setActiveCategory}
          sort={filters.sort}
          onSortChange={filters.setSort}
          categoryCounts={filters.categoryCounts}
          resultCount={filters.resultCount}
          totalCount={filters.totalCount}
          hasActiveFilters={filters.hasActiveFilters}
          onClear={filters.clearFilters}
        />

        {filters.resultCount > 0 ? (
          <div className={catalogStyles.grid}>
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
                : "Prueba con otra palabra o explora todas las categorías. La fragancia indicada te espera."}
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
      </div>

      {selectedProduct ? (
        <ProductModal
          key={selectedProduct.id}
          product={selectedProduct}
          onClose={() => setSelectedProductId(null)}
        />
      ) : null}
    </section>
  );
}
