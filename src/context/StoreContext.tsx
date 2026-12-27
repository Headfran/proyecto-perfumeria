"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { getProductsByIds } from "@/actions/catalog";
import { getCartLines, normalizeCart } from "@/lib/cart";
import { loadCart, saveCart } from "@/lib/storage";
import {
  CATALOG_ALL_FILTER,
  CATALOG_ALL_SUBCATEGORY,
  type AddToCartResult,
  type Banner,
  type CartItem,
  type CartLine,
  type CatalogPage,
  type CatalogSort,
  type Category,
  type Product,
  type StoreSettings,
  type StorefrontData,
  type Subcategory,
} from "@/types";

interface StoreContextValue {
  /**
   * Productos conocidos en cliente: página visible, bolsa y fragancias
   * similares ya consultadas. No es el catálogo completo; la paginación vive
   * en el servidor.
   */
  products: Product[];
  /** Primera página del catálogo recibida durante el render del servidor. */
  initialCatalog: CatalogPage;
  /** Incorpora productos de una página, de la bolsa o de similares al registro. */
  registerProducts: (products: Product[]) => void;
  categories: Category[];
  subcategories: Subcategory[];
  banners: Banner[];
  settings: StoreSettings;

  /* Bolsa (estado local del navegador) */
  cart: CartItem[];
  cartLines: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addToCart: (productId: string, quantity?: number) => AddToCartResult;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  /* Búsqueda compartida (header + catálogo) */
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;

  /* Filtros del catálogo compartidos: los banners pueden preconfigurarlos */
  catalogCategoryState: string;
  catalogSubcategoryState: string;
  catalogSort: CatalogSort;
  setCatalogCategoryState: (categoryId: string) => void;
  setCatalogSubcategoryState: (subcategorySlug: string) => void;
  setCatalogSort: (sort: CatalogSort) => void;
  /** Catálogo filtrado desde un banner: fija categoría/subcategoría y limpia búsqueda. */
  applyCatalogPreset: (categoryId: string, subcategory: string | null) => void;
  /** Catálogo general: limpia categoría, subcategoría, búsqueda y orden. */
  resetCatalogFilters: () => void;

  /* Datos opcionales del pedido (se conservan durante la sesión) */
  orderName: string;
  orderNote: string;
  setOrderName: Dispatch<SetStateAction<string>>;
  setOrderNote: Dispatch<SetStateAction<string>>;
}

interface StoreProviderProps {
  /** Datos leídos de PostgreSQL en el Server Component de la tienda. */
  initialData: StorefrontData;
  children: ReactNode;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function sameCartItems(a: CartItem[], b: CartItem[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (item, index) =>
        item.productId === b[index].productId &&
        item.quantity === b[index].quantity,
    )
  );
}

export function StoreProvider({ initialData, children }: StoreProviderProps) {
  const { categories, subcategories, banners, settings, catalog } = initialData;
  const [products, setProducts] = useState<Product[]>(
    () => catalog.products,
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [catalogCategoryState, setCatalogCategoryState] = useState<string>(
    CATALOG_ALL_FILTER,
  );
  const [catalogSubcategoryState, setCatalogSubcategoryState] =
    useState<string>(CATALOG_ALL_SUBCATEGORY);
  const [catalogSort, setCatalogSort] = useState<CatalogSort>("destacados");
  const [orderName, setOrderName] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [cartLookupVersion, setCartLookupVersion] = useState(0);
  const resolvedCartIdsRef = useRef(new Set<string>());
  const failedCartIdsRef = useRef(new Set<string>());
  const inFlightCartIdsRef = useRef(new Set<string>());

  const registerProducts = useCallback((incoming: Product[]) => {
    if (incoming.length === 0) {
      return;
    }

    setProducts((previous) => {
      const byId = new Map(previous.map((product) => [product.id, product]));

      for (const product of incoming) {
        if (product?.id) {
          byId.set(product.id, product);
        }
      }

      return [...byId.values()];
    });
  }, []);

  // La bolsa vive en localStorage; el catálogo viene siempre del servidor.
  useEffect(() => {
    const hydrationTimer = window.setTimeout(() => {
      setCart(loadCart());
      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrationTimer);
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    saveCart(cart);
  }, [cart, isHydrated]);

  // La bolsa guarda ids, no fichas completas. Los productos que no estén ya
  // en el registro (página actual, similares, etc.) se piden al servidor.
  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const cartIds = Array.from(new Set(cart.map((item) => item.productId)));
    const cartIdSet = new Set(cartIds);
    const resolved = resolvedCartIdsRef.current;
    const failed = failedCartIdsRef.current;
    const inFlight = inFlightCartIdsRef.current;

    for (const id of [...resolved]) {
      if (!cartIdSet.has(id)) {
        resolved.delete(id);
      }
    }

    for (const id of [...failed]) {
      if (!cartIdSet.has(id)) {
        failed.delete(id);
      }
    }

    const knownIds = new Set(products.map((product) => product.id));
    const missing = cartIds.filter(
      (id) =>
        !knownIds.has(id) &&
        !resolved.has(id) &&
        !failed.has(id) &&
        !inFlight.has(id),
    );

    if (missing.length === 0) {
      // No se poda la bolsa mientras haya consultas en curso o fallidas: así
      // un producto de otra página nunca se elimina por no estar aún en el
      // registro local.
      if (
        cartIds.some((id) => failed.has(id) || inFlight.has(id))
      ) {
        return;
      }

      setCart((previous) => {
        const normalized = normalizeCart(previous, products);
        return sameCartItems(previous, normalized) ? previous : normalized;
      });
      return;
    }

    for (const id of missing) {
      inFlight.add(id);
    }

    getProductsByIds(missing)
      .then((fetched) => {
        fetched.forEach((product) => resolved.add(product.id));
        missing.forEach((id) => resolved.add(id));
        registerProducts(fetched);
        setCartLookupVersion((version) => version + 1);
      })
      .catch((error) => {
        missing.forEach((id) => failed.add(id));
        console.error("No se pudieron cargar los productos de la bolsa:", error);
      })
      .finally(() => {
        for (const id of missing) {
          inFlight.delete(id);
        }
      });
  }, [
    cart,
    cartLookupVersion,
    isHydrated,
    products,
    registerProducts,
  ]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const applyCatalogPreset = useCallback(
    (categoryId: string, subcategory: string | null) => {
      setCatalogCategoryState(categoryId || CATALOG_ALL_FILTER);
      setCatalogSubcategoryState(subcategory ?? CATALOG_ALL_SUBCATEGORY);
      setSearchQuery("");
    },
    [],
  );

  const resetCatalogFilters = useCallback(() => {
    setCatalogCategoryState(CATALOG_ALL_FILTER);
    setCatalogSubcategoryState(CATALOG_ALL_SUBCATEGORY);
    setCatalogSort("destacados");
    setSearchQuery("");
  }, []);

  const cartLines = useMemo(
    () => getCartLines(cart, products),
    [cart, products],
  );

  const cartCount = useMemo(
    () => cartLines.reduce((total, line) => total + line.quantity, 0),
    [cartLines],
  );

  const cartSubtotal = useMemo(
    () => cartLines.reduce((total, line) => total + line.lineTotal, 0),
    [cartLines],
  );

  const addToCart = (productId: string, quantity = 1): AddToCartResult => {
    const product = products.find((item) => item.id === productId);

    if (!product) {
      return {
        ok: false,
        reason: "not-found",
        message: "Esta fragancia ya no está disponible.",
      };
    }

    if (!product.isAvailable) {
      return {
        ok: false,
        reason: "out-of-stock",
        message: "Esta fragancia está agotada por el momento.",
      };
    }

    // La disponibilidad es booleana: no hay unidades máximas que respetar.
    const requested = Number.isFinite(quantity)
      ? Math.max(1, Math.floor(quantity))
      : 1;

    setCart((previous) =>
      previous.some((item) => item.productId === productId)
        ? previous.map((item) =>
            item.productId === productId
              ? { ...item, quantity: item.quantity + requested }
              : item,
          )
        : [...previous, { productId, quantity: requested }],
    );

    return { ok: true, added: requested };
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    setCart((previous) => {
      const product = products.find((item) => item.id === productId);

      if (!product || !product.isAvailable) {
        return previous.filter((item) => item.productId !== productId);
      }

      const nextQuantity = Number.isFinite(quantity)
        ? Math.max(0, Math.floor(quantity))
        : 0;

      if (nextQuantity <= 0) {
        return previous.filter((item) => item.productId !== productId);
      }

      const exists = previous.some((item) => item.productId === productId);

      return exists
        ? previous.map((item) =>
            item.productId === productId
              ? { ...item, quantity: nextQuantity }
              : item,
          )
        : [...previous, { productId, quantity: nextQuantity }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((previous) =>
      previous.filter((item) => item.productId !== productId),
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const value: StoreContextValue = {
    products,
    initialCatalog: catalog,
    registerProducts,
    categories,
    subcategories,
    banners,
    settings,
    cart,
    cartLines,
    cartCount,
    cartSubtotal,
    isCartOpen,
    openCart,
    closeCart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    searchQuery,
    setSearchQuery,
    catalogCategoryState,
    catalogSubcategoryState,
    catalogSort,
    setCatalogCategoryState,
    setCatalogSubcategoryState,
    setCatalogSort,
    applyCatalogPreset,
    resetCatalogFilters,
    orderName,
    orderNote,
    setOrderName,
    setOrderNote,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);

  if (!context) {
    throw new Error("useStore debe usarse dentro de <StoreProvider>.");
  }

  return context;
}
