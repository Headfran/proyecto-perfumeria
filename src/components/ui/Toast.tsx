"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import toastStyles from "@/components/ui/Toast.module.scss";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastOptions {
  tone?: ToastTone;
  title?: string;
  duration?: number;
  action?: ToastAction;
}

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  title?: string;
  action?: ToastAction;
}

interface ToastContextValue {
  notify: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<
  ToastTone,
  { icon: typeof Info; iconClass: string }
> = {
  success: { icon: CircleCheck, iconClass: toastStyles.iconSuccess },
  error: { icon: CircleAlert, iconClass: toastStyles.iconError },
  info: { icon: Info, iconClass: toastStyles.iconInfo },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismiss = useCallback((id: string) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));

    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const notify = useCallback(
    (message: string, options: ToastOptions = {}) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const toast: ToastItem = {
        id,
        message,
        tone: options.tone ?? "success",
        title: options.title,
        action: options.action,
      };

      setToasts((previous) => [...previous.slice(-2), toast]);

      timers.current[id] = setTimeout(
        () => dismiss(id),
        options.duration ?? (options.action ? 8000 : 3800),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;

    return () => {
      Object.values(activeTimers).forEach(clearTimeout);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        className={toastStyles.viewport}
        aria-label="Notificaciones"
      >
        {toasts.map((toast) => {
          const toneStyle = TONE_STYLES[toast.tone];
          const Icon = toneStyle.icon;

          return (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className={toastStyles.toast}
            >
              <Icon
                aria-hidden="true"
                size={20}
                strokeWidth={1.6}
                className={cn(toastStyles.icon, toneStyle.iconClass)}
              />
              <div className={toastStyles.content}>
                {toast.title ? (
                  <p className={toastStyles.title}>{toast.title}</p>
                ) : null}
                <p className={toastStyles.message}>{toast.message}</p>
                {toast.action ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.onClick();
                      dismiss(toast.id);
                    }}
                    className={toastStyles.action}
                  >
                    {toast.action.label}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className={toastStyles.close}
                aria-label="Cerrar notificación"
              >
                <X aria-hidden="true" size={16} strokeWidth={1.6} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast debe usarse dentro de <ToastProvider>.");
  }

  return context;
}
