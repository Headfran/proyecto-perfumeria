"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { getCartLines, normalizeCart } from "@/lib/cart";
import { loadCart, saveCart } from "@/lib/storage";
import {
  CATALOG_ALL_FILTER,
  CATALOG_ALL_SUBCATEGORY,
  type AddToCartResult,
  type Banner,
  type CartItem,
  type CartLine,
  type CatalogSort,
  type Category,
  type Product,
  type StoreSettings,
  type StorefrontData,
  type Subcategory,
} from "@/types";

interface StoreContextValue {
  /* Catálogo (datos del servidor) */
  products: Product[];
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
  const { products, categories, subcategories, banners, settings } = initialData;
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

  // Si un producto se marca como agotado o se elimina desde el panel, sus
  // líneas dejan de estar disponibles y se descartan de la bolsa.
  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const pruneTimer = window.setTimeout(() => {
      setCart((previous) => {
        const normalized = normalizeCart(previous, products);
        return sameCartItems(previous, normalized) ? previous : normalized;
      });
    }, 0);

    return () => window.clearTimeout(pruneTimer);
  }, [products, isHydrated]);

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
