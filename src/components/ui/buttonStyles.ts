import styles from "@/components/ui/Button.module.scss";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "gold"
  | "outline"
  | "quiet"
  | "ghost"
  | "ghostDanger"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg" | "cta" | "icon" | "iconSm";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  gold: styles.gold,
  outline: styles.outline,
  quiet: styles.quiet,
  ghost: styles.ghost,
  ghostDanger: styles.ghostDanger,
  danger: styles.danger,
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: styles.sm,
  md: styles.md,
  lg: styles.lg,
  cta: styles.cta,
  icon: styles.icon,
  iconSm: styles.iconSm,
};

export function buttonClasses(
  variant: ButtonVariant = "gold",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(styles.button, VARIANT_CLASSES[variant], SIZE_CLASSES[size], className);
}
