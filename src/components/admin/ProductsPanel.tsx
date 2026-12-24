"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { deleteProductAction } from "@/actions/products";
import { ProductFormDrawer } from "@/components/admin/ProductFormDrawer";
import productStyles from "@/components/admin/ProductsPanel.module.scss";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import { formatBaseAmount, formatBsAmount, toBs } from "@/lib/currency";
import { normalizeSearchText } from "@/lib/utils";
import type {
  Category,
  Product,
  StoreSettings,
  Subcategory,
} from "@/types";

type ProductEditor =
  | { mode: "create" }
  | { mode: "edit"; product: Product };

function getAvailabilityBadge(isAvailable: boolean): {
  label: string;
  className: string;
} {
  return isAvailable
    ? {
        label: "Disponible",
        className: productStyles.availabilityIn,
      }
    : {
        label: "Agotado",
        className: productStyles.availabilityOut,
      };
}

function getCategoryLabel(product: Product): string {
  return product.subcategory
    ? `${product.category} · ${product.subcategory}`
    : product.category;
}

interface ProductsPanelProps {
  products: Product[];
  categories: Category[];
  subcategories: Subcategory[];
  settings: StoreSettings;
}

export function ProductsPanel({
  products,
  categories,
  subcategories,
  settings,
}: ProductsPanelProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [editor, setEditor] = useState<ProductEditor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  const filteredProducts = useMemo(() => {
    const tokens = normalizeSearchText(searchQuery)
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) {
      return products;
    }

    return products.filter((product) => {
      const haystack = normalizeSearchText(
        [
          product.name,
          product.brand,
          product.category,
          product.subcategory ?? "",
          product.family,
          product.description,
          ...product.notes.top,
          ...product.notes.heart,
          ...product.notes.base,
        ].join(" "),
      );

      return tokens.every((token) => haystack.includes(token));
    });
  }, [products, searchQuery]);

  const hasSearch = searchQuery.trim().length > 0;

  const handleDelete = () => {
    if (!pendingDelete || isPending) {
      return;
    }

    const target = pendingDelete;

    startTransition(async () => {
      try {
        const result = await deleteProductAction(target.id);

        if (!result.ok) {
          notify(result.message, {
            tone: "error",
            title: "No se pudo eliminar el producto",
          });
          return;
        }

        notify(result.message, { tone: "success", title: "Producto eliminado" });
        setPendingDelete(null);
        router.refresh();
      } catch (error) {
        console.error("Error al eliminar el producto:", error);
        notify("No se pudo conectar con el servidor. Inténtalo de nuevo.", {
          tone: "error",
          title: "No se pudo eliminar el producto",
        });
      }
    });
  };

  return (
    <div>
      <header className={productStyles.header}>
        <div>
          <p className={productStyles.eyebrowLabel}>Catálogo</p>
          <h1 className={productStyles.title}>Productos</h1>
          <p className={productStyles.description}>
            Crea, edita o retira fragancias del catálogo. Los cambios se
            reflejan de inmediato en la tienda.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditor({ mode: "create" })}
          className={buttonClasses("gold", "md", productStyles.newButton)}
        >
          <Plus aria-hidden="true" size={16} strokeWidth={1.8} />
          Nuevo producto
        </button>
      </header>

      {products.length === 0 ? (
        <div className={productStyles.empty}>
          <div className={productStyles.emptyIconWrap}>
            <Package
              aria-hidden="true"
              size={24}
              strokeWidth={1.4}
            />
          </div>
          <h2 className={productStyles.emptyTitle}>
            Tu catálogo está vacío
          </h2>
          <p className={productStyles.emptyText}>
            Añade tu primera fragancia y comienza a construir la colección.
          </p>
          <button
            type="button"
            onClick={() => setEditor({ mode: "create" })}
            className={buttonClasses("outline", "sm", productStyles.emptyAction)}
          >
            Crear primer producto
          </button>
        </div>
      ) : (
        <>
          <div className={productStyles.toolbar}>
            <div className={productStyles.searchBox}>
              <label htmlFor="products-search" className={productStyles.srOnly}>
                Buscar productos
              </label>
              <Search
                aria-hidden="true"
                size={16}
                strokeWidth={1.6}
                className={productStyles.searchIcon}
              />
              <input
                id="products-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar por nombre, marca o nota..."
                className={productStyles.searchInput}
              />
              {hasSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className={productStyles.clearSearch}
                >
                  <X aria-hidden="true" size={14} strokeWidth={1.6} />
                </button>
              ) : null}
            </div>

            <p className={productStyles.count}>
              Mostrando {filteredProducts.length} de {products.length}{" "}
              {products.length === 1 ? "producto" : "productos"}
            </p>
          </div>

          {filteredProducts.length === 0 ? (
            <div className={productStyles.noResults}>
              <Search
                aria-hidden="true"
                size={24}
                strokeWidth={1.4}
              />
              <h2 className={productStyles.emptyTitle}>Sin resultados</h2>
              <p className={productStyles.emptyText}>
                No encontramos productos que coincidan con tu búsqueda.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className={buttonClasses("outline", "sm", productStyles.emptyAction)}
              >
                Limpiar búsqueda
              </button>
            </div>
          ) : (
            <div className={productStyles.tableWrap}>
              <div className={productStyles.desktopTable}>
                <table className={productStyles.table}>
                  <thead className={productStyles.thead}>
                    <tr>
                      <th scope="col" className={productStyles.th}>
                        Producto
                      </th>
                      <th scope="col" className={productStyles.th}>
                        Categoría
                      </th>
                      <th scope="col" className={productStyles.th}>
                        Precio
                      </th>
                      <th scope="col" className={productStyles.th}>
                        Disponibilidad
                      </th>
                      <th
                        scope="col"
                        className={`${productStyles.th} ${productStyles.thActions}`}
                      >
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className={productStyles.tbody}>
                    {filteredProducts.map((product) => {
                      const availabilityBadge = getAvailabilityBadge(
                        product.isAvailable,
                      );

                      return (
                        <tr key={product.id}>
                          <td className={productStyles.td}>
                            <div className={productStyles.productCell}>
                              <div className={productStyles.thumb}>
                                <MediaImage
                                  src={product.image}
                                  alt={`${product.brand} ${product.name}`}
                                  sizes="48px"
                                  fallbackLabel="Aurum"
                                />
                              </div>
                              <div className={productStyles.productInfo}>
                                <p className={productStyles.productBrand}>
                                  {product.brand}
                                </p>
                                <p className={productStyles.productName}>
                                  {product.name}
                                </p>
                                <p className={productStyles.productMeta}>
                                  {product.sizeMl} ml
                                  <span
                                    aria-hidden="true"
                                    className={productStyles.metaDot}
                                  />
                                  {product.family}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className={productStyles.td}>
                            <span className={productStyles.categoryBadge}>
                              {getCategoryLabel(product)}
                            </span>
                          </td>
                          <td className={productStyles.td}>
                            <p className={productStyles.price}>
                              {formatBaseAmount(
                                product.price,
                                settings.currency,
                              )}
                            </p>
                            <p className={productStyles.priceBs}>
                              {formatBsAmount(
                                toBs(
                                  product.price,
                                  settings.exchangeRate,
                                ),
                              )}
                            </p>
                          </td>
                          <td className={productStyles.td}>
                            <span
                              className={`${productStyles.availabilityBadge} ${availabilityBadge.className}`}
                            >
                              {availabilityBadge.label}
                            </span>
                          </td>
                          <td className={productStyles.td}>
                            <div className={productStyles.actionsCell}>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditor({ mode: "edit", product })
                                }
                                aria-label={`Editar ${product.brand} ${product.name}`}
                                title="Editar"
                                className={buttonClasses("ghost", "iconSm")}
                              >
                                <Pencil
                                  aria-hidden="true"
                                  size={16}
                                  strokeWidth={1.5}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(product)}
                                aria-label={`Eliminar ${product.brand} ${product.name}`}
                                title="Eliminar"
                                className={buttonClasses(
                                  "ghostDanger",
                                  "iconSm",
                                )}
                              >
                                <Trash2
                                  aria-hidden="true"
                                  size={16}
                                  strokeWidth={1.5}
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className={productStyles.mobileList}>
                {filteredProducts.map((product) => {
                  const availabilityBadge = getAvailabilityBadge(
                    product.isAvailable,
                  );

                  return (
                    <li key={product.id}>
                      <div className={productStyles.mobileTop}>
                        <div className={productStyles.mobileThumb}>
                          <MediaImage
                            src={product.image}
                            alt={`${product.brand} ${product.name}`}
                            sizes="80px"
                            fallbackLabel="Aurum"
                          />
                        </div>
                        <div className={productStyles.mobileContent}>
                          <p className={productStyles.productBrand}>
                            {product.brand}
                          </p>
                          <p className={productStyles.productName}>
                            {product.name}
                          </p>
                          <p className={productStyles.productMeta}>
                            {product.sizeMl} ml
                            <span
                              aria-hidden="true"
                              className={productStyles.metaDot}
                            />
                            {product.family}
                          </p>
                          <div className={productStyles.mobileBadges}>
                            <span className={productStyles.categoryBadge}>
                              {getCategoryLabel(product)}
                            </span>
                            <span
                              className={`${productStyles.availabilityBadge} ${availabilityBadge.className}`}
                            >
                              {availabilityBadge.label}
                            </span>
                          </div>
                          <p className={productStyles.mobilePrice}>
                            {formatBaseAmount(
                              product.price,
                              settings.currency,
                            )}
                            <span>
                              {formatBsAmount(
                                toBs(
                                  product.price,
                                  settings.exchangeRate,
                                ),
                              )}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className={productStyles.mobileActions}>
                        <button
                          type="button"
                          onClick={() =>
                            setEditor({ mode: "edit", product })
                          }
                          className={buttonClasses("quiet", "sm")}
                        >
                          <Pencil
                            aria-hidden="true"
                            size={14}
                            strokeWidth={1.6}
                          />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(product)}
                          className={buttonClasses("ghostDanger", "sm")}
                        >
                          <Trash2
                            aria-hidden="true"
                            size={14}
                            strokeWidth={1.6}
                          />
                          Eliminar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}

      {editor ? (
        <ProductFormDrawer
          key={editor.mode === "edit" ? editor.product.id : "new"}
          product={editor.mode === "edit" ? editor.product : undefined}
          categories={categories}
          subcategories={subcategories}
          settings={settings}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Eliminar producto"
          description={`“${pendingDelete.brand}, ${pendingDelete.name}” se eliminará del catálogo y de cualquier bolsa activa. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar producto"
          onCancel={() => setPendingDelete(null)}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
