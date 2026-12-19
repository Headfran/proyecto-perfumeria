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
