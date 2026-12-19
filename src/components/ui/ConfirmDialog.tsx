"use client";

import { useId } from "react";
import { TriangleAlert } from "lucide-react";
import confirmStyles from "@/components/ui/ConfirmDialog.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { LuxeDialog } from "@/components/ui/LuxeDialog";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Eliminar",
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
  danger = true,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <LuxeDialog
      onClose={onCancel}
      size="sm"
      labelledBy={titleId}
      describedBy={descriptionId}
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

        <div className={confirmStyles.actions}>
          <button
            type="button"
            data-autofocus
            onClick={onCancel}
            className={buttonClasses("quiet", "md")}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={buttonClasses(danger ? "danger" : "gold", "md")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </LuxeDialog>
  );
}
