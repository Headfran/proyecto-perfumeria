"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Expand, MessageCircle, Minus, Plus, Share2, ShoppingBag } from "lucide-react";
import { getSimilarProducts } from "@/actions/catalog";
import modalStyles from "@/components/features/ProductModal.module.scss";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { BRAND } from "@/lib/brand";
import { formatBaseAmount, formatBsAmount, toBs } from "@/lib/currency";
import { productPath } from "@/lib/product-url";
import { buildWhatsAppContactUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

interface ProductDetailContentProps {
  product: Product;
  /** `h1` en la ficha y `h2` dentro de la modal. */
  variant?: "modal" | "page";
  /** Id del título cuando la modal lo enlaza con `aria-labelledby`. */
  titleId?: string;
  /** Se ejecuta al añadir a la bolsa; la modal la usa para cerrarse. */
  onAddedToCart?: () => void;
  /** Permite cambiar de fragancia dentro de la modal. */
  onSelectProduct?: (productId: string) => void;
  /**
   * Similares resueltas en servidor para la ficha. Si se omiten, la modal las
   * consulta al abrirse (comportamiento original).
   */
  initialSimilarProducts?: Product[];
}

// Misma categoría pesa más que la misma familia olfativa
function similarityScore(candidate: Product, current: Product): number {
  return (
    (candidate.category === current.category ? 2 : 0) +
    (candidate.subcategoryId !== null &&
    candidate.subcategoryId === current.subcategoryId
      ? 1
      : 0) +
    (candidate.family === current.family ? 1 : 0)
  );
}

export function ProductDetailContent({
  product,
  variant = "modal",
  titleId,
  onAddedToCart,
  onSelectProduct,
  initialSimilarProducts,
}: ProductDetailContentProps) {
  const generatedTitleId = useId();
  const similarId = useId();
  const resolvedTitleId = titleId ?? generatedTitleId;
  const {
    addToCart,
    cartLines,
    openCart,
    products,
    registerProducts,
    settings,
  } = useStore();
  const { notify } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // La modal solo conoce su tanda de productos. La ficha recibe las similares
  // ya resueltas en servidor para no volver a consultar al hidratar.
  useEffect(() => {
    if (initialSimilarProducts !== undefined) {
      registerProducts(initialSimilarProducts);
      return;
    }

    let cancelled = false;

    getSimilarProducts(product.id)
      .then((similar) => {
        if (!cancelled) {
          registerProducts(similar);
        }
      })
      .catch((error) => {
        console.error("No se pudieron cargar las fragancias similares:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [initialSimilarProducts, product.id, registerProducts]);

  useEffect(() => {
    if (!shareFeedback) {
      return;
    }

    const timer = window.setTimeout(() => setShareFeedback(null), 2200);

    return () => window.clearTimeout(timer);
  }, [shareFeedback]);

  const cartQuantity =
    cartLines.find((line) => line.productId === product.id)?.quantity ?? 0;
  const isOutOfStock = !product.isAvailable;
  const canAdd = product.isAvailable;
  const total = product.price * quantity;
  const totalBs = toBs(total, settings.exchangeRate);

  const similarPool = initialSimilarProducts ?? products;
  const similarProducts = similarPool
    .filter((item) => item.id !== product.id)
    .sort((a, b) => similarityScore(b, product) - similarityScore(a, product))
    .slice(0, 4);

  const contactBase = buildWhatsAppContactUrl(settings.whatsappNumber);
  const contactUrl = contactBase
    ? `${contactBase}?text=${encodeURIComponent(
        `Hola ${BRAND.name}, me interesa ${product.brand} ${product.name} (${product.sizeMl} ml). Cantidad: ${quantity}.`,
      )}`
    : null;

  const noteGroups = [
    { label: "Salida", values: product.notes.top },
    { label: "Corazón", values: product.notes.heart },
    { label: "Fondo", values: product.notes.base },
  ].filter((group) => group.values.length > 0);

  const handleAdd = () => {
    if (!canAdd) {
      return;
    }

    const result = addToCart(product.id, quantity);

    if (!result.ok) {
      notify(result.message, { tone: "error" });
      return;
    }

    onAddedToCart?.();
    openCart();
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${productPath(product.slug)}`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: product.name,
          text: `${product.brand} ${product.name}`,
          url,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("El portapapeles no está disponible.");
      }

      await navigator.clipboard.writeText(url);
      setShareFeedback("Enlace copiado");
    } catch (error) {
      console.error("No se pudo copiar el enlace del producto:", error);
      notify("No se pudo copiar el enlace. Inténtalo de nuevo.", {
        tone: "error",
        title: "Compartir",
      });
    }
  };

  const buttonLabel = canAdd ? "Añadir a la bolsa" : "Agotado";
  const TitleTag = variant === "page" ? "h1" : "h2";
  const showSimilar =
    similarProducts.length > 0 &&
    (variant === "page" || Boolean(onSelectProduct));

  return (
    <>
      <div className={modalStyles.grid}>
        <div className={modalStyles.media}>
          <MediaImage
            src={product.image}
            alt={`${product.brand} ${product.name}, ${product.sizeMl} ml`}
            sizes="(min-width: 768px) 45vw, 100vw"
            fallbackLabel="Fragancia"
          />
          <div aria-hidden="true" className={modalStyles.imageShade} />

          {product.image ? (
            <>
              <button
                type="button"
                onClick={() => setIsImageOpen(true)}
                aria-label={`Ampliar imagen de ${product.name}`}
                className={modalStyles.zoomButton}
              />
              <span aria-hidden="true" className={modalStyles.zoomHint}>
                <Expand size={14} strokeWidth={1.6} />
                Ampliar
              </span>
            </>
          ) : null}
          <div className={modalStyles.imageBrand}>
            <span aria-hidden="true" className={modalStyles.imageBrandLine} />
            <span className={modalStyles.imageBrandText}>{product.brand}</span>
          </div>
        </div>

        <div className={modalStyles.content}>
          <div className={modalStyles.brandRow}>
            <p className={modalStyles.brandLabel}>{product.brand}</p>
            <button
              type="button"
              onClick={handleShare}
              title={`Compartir ${product.brand} ${product.name}`}
              className={modalStyles.shareButton}
            >
              <Share2 aria-hidden="true" size={14} strokeWidth={1.6} />
              <span aria-live="polite">{shareFeedback ?? "Compartir"}</span>
            </button>
          </div>
          <TitleTag id={resolvedTitleId} className={modalStyles.title}>
            {product.name}
          </TitleTag>

          <div className={modalStyles.metaRow}>
            <span className={modalStyles.categoryBadge}>
              {product.subcategory
                ? `${product.category} · ${product.subcategory}`
                : product.category}
            </span>
            <span
              className={cn(
                modalStyles.availabilityBadge,
                isOutOfStock && modalStyles.availabilityOut,
              )}
            >
              {isOutOfStock ? "Agotado" : "Disponible"}
            </span>
            <span>{product.sizeMl} ml</span>
            <span aria-hidden="true" className={modalStyles.metaDot} />
            <span>{product.family}</span>
          </div>

          {product.description ? (
            <p className={modalStyles.description}>{product.description}</p>
          ) : null}

          {noteGroups.length > 0 ? (
            <div className={modalStyles.notesSection}>
              <p className={modalStyles.sectionLabel}>Pirámide olfativa</p>
              <dl className={modalStyles.notesList}>
                {noteGroups.map((group) => (
                  <div key={group.label} className={modalStyles.noteRow}>
                    <dt className={modalStyles.noteLabel}>{group.label}</dt>
                    <dd className={modalStyles.noteValue}>
                      {group.values.join(", ")}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          <div className={modalStyles.priceSection}>
            <div className={modalStyles.priceHeader}>
              <div>
                <p className={modalStyles.unitLabel}>Precio unitario</p>
                <p className={modalStyles.price}>
                  {formatBaseAmount(product.price, settings.currency)}
                </p>
                <p className={modalStyles.priceBs}>
                  {formatBsAmount(
                    toBs(product.price, settings.exchangeRate),
                  )}
                  <span
                    aria-hidden="true"
                    className={modalStyles.priceBsDot}
                  />
                  {product.sizeMl} ml
                </p>
                {cartQuantity > 0 ? (
                  <p className={modalStyles.inBag}>
                    En tu bolsa: {cartQuantity}
                  </p>
                ) : null}
              </div>
            </div>

            <div className={modalStyles.actions}>
              <div className={modalStyles.qtyControl}>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((current) => Math.max(1, current - 1))
                  }
                  disabled={!canAdd || quantity <= 1}
                  aria-label="Quitar una unidad"
                  className={modalStyles.qtyButton}
                >
                  <Minus aria-hidden="true" size={14} strokeWidth={1.6} />
                </button>
                <span aria-live="polite" className={modalStyles.qtyValue}>
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((current) => Math.max(1, current) + 1)
                  }
                  disabled={!canAdd}
                  aria-label="Añadir una unidad"
                  className={modalStyles.qtyButton}
                >
                  <Plus aria-hidden="true" size={14} strokeWidth={1.6} />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={!canAdd}
                className={buttonClasses(
                  canAdd ? "gold" : "quiet",
                  "md",
                  modalStyles.addButton,
                )}
              >
                <ShoppingBag
                  aria-hidden="true"
                  size={14}
                  strokeWidth={1.6}
                />
                {buttonLabel}
              </button>
            </div>

            {contactUrl ? (
              <div className={modalStyles.contactRow}>
                <a
                  href={contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses(
                    "outline",
                    "md",
                    modalStyles.contactButton,
                  )}
                >
                  <MessageCircle
                    aria-hidden="true"
                    size={14}
                    strokeWidth={1.6}
                  />
                  Contactar por WhatsApp
                </a>
              </div>
            ) : null}

            <div className={modalStyles.totalRow}>
              <span className={modalStyles.totalLabel}>
                Total de tu selección
              </span>
              <div className={modalStyles.totalValues}>
                <span className={modalStyles.totalPrice}>
                  {formatBaseAmount(total, settings.currency)}
                </span>
                <span className={modalStyles.totalBs}>
                  {formatBsAmount(totalBs)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showSimilar ? (
        <section aria-labelledby={similarId} className={modalStyles.similar}>
          <h3 id={similarId} className={modalStyles.similarTitle}>
            Fragancias similares
          </h3>
          <ul className={modalStyles.similarList}>
            {similarProducts.map((item) => {
              const content = (
                <>
                  <span className={modalStyles.similarMedia}>
                    <MediaImage
                      src={item.image}
                      alt=""
                      sizes="(min-width: 768px) 20vw, 45vw"
                      fallbackLabel="Fragancia"
                    />
                  </span>
                  <span className={modalStyles.similarName}>{item.name}</span>
                  <span className={modalStyles.similarBrand}>{item.brand}</span>
                  <span className={modalStyles.similarPrice}>
                    {formatBaseAmount(item.price, settings.currency)}
                  </span>
                </>
              );

              return (
                <li key={item.id}>
                  {variant === "page" ? (
                    <Link
                      href={productPath(item.slug)}
                      aria-label={`Ver ${item.brand} ${item.name}`}
                      className={modalStyles.similarCard}
                    >
                      {content}
                    </Link>
                  ) : onSelectProduct ? (
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item.id)}
                      aria-label={`Ver ${item.brand} ${item.name}`}
                      className={modalStyles.similarCard}
                    >
                      {content}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {isImageOpen ? (
        <ImageLightbox
          src={product.image}
          alt={`${product.brand} ${product.name}, ${product.sizeMl} ml`}
          onClose={() => setIsImageOpen(false)}
        />
      ) : null}
    </>
  );
}
