import {
  classifyServerError,
  getErrorDetails,
} from "@/lib/error-details";
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
} from "@/types";

export type ClientErrorKind =
  | "offline"
  | "stale-deployment"
  | "session-expired"
  | "timeout"
  | "server";

export interface ClientErrorAction {
  label: string;
  onClick: () => void;
}

export interface ClientErrorNotice {
  kind: ClientErrorKind;
  title: string;
  message: string;
  action?: ClientErrorAction;
}

const STALE_DEPLOYMENT_PATTERN =
  /failed to find server action|failed-to-find-server-action|was not found on the server|server reference id did not match|older or newer deployment|unrecognizedactionerror|invalid server action/i;

const NETWORK_FAILURE_PATTERN =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|net::err_|err_internet_disconnected|err_network|typeerror: failed to fetch/i;

const SESSION_EXPIRED_PATTERN =
  /session_expired|tu sesión expiró|tu sesion expirio|sesión ha caducado|session expired/i;

function reloadPage(): void {
  if (typeof window !== "undefined") {
    window.location.reload();
  }
}

function goToAdminLogin(): void {
  if (typeof window !== "undefined") {
    const loginUrl = new URL("/admin/login", window.location.origin);
    window.location.assign(loginUrl.toString());
  }
}

/** Aviso reutilizable cuando la sesión del panel ya no es válida. */
export function getSessionExpiredNotice(): ClientErrorNotice {
  return {
    kind: "session-expired",
    title: "Sesión expirada",
    message: SESSION_EXPIRED_MESSAGE,
    action: { label: "Iniciar sesión", onClick: goToAdminLogin },
  };
}

/** Clasifica un error lanzado en cliente (fetch o Server Action). */
export function classifyClientError(error: unknown): ClientErrorKind {
  const details = getErrorDetails(error);

  if (STALE_DEPLOYMENT_PATTERN.test(details.message)) {
    return "stale-deployment";
  }

  if (SESSION_EXPIRED_PATTERN.test(details.message)) {
    return "session-expired";
  }

  const isOffline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  if (
    isOffline ||
    NETWORK_FAILURE_PATTERN.test(details.message) ||
    (details.name === "TypeError" && /fetch/i.test(details.message))
  ) {
    return "offline";
  }

  const serverKind = classifyServerError(error);

  if (serverKind === "timeout") {
    return "timeout";
  }

  return "server";
}

/**
 * Construye el título, mensaje y acción opcional para un toast de error.
 * `retry` solo se usa cuando el error es recuperable (servidor/timeout).
 */
export function describeClientError(
  error: unknown,
  retry?: () => void,
): ClientErrorNotice {
  const kind = classifyClientError(error);
  const retryOption: ClientErrorAction | undefined = retry
    ? { label: "Reintentar", onClick: retry }
    : undefined;

  if (kind === "stale-deployment") {
    return {
      kind,
      title: "Nueva versión disponible",
      message:
        "La aplicación se actualizó mientras tenías esta página abierta. Recarga la página para continuar.",
      action: { label: "Recargar", onClick: reloadPage },
    };
  }

  if (kind === "session-expired") {
    return getSessionExpiredNotice();
  }

  if (kind === "offline") {
    return {
      kind,
      title: "Sin conexión",
      message:
        "No se pudo conectar con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.",
    };
  }

  if (kind === "timeout") {
    return {
      kind,
      title: "El servidor tardó demasiado",
      message:
        "La base de datos no respondió a tiempo. Inténtalo de nuevo en unos segundos.",
      action: retryOption,
    };
  }

  const serverKind = classifyServerError(error);

  if (serverKind === "connection") {
    return {
      kind,
      title: "Sin conexión con la base de datos",
      message:
        "El servidor no pudo conectarse a la base de datos. Inténtalo de nuevo en unos segundos.",
      action: retryOption,
    };
  }

  return {
    kind,
    title: "Error del servidor",
    message:
      "El servidor no pudo completar la operación. Inténtalo de nuevo; si el problema continúa, recarga la página.",
    action: retryOption,
  };
}

/**
 * Traduce un ActionResult fallido a un aviso de UI. Mantiene el título de la
 * operación salvo para SESSION_EXPIRED y timeouts, que deben ser explícitos.
 */
export function describeActionResultFailure(
  result: { message: string; errorKind?: string },
  fallbackTitle: string,
  retry?: () => void,
): ClientErrorNotice {
  if (result.errorKind === SESSION_EXPIRED) {
    return getSessionExpiredNotice();
  }

  if (result.errorKind === "timeout") {
    return {
      kind: "timeout",
      title: "El servidor tardó demasiado",
      message: result.message,
      action: retry ? retryAction(retry) : undefined,
    };
  }

  if (result.errorKind === "server") {
    return {
      kind: "server",
      title: fallbackTitle,
      message: result.message,
      action: retry ? retryAction(retry) : undefined,
    };
  }

  return {
    kind: "server",
    title: fallbackTitle,
    message: result.message,
  };
}

export function retryAction(retry: () => void): ClientErrorAction {
  return { label: "Reintentar", onClick: retry };
}
