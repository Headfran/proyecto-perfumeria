import Image from "next/image";
import styles from "@/components/ui/BrandLogo.module.scss";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  /** Muestra el emblema dorado (frasco con la A) junto al nombre. */
  showMark?: boolean;
}

const MARK_SIZE = {
  sm: { width: 40, height: 47 },
  md: { width: 48, height: 56 },
  lg: { width: 64, height: 75 },
} as const;

export function BrandLogo({
  className,
  size = "md",
  showTagline = true,
  showMark = true,
}: BrandLogoProps) {
  return (
    <span className={cn(styles.logo, styles[size], className)}>
      {showMark ? (
        <Image
          src="/images/logo-mark.jpg"
          alt=""
          width={MARK_SIZE[size].width}
          height={MARK_SIZE[size].height}
          quality={95}
          className={styles.mark}
        />
      ) : null}
      <span className={styles.text}>
        <span className={styles.name}>{BRAND.name}</span>
        {showTagline ? (
          <span className={styles.tagline}>{BRAND.tagline}</span>
        ) : null}
      </span>
    </span>
  );
}