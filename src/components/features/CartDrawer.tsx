"use client";

import { useId, useMemo } from "react";
import { MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import cartStyles from "@/components/features/CartDrawer.module.scss";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import {
  formInputClasses,
  formLabelClasses,
  formTextareaClasses,
} from "@/components/ui/formStyles";
import { LuxeDialog } from "@/components/ui/LuxeDialog";
import { useStore } from "@/context/StoreContext";
import {
  formatBaseAmount,
  formatBsAmount,
  formatExchangeRate,
  toBs,
} from "@/lib/currency";
import {
  buildWhatsAppOrderUrl,
  isValidWhatsAppNumber,
} from "@/lib/whatsapp";

interface CartDrawerProps {
  onClose: () => void;
}

export function CartDrawer({ onClose }: CartDrawerProps) {
  const titleId = useId();
  const {
    cartLines,
    cartCount,
    cartSubtotal,
    settings,
    updateCartQuantity,
    removeFromCart,
    orderName,
    orderNote,
    setOrderName,
    setOrderNote,
  } = useStore();

  const whatsappUrl = useMemo(
    () =>
      buildWhatsAppOrderUrl({
        phone: settings.whatsappNumber,
        lines: cartLines,
        currency: settings.currency,
        exchangeRate: settings.exchangeRate,
        customerName: orderName,
        note: orderNote,
      }),
    [cartLines, orderName, orderNote, settings],
  );

  const hasWhatsApp = isValidWhatsAppNumber(settings.whatsappNumber);
  const totalBs = toBs(cartSubtotal, settings.exchangeRate);

  return (
    <LuxeDialog
      variant="drawer"
      size="sm"
      labelledBy={titleId}
      onClose={onClose}
    >
      <div className={cartStyles.shell}>
        <div className={cartStyles.header}>
          <div>
            <p className={cartStyles.headerEyebrow}>Tu selección</p>
            <h2 id={titleId} className={cartStyles.title}>
              Tu bolsa
              <span className={cartStyles.titleCount}>
                {cartCount} {cartCount === 1 ? "pieza" : "piezas"}
              </span>
            </h2>
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label="Cerrar bolsa"
            className={cartStyles.closeButton}
          >
            <X aria-hidden="true" size={16} strokeWidth={1.5} />
          </button>
        </div>

        {cartLines.length === 0 ? (
          <div className={cartStyles.empty}>
            <div className={cartStyles.emptyIconWrap}>
              <ShoppingBag
                aria-hidden="true"
                size={24}
                strokeWidth={1.4}
              />
            </div>
            <h3 className={cartStyles.emptyTitle}>Tu bolsa está vacía</h3>
            <p className={cartStyles.emptyText}>
              Descubre una fragancia que te acompañe y añádela a tu selección.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                window.setTimeout(() => {
                  document
                    .getElementById("catalogo")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 80);
              }}
              className={buttonClasses("outline", "md", cartStyles.emptyAction)}
            >
              Explorar la colección
            </button>
          </div>
        ) : (
          <>
            <div className={cartStyles.body}>
              <ul>
                {cartLines.map((line) => {
                  const { product, quantity } = line;
                  const atStockLimit = quantity >= product.stock;

                  return (
                    <li key={line.productId} className={cartStyles.item}>
                      <div className={cartStyles.itemMedia}>
                        <MediaImage
                          src={product.image}
                          alt={`${product.brand} ${product.name}`}
                          sizes="96px"
                          fallbackLabel="Aurum"
                        />
                      </div>

                      <div className={cartStyles.itemBody}>
                        <p className={cartStyles.itemBrand}>
                          {product.brand}
                        </p>
                        <p className={cartStyles.itemName}>
                          {product.name}
                        </p>
                        <p className={cartStyles.itemMeta}>
                          {product.sizeMl} ml
                          <span
                            aria-hidden="true"
                            className={cartStyles.metaDot}
                          />
                          {formatBaseAmount(
                            product.price,
                            settings.currency,
                          )}{" "}
                          c/u
                        </p>

                        <div className={cartStyles.itemActions}>
                          <div className={cartStyles.qtyControl}>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(product.id, quantity - 1)
                              }
                              disabled={quantity <= 1}
                              aria-label={`Quitar una unidad de ${product.name}`}
                              className={cartStyles.qtyButton}
                            >
                              <Minus
                                aria-hidden="true"
                                size={12}
                                strokeWidth={1.7}
                              />
                            </button>
                            <span className={cartStyles.qtyValue}>
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartQuantity(product.id, quantity + 1)
                              }
                              disabled={atStockLimit}
                              aria-label={`Añadir una unidad de ${product.name}`}
                              title={
                                atStockLimit
                                  ? `Máximo disponible: ${product.stock}`
                                  : undefined
                              }
                              className={cartStyles.qtyButton}
                            >
                              <Plus
                                aria-hidden="true"
                                size={12}
                                strokeWidth={1.7}
                              />
                            </button>
                          </div>

                          <div className={cartStyles.linePriceBlock}>
                            <p className={cartStyles.linePrice}>
                              {formatBaseAmount(
                                line.lineTotal,
                                settings.currency,
                              )}
                            </p>
                            <p className={cartStyles.lineBs}>
                              {formatBsAmount(
                                toBs(
                                  line.lineTotal,
                                  settings.exchangeRate,
                                ),
                              )}
                            </p>
                          </div>
                        </div>

                        {atStockLimit ? (
                          <p className={cartStyles.limitNote}>
                            Máximo disponible: {product.stock}
                          </p>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          className={cartStyles.removeButton}
                        >
                          <Trash2
                            aria-hidden="true"
                            size={12}
                            strokeWidth={1.5}
                          />
                          Eliminar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className={cartStyles.fieldsSection}>
                <div className={cartStyles.fieldsHeader}>
                  <p className={cartStyles.fieldsTitle}>Datos del pedido</p>
                  <span className={cartStyles.optional}>Opcional</span>
                </div>

                <div className={cartStyles.fields}>
                  <div>
                    <label
                      htmlFor="order-name"
                      className={formLabelClasses}
                    >
                      Nombre del cliente
                    </label>
                    <input
                      id="order-name"
                      type="text"
                      autoComplete="name"
                      value={orderName}
                      onChange={(event) => setOrderName(event.target.value)}
                      placeholder="Ej. María González"
                      className={formInputClasses()}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="order-note"
                      className={formLabelClasses}
                    >
                      Nota o método de entrega
                    </label>
                    <textarea
                      id="order-note"
                      rows={3}
                      value={orderNote}
                      onChange={(event) => setOrderNote(event.target.value)}
                      placeholder="Delivery, retiro en tienda, dirección, horario..."
                      className={formTextareaClasses()}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={cartStyles.footer}>
              <div className={cartStyles.totalRow}>
                <span className={cartStyles.totalLabel}>Subtotal</span>
                <span className={cartStyles.totalValue}>
                  {formatBaseAmount(cartSubtotal, settings.currency)}
                </span>
              </div>
              <div className={cartStyles.bsRow}>
                <span className={cartStyles.bsLabel}>
                  Total estimado en Bs.
                </span>
                <span className={cartStyles.bsValue}>
                  {formatBsAmount(totalBs)}
                </span>
              </div>
              <p className={cartStyles.rateNote}>
                Tasa aplicada: 1 {settings.currency} = Bs.{" "}
                {formatExchangeRate(settings.exchangeRate)}. El envío se
                coordina por WhatsApp.
              </p>

              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={buttonClasses(
                    "gold",
                    "cta",
                    cartStyles.checkoutButton,
                  )}
                >
                  <MessageCircle
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.6}
                  />
                  Finalizar pedido por WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className={buttonClasses(
                    "gold",
                    "cta",
                    cartStyles.checkoutButton,
                  )}
                >
                  <MessageCircle
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.6}
                  />
                  Finalizar pedido por WhatsApp
                </button>
              )}

              <p className={cartStyles.finePrint}>
                Se abrirá WhatsApp con el resumen de tu pedido. Podrás revisarlo
                antes de enviarlo.
              </p>

              {!hasWhatsApp ? (
                <p className={cartStyles.configError}>
                  Configura un número de WhatsApp válido desde el panel para
                  activar los pedidos.
                </p>
              ) : null}
            </div>
          </>
        )}
      </div>
    </LuxeDialog>
  );
}
