"use client";

import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import dialogStyles from "@/components/ui/LuxeDialog.module.scss";
import { cn } from "@/lib/utils";

type DialogVariant = "modal" | "drawer";
type DialogSize = "sm" | "md" | "lg" | "xl";

interface LuxeDialogProps {
  children: ReactNode;
  onClose: () => void;
  variant?: DialogVariant;
  size?: DialogSize;
  labelledBy?: string;
  describedBy?: string;
  className?: string;
}

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: dialogStyles.sm,
  md: dialogStyles.md,
  lg: dialogStyles.lg,
  xl: dialogStyles.xl,
};

/**
 * Envoltorio de `<dialog>` nativo:
 * - usa la capa superior del navegador (showModal) para bloquear el fondo;
 * - atrapa el foco y cierra con Escape;
 * - cierra al hacer clic fuera del panel.
 *
 * Se monta solo cuando debe mostrarse (el padre controla el estado).
 */
export function LuxeDialog({
  children,
  onClose,
  variant = "modal",
  size = "md",
  labelledBy,
  describedBy,
  className,
}: LuxeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    const previousActiveElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;

    if (!dialog.open) {
      dialog.showModal();
    }

    document.body.style.overflow = "hidden";

    const focusTarget =
      dialog.querySelector<HTMLElement>("[data-autofocus]") ?? dialog;
    focusTarget.focus({ preventScroll: true });

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow = previousOverflow;
      previousActiveElement?.focus({ preventScroll: true });
    };
  }, []);

  const handleBackdropClick = (
    event: ReactMouseEvent<HTMLDialogElement>,
  ) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={cn(
        dialogStyles.dialog,
        variant === "modal" ? dialogStyles.modal : dialogStyles.drawer,
        SIZE_CLASSES[size],
        className,
      )}
    >
      {children}
    </dialog>
  );
}
