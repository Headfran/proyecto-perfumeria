import styles from "@/components/ui/BrandLogo.module.scss";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export function BrandLogo({
  className,
  size = "md",
  showTagline = true,
}: BrandLogoProps) {
  return (
    <span className={cn(styles.logo, styles[size], className)}>
      <span className={styles.name}>{BRAND.name}</span>
      {showTagline ? <span className={styles.tagline}>{BRAND.tagline}</span> : null}
    </span>
  );
}
