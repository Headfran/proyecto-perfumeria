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
import { ADMIN_CREDENTIALS } from "@/data/mock";
import { getCartLines, normalizeCart } from "@/lib/cart";
import { createId } from "@/lib/utils";
import {
  createDefaultStoreState,
  loadPersistedStore,
  savePersistedStore,
  type PersistedStoreState,
} from "@/lib/storage";
import type {
  AddToCartResult,
  Banner,
  BannerDraft,
  CartItem,
  CartLine,
  Product,
  ProductDraft,
  StoreSettings,
} from "@/types";

interface StoreContextValue {
  /* Catálogo */
  products: Product[];
  banners: Banner[];
  settings: StoreSettings;

  /* Carrito */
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

  /* Datos opcionales del pedido (se conservan durante la sesión) */
  orderName: string;
  orderNote: string;
  setOrderName: Dispatch<SetStateAction<string>>;
  setOrderNote: Dispatch<SetStateAction<string>>;

  /* Administración (mock local) */
  isAdmin: boolean;
  isHydrated: boolean;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  saveSettings: (settings: StoreSettings) => void;
  saveProduct: (product: ProductDraft) => Product;
  deleteProduct: (productId: string) => void;
  saveBanner: (banner: BannerDraft) => Banner;
  deleteBanner: (bannerId: string) => void;
  moveBanner: (bannerId: string, direction: -1 | 1) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<PersistedStoreState>(
    createDefaultStoreState,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [orderName, setOrderName] = useState("");
  const [orderNote, setOrderNote] = useState("");

  // Carga inicial desde localStorage (solo existe en el cliente).
  // El setState se agenda fuera del cuerpo síncrono del efecto para evitar
  // renders en cascada y dejar que React termine de hidratar primero.
  useEffect(() => {
    const persisted = loadPersistedStore();
    const hydrationTimer = window.setTimeout(() => {
      if (persisted) {
        setStore(persisted);
      }

      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrationTimer);
  }, []);

  // Persistencia automática de productos, banners, tasa, carrito y sesión.
  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    savePersistedStore(store);
  }, [store, isHydrated]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const cartLines = useMemo(
    () => getCartLines(store.cart, store.products),
    [store.cart, store.products],
  );

  const cartCount = useMemo(
    () => cartLines.reduce((total, line) => total + line.quantity, 0),
    [cartLines],
  );

  const cartSubtotal = useMemo(
    () => cartLines.reduce((total, line) => total + line.lineTotal, 0),
    [cartLines],
  );

  const addToCart = (
    productId: string,
    quantity = 1,
  ): AddToCartResult => {
    const product = store.products.find((item) => item.id === productId);

    if (!product) {
      return {
        ok: false,
        reason: "not-found",
        message: "Esta fragancia ya no está disponible.",
      };
    }

    if (product.stock <= 0) {
      return {
        ok: false,
        reason: "out-of-stock",
        message: "Esta fragancia está agotada por el momento.",
      };
    }

    const previousQuantity =
      store.cart.find((item) => item.productId === productId)?.quantity ?? 0;
    const available = product.stock - previousQuantity;

    if (available <= 0) {
      return {
        ok: false,
        reason: "stock-limit",
        message: `Ya tienes el máximo disponible en tu bolsa (${product.stock} ${
          product.stock === 1 ? "unidad" : "unidades"
        }).`,
      };
    }

    const requested = Math.max(1, Math.floor(quantity));
    const added = Math.min(requested, available);

    setStore((previous) => ({
      ...previous,
      cart: previous.cart.some((item) => item.productId === productId)
        ? previous.cart.map((item) =>
            item.productId === productId
              ? {
                  ...item,
                  quantity: Math.min(item.quantity + added, product.stock),
                }
              : item,
          )
        : [...previous.cart, { productId, quantity: added }],
    }));

    return added < requested
      ? {
          ok: true,
          added,
          message: `Solo quedan ${available} ${
            available === 1 ? "unidad" : "unidades"
          }; añadimos ${added}.`,
        }
      : { ok: true, added };
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    setStore((previous) => {
      const product = previous.products.find((item) => item.id === productId);

      if (!product) {
        return {
          ...previous,
          cart: previous.cart.filter((item) => item.productId !== productId),
        };
      }

      const nextQuantity = Math.min(
        Math.max(0, Math.floor(quantity)),
        product.stock,
      );

      if (nextQuantity <= 0) {
        return {
          ...previous,
          cart: previous.cart.filter((item) => item.productId !== productId),
        };
      }

      const exists = previous.cart.some((item) => item.productId === productId);

      return {
        ...previous,
        cart: exists
          ? previous.cart.map((item) =>
              item.productId === productId
                ? { ...item, quantity: nextQuantity }
                : item,
            )
          : [...previous.cart, { productId, quantity: nextQuantity }],
      };
    });
  };

  const removeFromCart = (productId: string) => {
    setStore((previous) => ({
      ...previous,
      cart: previous.cart.filter((item) => item.productId !== productId),
    }));
  };

  const clearCart = () => {
    setStore((previous) => ({ ...previous, cart: [] }));
  };

  const saveSettings = (settings: StoreSettings) => {
    setStore((previous) => ({ ...previous, settings }));
  };

  const saveProduct = (draft: ProductDraft): Product => {
    const id = draft.id ?? createId("p");
    const product: Product = {
      ...draft,
      id,
      name: draft.name.trim(),
      brand: draft.brand.trim(),
      family: draft.family.trim(),
      description: draft.description.trim(),
      notes: {
        top: draft.notes.top.map((note) => note.trim()).filter(Boolean),
        heart: draft.notes.heart.map((note) => note.trim()).filter(Boolean),
        base: draft.notes.base.map((note) => note.trim()).filter(Boolean),
      },
    };

    setStore((previous) => {
      const exists = previous.products.some((item) => item.id === id);
      const products = exists
        ? previous.products.map((item) => (item.id === id ? product : item))
        : [...previous.products, product];

      return {
        ...previous,
        products,
        // Si se editó el stock, el carrito se ajusta a las unidades reales.
        cart: normalizeCart(previous.cart, products),
      };
    });

    // TODO: Conectar con Server Action / R2 para persistir el producto.
    return product;
  };

  const deleteProduct = (productId: string) => {
    setStore((previous) => ({
      ...previous,
      products: previous.products.filter((item) => item.id !== productId),
      cart: previous.cart.filter((item) => item.productId !== productId),
    }));

    // TODO: Conectar con Server Action / R2 para eliminar el producto.
  };

  const saveBanner = (draft: BannerDraft): Banner => {
    const banner: Banner = {
      ...draft,
      id: draft.id ?? createId("b"),
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      buttonText: draft.buttonText.trim(),
      link: draft.link.trim(),
    };

    setStore((previous) => {
      const exists = previous.banners.some((item) => item.id === banner.id);

      return {
        ...previous,
        banners: exists
          ? previous.banners.map((item) =>
              item.id === banner.id ? banner : item,
            )
          : [...previous.banners, banner],
      };
    });

    // TODO: Conectar con Server Action / R2 para persistir el banner.
    return banner;
  };

  const deleteBanner = (bannerId: string) => {
    setStore((previous) => ({
      ...previous,
      banners: previous.banners.filter((item) => item.id !== bannerId),
    }));

    // TODO: Conectar con Server Action / R2 para eliminar el banner.
  };

  const moveBanner = (bannerId: string, direction: -1 | 1) => {
    setStore((previous) => {
      const currentIndex = previous.banners.findIndex(
        (item) => item.id === bannerId,
      );
      const nextIndex = currentIndex + direction;

      if (
        currentIndex < 0 ||
        nextIndex < 0 ||
        nextIndex >= previous.banners.length
      ) {
        return previous;
      }

      const banners = [...previous.banners];
      const [moved] = banners.splice(currentIndex, 1);
      banners.splice(nextIndex, 0, moved);

      return { ...previous, banners };
    });
  };

  /**
   * Autenticación de demostración, solo en el cliente.
   * TODO: Sustituir por una sesión real (cookie httpOnly + Server Action).
   */
  const login = (email: string, password: string): boolean => {
    const isValid =
      email.trim().toLowerCase() === ADMIN_CREDENTIALS.email.toLowerCase() &&
      password === ADMIN_CREDENTIALS.password;

    if (isValid) {
      setStore((previous) => ({ ...previous, isAdmin: true }));
    }

    return isValid;
  };

  const logout = () => {
    setStore((previous) => ({ ...previous, isAdmin: false }));
    setIsCartOpen(false);
  };

  const value: StoreContextValue = {
    products: store.products,
    banners: store.banners,
    settings: store.settings,
    cart: store.cart,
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
    orderName,
    orderNote,
    setOrderName,
    setOrderNote,
    isAdmin: store.isAdmin,
    isHydrated,
    login,
    logout,
    saveSettings,
    saveProduct,
    deleteProduct,
    saveBanner,
    deleteBanner,
    moveBanner,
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
