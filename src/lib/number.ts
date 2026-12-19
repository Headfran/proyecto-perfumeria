/**
 * Convierte texto numérico a número aceptando coma o punto como separador
 * decimal. Ejemplos: "36,50" -> 36.5; "185.00" -> 185; "1.250,75" -> 1250.75
 */
export function parseDecimalInput(value: string): number {
  const cleaned = value.replace(/[^\d.,-]/g, "").trim();

  if (!cleaned) {
    return Number.NaN;
  }

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  let normalized = cleaned;

  if (hasComma && hasDot) {
    const decimalSeparator =
      cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".") ? "," : ".";
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";

    normalized = cleaned
      .split(thousandsSeparator)
      .join("")
      .replace(decimalSeparator, ".");
  } else if (hasComma) {
    const parts = cleaned.split(",");
    normalized =
      parts.length === 2 ? `${parts[0]}.${parts[1]}` : parts.join("");
  } else if (hasDot) {
    const parts = cleaned.split(".");
    normalized =
      parts.length === 2 ? `${parts[0]}.${parts[1]}` : parts.join("");
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/** Devuelve true si el texto representa un número entero no negativo. */
export function isNonNegativeIntegerInput(value: string): boolean {
  const parsed = parseDecimalInput(value);
  return Number.isInteger(parsed) && parsed >= 0;
}
