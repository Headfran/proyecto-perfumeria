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
          width={240}
          height={280}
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