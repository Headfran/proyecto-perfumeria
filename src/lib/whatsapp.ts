import type { CartLine, Currency, Product } from "@/types";
import {
  CURRENCY_SYMBOLS,
  formatBaseAmount,
  formatBsAmount,
  formatExchangeRate,
  toBs,
} from "@/lib/currency";

/**
 * Nombre que se usa únicamente en los mensajes de WhatsApp. Es independiente
 * de BRAND.name para no alterar el wordmark visual de la tienda.
 */
export const WHATSAPP_BRAND_NAME = "AA PARFUMS";

/** Límite de caracteres de los mensajes editables desde el panel. */
export const WHATSAPP_MESSAGE_MAX_LENGTH = 500;

/** Valores por defecto que se usaban fijos antes de ser configurables. */
export const DEFAULT_WHATSAPP_MESSAGE = `Hola ${WHATSAPP_BRAND_NAME}, quisiera asesoría para elegir una fragancia.`;
export const DEFAULT_WHATSAPP_PRODUCT_MESSAGE = `Hola ${WHATSAPP_BRAND_NAME}, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.`;
export const DEFAULT_WHATSAPP_ORDER_MESSAGE =
  "Hola, quiero finalizar esta compra:";

export interface WhatsAppOrderData {
  phone: string;
  lines: CartLine[];
  currency: Currency;
  exchangeRate: number;
  customerName?: string;
  note?: string;
  /** Texto inicial configurable del pedido. Vacío = usar el mensaje por defecto. */
  orderMessage?: string;
}

export function getWhatsAppSubtotal(lines: CartLine[]): number {
  return lines.reduce((total, line) => total + line.lineTotal, 0);
}

export function normalizeWhatsAppNumber(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidWhatsAppNumber(value: string): boolean {
  const digits = normalizeWhatsAppNumber(value);
  return digits.length >= 10 && digits.length <= 15;
}

export function buildWhatsAppContactUrl(
  phone: string,
  message?: string,
): string | null {
  if (!isValidWhatsAppNumber(phone)) {
    return null;
  }

  const base = `https://wa.me/${normalizeWhatsAppNumber(phone)}`;
  const text = message?.trim();

  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** Sustituye las variables de la plantilla de consulta de producto. */
export function buildProductInquiryMessage(
  template: string,
  product: Pick<Product, "brand" | "name" | "sizeMl">,
  quantity: number,
): string {
  const source = template.trim() || DEFAULT_WHATSAPP_PRODUCT_MESSAGE;
  const safeQuantity = Number.isFinite(quantity)
    ? Math.max(1, Math.floor(quantity))
    : 1;

  return source
    .replace(/\{marca\}/gi, () => product.brand)
    .replace(/\{producto\}/gi, () => product.name)
    .replace(/\{ml\}/gi, () => String(product.sizeMl))
    .replace(/\{cantidad\}/gi, () => String(safeQuantity));
}

/**
 * Construye el mensaje del pedido con el formato que espera WhatsApp:
 * *negrita*, saltos de línea y listas legibles.
 */
export function buildOrderMessage({
  lines,
  currency,
  exchangeRate,
  customerName,
  note,
  orderMessage,
}: Omit<WhatsAppOrderData, "phone">): string {
  const subtotal = getWhatsAppSubtotal(lines);
  const totalBs = toBs(subtotal, exchangeRate);
  const currencySymbol = CURRENCY_SYMBOLS[currency];
  const verticalBar = "--------------------------------";

  const productBlocks = lines
    .map((line) => {
      const { product, quantity } = line;

      return [
        `- *${product.brand} - ${product.name}* (${product.sizeMl} ml)`,
        `   Cantidad: ${quantity}`,
        `   Precio unitario: ${formatBaseAmount(product.price, currency)}`,
        `   Subtotal: ${formatBaseAmount(line.lineTotal, currency)}`,
      ].join("\n");
    })
    .join("\n\n");

  const opening = orderMessage?.trim() || DEFAULT_WHATSAPP_ORDER_MESSAGE;
  const orderLines = [
    `*NUEVO PEDIDO - ${WHATSAPP_BRAND_NAME}*`,
    opening,
    "",
    verticalBar,
    productBlocks,
    verticalBar,
    "",
    `*Total (${currency}):* ${formatBaseAmount(subtotal, currency)}`,
    `*Tasa aplicada:* 1 ${currency} = Bs. ${formatExchangeRate(exchangeRate)}`,
    `*Total estimado en Bs:* ${formatBsAmount(totalBs)}`,
  ];

  if (customerName?.trim()) {
    orderLines.push("", `*Cliente:* ${customerName.trim()}`);
  }

  if (note?.trim()) {
    orderLines.push(`*Entrega / Nota:* ${note.trim()}`);
  }

  orderLines.push(
    "",
    `_Precios expresados en ${currency} (${currencySymbol}). El total en Bs es estimado según la tasa del día._`,
  );

  return orderLines.join("\n");
}

/**
 * Devuelve el enlace wa.me listo para abrir, o null si no hay productos,
 * número inválido o tasa inválida.
 */
export function buildWhatsAppOrderUrl(data: WhatsAppOrderData): string | null {
  const digits = normalizeWhatsAppNumber(data.phone);

  if (
    !isValidWhatsAppNumber(digits) ||
    data.lines.length === 0 ||
    !Number.isFinite(data.exchangeRate) ||
    data.exchangeRate <= 0
  ) {
    return null;
  }

  const message = buildOrderMessage(data);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
