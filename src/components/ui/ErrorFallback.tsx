"use client";

import { useEffect } from "react";
import { LogIn, RefreshCw, TriangleAlert } from "lucide-react";
import errorStyles from "@/components/ui/ErrorFallback.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { describeClientError } from "@/lib/client-errors";

interface ErrorFallbackProps {
  error: unknown;
  retry: () => void;
}

/**
 * Pantalla de error para errores no controlados de Server Components, Server
 * Actions o render en cliente. Clasifica el fallo igual que los toasts.
 */
export function ErrorFallback({ error, retry }: ErrorFallbackProps) {
  const feedback = describeClientError(error);

  useEffect(() => {
    console.error("Error no controlado en la interfaz:", error);
  }, [error]);

  const reload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <main className={errorStyles.page}>
      <div className={errorStyles.card}>
        <div className={errorStyles.iconWrap}>
          <TriangleAlert
            aria-hidden="true"
            size={22}
            strokeWidth={1.5}
          />
        </div>
        <p className={errorStyles.eyebrow}>Algo salió mal</p>
        <h1 className={errorStyles.title}>{feedback.title}</h1>
        <p className={errorStyles.description}>{feedback.message}</p>

        <div className={errorStyles.actions}>
          {feedback.kind === "session-expired" && feedback.action ? (
            <button
              type="button"
              onClick={feedback.action.onClick}
              className={buttonClasses("gold", "md")}
            >
              <LogIn
                aria-hidden="true"
                size={16}
                strokeWidth={1.6}
              />
              {feedback.action.label}
            </button>
          ) : feedback.kind === "stale-deployment" ? (
            <button
              type="button"
              onClick={reload}
              className={buttonClasses("gold", "md")}
            >
              <RefreshCw
                aria-hidden="true"
                size={16}
                strokeWidth={1.6}
              />
              Recargar página
            </button>
          ) : (
            <button
              type="button"
              onClick={retry}
              className={buttonClasses("gold", "md")}
            >
              <RefreshCw
                aria-hidden="true"
                size={16}
                strokeWidth={1.6}
              />
              Reintentar
            </button>
          )}

          {feedback.kind === "session-expired" ? (
            <button
              type="button"
              onClick={reload}
              className={buttonClasses("outline", "md")}
            >
              Recargar página
            </button>
          ) : feedback.kind === "stale-deployment" ? (
            <button
              type="button"
              onClick={retry}
              className={buttonClasses("outline", "md")}
            >
              Reintentar
            </button>
          ) : (
            <button
              type="button"
              onClick={reload}
              className={buttonClasses("outline", "md")}
            >
              Recargar página
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
