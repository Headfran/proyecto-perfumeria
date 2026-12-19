import styles from "@/components/ui/Form.module.scss";
import { cn } from "@/lib/utils";

export const formLabelClasses = styles.label;
export const formHintClasses = styles.hint;
export const formErrorClasses = styles.error;
export const formRequiredMarkClasses = styles.requiredMark;

export function formInputClasses(hasError = false): string {
  return cn(styles.field, hasError && styles.fieldError);
}

export function formTextareaClasses(hasError = false): string {
  return cn(styles.textarea, hasError && styles.fieldError);
}

export function formSelectClasses(hasError = false): string {
  return cn(styles.field, styles.select, hasError && styles.fieldError);
}
