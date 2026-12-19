"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { LockKeyhole, Search, ShoppingBag, X } from "lucide-react";
import headerStyles from "@/components/features/SiteHeader.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/context/StoreContext";

export function SiteHeader() {
  const {
    cartCount,
    openCart,
    closeCart,
    searchQuery,
    setSearchQuery,
  } = useStore();

  const scrollToCatalog = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    document
      .getElementById("catalogo")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header className={headerStyles.header}>
      <div className={headerStyles.bar}>
        <div className={headerStyles.logoArea}>
          <Link
            href="/"
            aria-label="PARFUMS, ir al inicio"
            onClick={() => {
              setSearchQuery("");
              closeCart();
            }}
            className={headerStyles.logoLink}
          >
            <BrandLogo size="sm" />
          </Link>
        </div>

        <form
          role="search"
          onSubmit={scrollToCatalog}
          className={headerStyles.searchForm}
        >
          <label htmlFor="header-search" className={headerStyles.srOnly}>
            Buscar fragancias
          </label>
          <div className={headerStyles.searchWrap}>
            <button
              type="submit"
              aria-label="Ir al catálogo y buscar"
              className={headerStyles.searchIconButton}
            >
              <Search aria-hidden="true" size={16} strokeWidth={1.6} />
            </button>
            <input
              id="header-search"
              name="q"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar fragancia o casa..."
              className={headerStyles.searchInput}
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchQuery("")}
                className={headerStyles.clearButton}
              >
                <X aria-hidden="true" size={14} strokeWidth={1.6} />
              </button>
            ) : null}
          </div>
        </form>

        <div className={headerStyles.actions}>
          <Link
            href="/admin"
            title="Acceso privado"
            aria-label="Acceso al panel de administración"
            onClick={closeCart}
            className={headerStyles.adminLink}
          >
            <LockKeyhole
              aria-hidden="true"
              size={17}
              strokeWidth={1.5}
            />
          </Link>

          <span aria-hidden="true" className={headerStyles.divider} />

          <button
            type="button"
            onClick={openCart}
            aria-label={
              cartCount === 1
                ? "Abrir bolsa, 1 producto"
                : `Abrir bolsa, ${cartCount} productos`
            }
            className={headerStyles.cartButton}
          >
            <span className={headerStyles.cartIconWrap}>
              <ShoppingBag
                aria-hidden="true"
                size={20}
                strokeWidth={1.5}
              />
              {cartCount > 0 ? (
                <span className={headerStyles.cartBadge}>
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              ) : null}
            </span>
            <span className={headerStyles.cartLabel}>Bolsa</span>
          </button>
        </div>
      </div>

      <div className={headerStyles.mobileSearchBar}>
        <form role="search" onSubmit={scrollToCatalog}>
          <label
            htmlFor="header-search-mobile"
            className={headerStyles.srOnly}
          >
            Buscar fragancias
          </label>
          <div className={headerStyles.searchWrap}>
            <button
              type="submit"
              aria-label="Ir al catálogo y buscar"
              className={headerStyles.searchIconButton}
            >
              <Search aria-hidden="true" size={16} strokeWidth={1.6} />
            </button>
            <input
              id="header-search-mobile"
              name="q"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar fragancia o casa..."
              className={headerStyles.searchInput}
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchQuery("")}
                className={headerStyles.clearButton}
              >
                <X aria-hidden="true" size={14} strokeWidth={1.6} />
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </header>
  );
}