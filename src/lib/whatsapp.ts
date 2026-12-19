import type { CartLine, Currency } from "@/types";
import { BRAND } from "@/lib/brand";
import {
  CURRENCY_SYMBOLS,
  formatBaseAmount,
  formatBsAmount,
  formatExchangeRate,
  toBs,
} from "@/lib/currency";

export interface WhatsAppOrderData {
  phone: string;
  lines: CartLine[];
  currency: Currency;
  exchangeRate: number;
  customerName?: string;
  note?: string;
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

export function buildWhatsAppContactUrl(phone: string): string | null {
  if (!isValidWhatsAppNumber(phone)) {
    return null;
  }

  return `https://wa.me/${normalizeWhatsAppNumber(phone)}`;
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

  const orderLines = [
    `*NUEVO PEDIDO - ${BRAND.name}*`,
    "Hola, quiero finalizar esta compra:",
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
