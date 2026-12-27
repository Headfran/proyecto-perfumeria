"use client";

import type { MouseEvent as ReactMouseEvent } from "react";
import Link from "next/link";
import { ChevronRight, ShoppingBag } from "lucide-react";
import cardStyles from "@/components/features/ProductCard.module.scss";
import { MediaImage } from "@/components/ui/MediaImage";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { formatBaseAmount, formatBsAmount, toBs } from "@/lib/currency";
import { productPath } from "@/lib/product-url";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  onOpenDetails: (productId: string) => void;
}

export function ProductCard({ product, onOpenDetails }: ProductCardProps) {
  const { addToCart, cartLines, openCart, settings } = useStore();
  const { notify } = useToast();

  const cartQuantity =
    cartLines.find((line) => line.productId === product.id)?.quantity ?? 0;
  const isOutOfStock = !product.isAvailable;
  const categoryLabel = product.subcategory
    ? `${product.category} · ${product.subcategory}`
    : product.category;
  const basePrice = formatBaseAmount(product.price, settings.currency);
  const bsPrice = formatBsAmount(
    toBs(product.price, settings.exchangeRate),
  );

  const handleAdd = () => {
    const result = addToCart(product.id, 1);

    if (!result.ok) {
      notify(result.message, { tone: "error" });
      return;
    }

    openCart();
  };

  const handleCardClick = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target;

    if (target instanceof Element && target.closest("button, a")) {
      return;
    }

    onOpenDetails(product.id);
  };

  return (
    <article onClick={handleCardClick} className={cardStyles.card}>
      <div className={cardStyles.media}>
        <div className={cardStyles.imageZoom}>
          <MediaImage
            src={product.image}
            alt={`${product.brand} ${product.name}, ${product.sizeMl} ml`}
            sizes="(min-width: 1280px) 22vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
            fallbackLabel="Fragancia"
          />
        </div>

        <div aria-hidden="true" className={cardStyles.imageShade} />

        <button
          type="button"
          onClick={() => onOpenDetails(product.id)}
          aria-label={`Ver detalles de ${product.brand} ${product.name}`}
          className={cardStyles.imageButton}
        />

        <div className={cardStyles.badges}>
          <span className={cardStyles.badge}>{categoryLabel}</span>
          {isOutOfStock ? (
            <span className={cn(cardStyles.badge, cardStyles.badgeOut)}>
              Agotado
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={isOutOfStock}
          aria-label={
            isOutOfStock
              ? `${product.name} está agotado`
              : `Añadir ${product.name} a la bolsa`
          }
          className={cardStyles.addButton}
        >
          <ShoppingBag aria-hidden="true" size={18} strokeWidth={1.6} />
        </button>
      </div>

      <div className={cardStyles.body}>
        <div className={cardStyles.metaRow}>
          <span className={cardStyles.brand}>{product.brand}</span>
          {cartQuantity > 0 ? (
            <span className={cardStyles.inBag}>En bolsa: {cartQuantity}</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetails(product.id)}
          className={cardStyles.nameButton}
        >
          {product.name}
        </button>

        <p className={cardStyles.meta}>
          {product.sizeMl} ml
          <span aria-hidden="true" className={cardStyles.metaDot} />
          <span className={cardStyles.family}>{product.family}</span>
        </p>

        <p className={cardStyles.description}>{product.description}</p>

        <div className={cardStyles.priceArea}>
          <div className={cardStyles.priceBlock}>
            <p className={cardStyles.price}>{basePrice}</p>
            <p className={cardStyles.bsPrice}>{bsPrice}</p>
          </div>

          <Link
            href={productPath(product.slug)}
            aria-label={`Ver la ficha de ${product.brand} ${product.name}`}
            className={cardStyles.details}
          >
            Ver ficha
            <ChevronRight aria-hidden="true" size={14} strokeWidth={1.6} />
          </Link>
        </div>
      </div>
    </article>
  );
}
