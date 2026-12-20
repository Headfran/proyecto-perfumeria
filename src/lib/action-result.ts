import type { ActionResult } from "@/types";

/** Error de negocio esperado: su mensaje se puede mostrar al usuario. */
export class ActionError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "ActionError";
    this.field = field;
  }
}

/** Convierte un error en un resultado fallido y registra los inesperados. */
export function actionFailure(
  error: unknown,
  fallbackMessage: string,
): ActionResult<never> {
  if (error instanceof ActionError) {
    return {
      ok: false,
      message: error.message,
      fieldErrors: error.field ? { [error.field]: error.message } : undefined,
    };
  }

  console.error(fallbackMessage, error);

  return { ok: false, message: fallbackMessage };
}
