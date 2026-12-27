import { getErrorDetails } from "@/lib/error-details";

interface ServerLogContext {
  action?: string;
  route?: string;
  [key: string]: unknown;
}

/**
 * Registra un error en una sola línea JSON para que sea fácil de filtrar en
 * Cloudflare Workers Logs (`wrangler tail`) o en cualquier agregador.
 *
 * Ejemplo:
 * {"level":"error","event":"server_action_failed","action":"deleteProductAction",
 *  "error":{"name":"DatabaseError","message":"...","code":"57014",...}}
 */
export function logServerError(
  event: string,
  error: unknown,
  context: ServerLogContext = {},
): void {
  const payload = {
    level: "error",
    event,
    timestamp: new Date().toISOString(),
    ...context,
    error: getErrorDetails(error),
  };

  console.error(JSON.stringify(payload));
}
