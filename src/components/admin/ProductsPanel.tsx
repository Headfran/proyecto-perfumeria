"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteProductAction,
  getAdminProductsPage,
} from "@/actions/products";
import { ProductFormDrawer } from "@/components/admin/ProductFormDrawer";
import productStyles from "@/components/admin/ProductsPanel.module.scss";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import {
  describeActionResultFailure,
  describeClientError,
  type ClientErrorAction,
} from "@/lib/client-errors";
import { formatBaseAmount, formatBsAmount, toBs } from "@/lib/currency";
import { cn } from "@/lib/utils";
import type {
  AdminProductsPage,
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
  initialPage: AdminProductsPage;
  categories: Category[];
  subcategories: Subcategory[];
  settings: StoreSettings;
}

function adminRequestKey(page: number, search: string): string {
  return JSON.stringify([page, search]);
}

const SEARCH_DEBOUNCE_MS = 250;

export function ProductsPanel({
  initialPage,
  categories,
  subcategories,
  settings,
}: ProductsPanelProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(initialPage.page);
  const [pageData, setPageData] = useState<AdminProductsPage>(initialPage);
  const [reloadTick, setReloadTick] = useState(0);
  const [isLoading, startLoadingTransition] = useTransition();
  const [editor, setEditor] = useState<ProductEditor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<{
    message: string;
    action?: ClientErrorAction;
  } | null>(null);
  const loadedKeyRef = useRef(
    adminRequestKey(initialPage.page, ""),
  );

  useEffect(() => {
    if (searchQuery === searchInput) {
      return;
    }

    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [searchInput, searchQuery]);

  useEffect(() => {
    const requestKey = adminRequestKey(page, searchQuery);

    if (requestKey === loadedKeyRef.current && reloadTick === 0) {
      return;
    }

    let cancelled = false;
    const retryLoad = () => setReloadTick((tick) => tick + 1);

    startLoadingTransition(async () => {
      try {
        const result = await getAdminProductsPage({
          page,
          search: searchQuery,
        });

        if (cancelled) {
          return;
        }

        if (!result.ok) {
          const notice = describeActionResultFailure(
            result,
            "No se pudieron cargar los productos",
            retryLoad,
          );

          notify(notice.message, {
            tone: "error",
            title: notice.title,
            action: notice.action,
          });
          return;
        }

        setPageData(result.data);
        loadedKeyRef.current = adminRequestKey(
          result.data.page,
          searchQuery,
        );

        if (result.data.page !== page) {
          setPage(result.data.page);
        }

        setReloadTick(0);
      } catch (error) {
        if (cancelled) {
          return;
        }

        console.error("Error al cargar los productos:", error);
        const feedback = describeClientError(error, retryLoad);
        notify(feedback.message, {
          tone: "error",
          title: feedback.title,
          action: feedback.action,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    notify,
    page,
    reloadTick,
    searchQuery,
    startLoadingTransition,
  ]);

  const hasSearch = searchInput.trim().length > 0;
  const totalCatalog = pageData.totalCatalog;

  const handlePageChange = (nextPage: number) => {
    if (isLoading) {
      return;
    }

    setPage(Math.min(Math.max(1, nextPage), pageData.totalPages));
  };

  const handleEditorClose = () => {
    setEditor(null);
    setReloadTick((tick) => tick + 1);
  };

  const requestDelete = (product: Product) => {
    setDeleteError(null);
    setPendingDelete(product);
  };

  const handleDelete = () => {
    if (!pendingDelete || isPending) {
      return;
    }

    const target = pendingDelete;
    const retry = () => handleDelete();

    setDeleteError(null);

    startTransition(async () => {
      try {
        const result = await deleteProductAction(target.id);

        if (!result.ok) {
          const notice = describeActionResultFailure(
            result,
            "No se pudo eliminar el producto",
            retry,
          );

          setDeleteError({ message: notice.message, action: notice.action });
          notify(notice.message, {
            tone: "error",
            title: notice.title,
            action: notice.action,
          });
          return;
        }

        notify(result.message, { tone: "success", title: "Producto eliminado" });
        setDeleteError(null);
        setPendingDelete(null);
        setReloadTick((tick) => tick + 1);
        router.refresh();
      } catch (error) {
        console.error("Error al eliminar el producto:", error);
        const feedback = describeClientError(error, retry);
        setDeleteError({
          message: feedback.message,
          action: feedback.action,
        });
        notify(feedback.message, {
          tone: "error",
          title: feedback.title,
          action: feedback.action,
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

      {totalCatalog === 0 ? (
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
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Buscar por nombre, marca o nota..."
                className={productStyles.searchInput}
              />
              {hasSearch ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Limpiar búsqueda"
                  className={productStyles.clearSearch}
                >
                  <X aria-hidden="true" size={14} strokeWidth={1.6} />
                </button>
              ) : null}
            </div>

            <span
              aria-live="polite"
              className={productStyles.count}
            >
              {pageData.total}{" "}
              {pageData.total === 1 ? "producto" : "productos"}
            </span>
          </div>

          {pageData.total === 0 ? (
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
                onClick={() => setSearchInput("")}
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
                    {pageData.products.map((product) => {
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
                                onClick={() => requestDelete(product)}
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
                {pageData.products.map((product) => {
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
                          onClick={() => requestDelete(product)}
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

          {pageData.totalPages > 1 ? (
            <nav
              aria-label="Paginación de productos"
              aria-busy={isLoading}
              className={productStyles.pagination}
            >
              <button
                type="button"
                onClick={() => handlePageChange(pageData.page - 1)}
                disabled={pageData.page <= 1 || isLoading}
                aria-label="Página anterior"
                className={cn(
                  buttonClasses("outline", "sm"),
                  productStyles.paginationButton,
                )}
              >
                <ChevronLeft aria-hidden="true" size={14} strokeWidth={1.6} />
                <span className={productStyles.paginationLabel}>Anterior</span>
              </button>

              <p aria-live="polite" className={productStyles.pageStatus}>
                Página{" "}
                <strong className={productStyles.pageNumber}>
                  {pageData.page}
                </strong>{" "}
                de {pageData.totalPages}
              </p>

              <button
                type="button"
                onClick={() => handlePageChange(pageData.page + 1)}
                disabled={
                  pageData.page >= pageData.totalPages || isLoading
                }
                aria-label="Página siguiente"
                className={cn(
                  buttonClasses("outline", "sm"),
                  productStyles.paginationButton,
                )}
              >
                <span className={productStyles.paginationLabel}>Siguiente</span>
                <ChevronRight aria-hidden="true" size={14} strokeWidth={1.6} />
              </button>
            </nav>
          ) : null}
        </>
      )}

      {editor ? (
        <ProductFormDrawer
          key={editor.mode === "edit" ? editor.product.id : "new"}
          product={editor.mode === "edit" ? editor.product : undefined}
          categories={categories}
          subcategories={subcategories}
          settings={settings}
          onClose={handleEditorClose}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Eliminar producto"
          description={`“${pendingDelete.brand}, ${pendingDelete.name}” se eliminará del catálogo y de cualquier bolsa activa. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar producto"
          confirmingLabel="Eliminando..."
          isConfirming={isPending}
          errorMessage={deleteError?.message}
          errorAction={deleteError?.action}
          onCancel={() => {
            setPendingDelete(null);
            setDeleteError(null);
          }}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
