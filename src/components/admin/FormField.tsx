import type { ReactNode } from "react";
import {
  formErrorClasses,
  formHintClasses,
  formLabelClasses,
  formRequiredMarkClasses,
} from "@/components/ui/formStyles";

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  className,
  children,
}: FormFieldProps) {
  const descriptionId = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className={formLabelClasses}>
        {label}
        {required ? (
          <span aria-hidden="true" className={formRequiredMarkClasses}>
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={descriptionId} role="alert" className={formErrorClasses}>
          {error}
        </p>
      ) : hint ? (
        <p id={descriptionId} className={formHintClasses}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function getFieldDescriptionId(
  id: string,
  error?: string,
  hint?: string,
): string | undefined {
  if (error) {
    return `${id}-error`;
  }

  return hint ? `${id}-hint` : undefined;
}
