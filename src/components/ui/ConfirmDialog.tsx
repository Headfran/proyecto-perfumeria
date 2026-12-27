"use client";

import { useId } from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import confirmStyles from "@/components/ui/ConfirmDialog.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { LuxeDialog } from "@/components/ui/LuxeDialog";
import { cn } from "@/lib/utils";

interface ConfirmDialogAction {
  label: string;
  onClick: () => void;
}

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
  /** Mientras es true se bloquean cierres y botones para evitar dobles envíos. */
  isConfirming?: boolean;
  /** Texto del botón de confirmación mientras la acción está en curso. */
  confirmingLabel?: string;
  /** Error mostrado dentro del diálogo (los toasts quedan tras su capa superior). */
  errorMessage?: string | null;
  /** Acción opcional para recuperarse de un error (reintentar o recargar). */
  errorAction?: ConfirmDialogAction | null;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Eliminar",
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
  danger = true,
  isConfirming = false,
  confirmingLabel,
  errorMessage,
  errorAction,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const handleClose = () => {
    if (!isConfirming) {
      onCancel();
    }
  };

  return (
    <LuxeDialog
      onClose={handleClose}
      size="sm"
      labelledBy={titleId}
      describedBy={errorMessage ? `${descriptionId} ${errorId}` : descriptionId}
    >
      <div className={confirmStyles.content}>
        <div className={confirmStyles.row}>
          <div
            className={cn(
              confirmStyles.iconWrap,
              danger && confirmStyles.iconWrapDanger,
            )}
          >
            <TriangleAlert
              aria-hidden="true"
              size={20}
              strokeWidth={1.5}
            />
          </div>
          <div className={confirmStyles.copy}>
            <h2 id={titleId} className={confirmStyles.title}>
              {title}
            </h2>
            <p id={descriptionId} className={confirmStyles.description}>
              {description}
            </p>
          </div>
        </div>

        {errorMessage ? (
          <div
            id={errorId}
            role="alert"
            className={confirmStyles.errorBox}
          >
            <p className={confirmStyles.errorText}>{errorMessage}</p>
            {errorAction ? (
              <button
                type="button"
                onClick={errorAction.onClick}
                className={buttonClasses("outline", "sm")}
              >
                {errorAction.label}
              </button>
            ) : null}
          </div>
        ) : null}

        <div
          aria-busy={isConfirming}
          className={confirmStyles.actions}
        >
          <button
            type="button"
            data-autofocus
            onClick={handleClose}
            disabled={isConfirming}
            className={buttonClasses("quiet", "md")}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming}
            className={buttonClasses(danger ? "danger" : "gold", "md")}
          >
            {isConfirming ? (
              <>
                <Loader2
                  aria-hidden="true"
                  size={16}
                  strokeWidth={1.6}
                  className={confirmStyles.spin}
                />
                {confirmingLabel ?? `${confirmLabel}...`}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </LuxeDialog>
  );
}
