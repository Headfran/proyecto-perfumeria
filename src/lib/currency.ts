import type { Currency } from "@/types";

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: "$",
  EUR: "€",
};

const baseNumberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const bolivarNumberFormatter = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function safeAmount(amount: number): number {
  return Number.isFinite(amount) ? amount : 0;
}

/** Formatea un importe en la moneda base: $195.00 o €195.00 */
export function formatBaseAmount(amount: number, currency: Currency): string {
  return `${CURRENCY_SYMBOLS[currency]}${baseNumberFormatter.format(safeAmount(amount))}`;
}

/** Formatea un importe en bolívares: Bs. 7.117,50 */
export function formatBsAmount(amount: number): string {
  return `Bs. ${bolivarNumberFormatter.format(safeAmount(amount))}`;
}

/** Formatea la tasa de cambio con la convención venezolana: 36,50 */
export function formatExchangeRate(rate: number): string {
  return bolivarNumberFormatter.format(safeAmount(rate));
}

/**
 * Convierte la tasa de BD a céntimos enteros para el input posicional.
 * Ej. 94.85 → 9485.
 */
export function exchangeRateToCents(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) {
    return 0;
  }

  // 12 dígitos de céntimos = 9.999.999.999,99 (límite seguro para NUMERIC(14,4)).
  return Math.min(Math.round(rate * 100), 999_999_999_999);
}

/** Formatea céntimos como tasa editable con dos decimales: 9485 → "94,85". */
export function formatExchangeRateCents(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.max(0, Math.trunc(cents)) : 0;

  return formatExchangeRate(safeCents / 100);
}

/**
 * Interpreta lo que hay en el input como céntimos posicionales: los dígitos
 * entran por la derecha y se ignoran separadores y caracteres no numéricos.
 * Ej. "0,009" → 9; "94,85" → 9485; "9485" → 9485.
 */
export function parseExchangeRateCentsInput(value: string): number {
  const digits = value
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 12);

  if (!digits) {
    return 0;
  }

  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Convierte un importe de la moneda base a bolívares, redondeando a 2 decimales. */
export function toBs(amount: number, exchangeRate: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(exchangeRate)) {
    return 0;
  }

  return Math.round((amount * exchangeRate + Number.EPSILON) * 100) / 100;
}

export function getCurrencyName(currency: Currency): string {
  return currency === "USD" ? "Dólar estadounidense" : "Euro";
}

export function getRateLabel(currency: Currency): string {
  return currency === "USD" ? "Bs. por $ (USD)" : "Bs. por € (EUR)";
}
