import { classifyServerError } from "@/lib/error-details";
import { logServerError } from "@/lib/server-log";
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
  type ActionResult,
} from "@/types";

/** Error de negocio esperado: su mensaje se puede mostrar al usuario. */
export class ActionError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "ActionError";
    this.field = field;
  }
}

/**
 * Resultado para una Server Action que no pudo validar la sesión del admin.
 * El cliente lo clasifica como SESSION_EXPIRED y ofrece ir al login.
 */
export function sessionExpiredFailure(): ActionResult<never> {
  return {
    ok: false,
    message: SESSION_EXPIRED_MESSAGE,
    errorKind: SESSION_EXPIRED,
  };
}

/** Convierte un error en un resultado fallido y registra los inesperados. */
export function actionFailure(
  error: unknown,
  fallbackMessage: string,
  action?: string,
): ActionResult<never> {
  if (error instanceof ActionError) {
    return {
      ok: false,
      message: error.message,
      fieldErrors: error.field ? { [error.field]: error.message } : undefined,
      errorKind: "validation",
    };
  }

  const errorKind = classifyServerError(error);

  logServerError("server_action_failed", error, {
    action: action ?? "unknown",
    fallbackMessage,
    kind: errorKind,
  });

  if (errorKind === "timeout") {
    return {
      ok: false,
      message:
        "El servidor tardó demasiado en responder. Inténtalo de nuevo en unos segundos.",
      errorKind: "timeout",
    };
  }

  if (errorKind === "connection") {
    return {
      ok: false,
      message:
        "No se pudo conectar con la base de datos. Inténtalo de nuevo en unos segundos.",
      errorKind: "server",
    };
  }

  return { ok: false, message: fallbackMessage, errorKind: "server" };
}
