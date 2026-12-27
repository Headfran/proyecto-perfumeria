"use client";

import { useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import { getSessionExpiredNotice } from "@/lib/client-errors";

export const ADMIN_SESSION_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const REFRESH_ENDPOINT = "/api/auth/refresh";

/**
 * Mantiene viva la sesión del panel:
 * - renueva cada 30 minutos mientras la pestaña está visible;
 * - al volver a enfocarla, renueva si ya pasó el intervalo;
 * - si el servidor responde 401, avisa con una acción para ir al login.
 *
 * La petición es silenciosa: los fallos de red no muestran toasts.
 */
export function useAdminSessionKeepAlive(): void {
  const { notify } = useToast();

  useEffect(() => {
    let lastRefreshAt = 0;
    let isRefreshing = false;
    let disposed = false;
    let expiredNotified = false;

    const notifyExpired = () => {
      if (expiredNotified) {
        return;
      }

      expiredNotified = true;
      const notice = getSessionExpiredNotice();
      notify(notice.message, {
        tone: "error",
        title: notice.title,
        action: notice.action,
      });
    };

    const refresh = async (force: boolean) => {
      if (disposed || isRefreshing) {
        return;
      }

      if (document.visibilityState !== "visible") {
        return;
      }

      const now = Date.now();

      if (
        !force &&
        lastRefreshAt > 0 &&
        now - lastRefreshAt < ADMIN_SESSION_REFRESH_INTERVAL_MS
      ) {
        return;
      }

      isRefreshing = true;

      try {
        const response = await fetch(REFRESH_ENDPOINT, {
          method: "POST",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });

        if (disposed) {
          return;
        }

        if (response.status === 401) {
          notifyExpired();
          return;
        }

        if (response.ok) {
          lastRefreshAt = Date.now();
          expiredNotified = false;
        }
      } catch {
        // El keep-alive es silencioso: no molesta por una red intermitente.
      } finally {
        isRefreshing = false;
      }
    };

    void refresh(true);

    const intervalId = window.setInterval(() => {
      void refresh(true);
    }, ADMIN_SESSION_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refresh(false);
      }
    };

    const handleFocus = () => {
      void refresh(false);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [notify]);
}
