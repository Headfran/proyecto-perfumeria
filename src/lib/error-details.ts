export interface ErrorDetails {
  name: string;
  message: string;
  code: string | null;
  constraint: string | null;
  detail: string | null;
  digest: string | null;
  stack: string | null;
}

export type ServerErrorKind = "timeout" | "connection" | "server";

const TIMEOUT_CODES = new Set([
  "57014",
  "55P03",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
]);

const CONNECTION_CODES = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "08P01",
  "57P01",
  "57P02",
  "57P03",
  "53300",
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_SOCKET",
]);

const TIMEOUT_PATTERN =
  /timeout|timed out|tiempo de espera|statement timeout|query read timeout/i;

const CONNECTION_PATTERN =
  /connection terminated|connection refused|connection reset|terminating connection|server closed the connection|could not connect|socket hang up|getaddrinfo|network is unreachable|connect etimedout/i;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function readString(
  source: Record<string, unknown>,
  key: string,
): string | null {
  const value = source[key];

  return typeof value === "string" && value.trim() ? value : null;
}

/**
 * Extrae la información útil de un error, incluyendo su cadena de `cause`.
 * No incluye datos de negocio ni credenciales.
 */
export function getErrorDetails(error: unknown): ErrorDetails {
  const messages: string[] = [];
  const names: string[] = [];
  let code: string | null = null;
  let constraint: string | null = null;
  let detail: string | null = null;
  let digest: string | null = null;
  let stack: string | null = null;
  let current: unknown = error;
  const seen = new Set<unknown>();

  for (let depth = 0; depth < 5; depth += 1) {
    if (current === undefined || current === null || seen.has(current)) {
      break;
    }

    seen.add(current);

    const record = asRecord(current);

    if (!record) {
      if (typeof current === "string") {
        messages.push(current);
      }

      break;
    }

    const message = readString(record, "message");

    if (message) {
      messages.push(message);
    }

    const name = readString(record, "name");

    if (name && !names.includes(name)) {
      names.push(name);
    }

    code ??= readString(record, "code");
    constraint ??= readString(record, "constraint");
    detail ??= readString(record, "detail");
    digest ??= readString(record, "digest");
    stack ??= readString(record, "stack");

    if (record.cause === undefined || record.cause === current) {
      break;
    }

    current = record.cause;
  }

  return {
    name: names[0] ?? "Error",
    message: messages.join(" | ") || "Error desconocido.",
    code,
    constraint,
    detail,
    digest,
    stack,
  };
}

/** Clasifica un error de servidor para decidir el mensaje y si conviene reintentar. */
export function classifyServerError(error: unknown): ServerErrorKind {
  const details = getErrorDetails(error);
  const code = details.code?.toUpperCase() ?? "";

  if (TIMEOUT_CODES.has(code) || TIMEOUT_PATTERN.test(details.message)) {
    return "timeout";
  }

  if (
    CONNECTION_CODES.has(code) ||
    CONNECTION_PATTERN.test(details.message)
  ) {
    return "connection";
  }

  return "server";
}
