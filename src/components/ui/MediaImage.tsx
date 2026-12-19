import Image from "next/image";
import styles from "@/components/ui/MediaImage.module.scss";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

interface MediaImageProps {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  preload?: boolean;
  fallbackLabel?: string;
}

/**
 * Imagen con fallback editorial. Se usa con `fill`, por lo que el contenedor
 * debe tener una altura definida y `position: relative`.
 */
export function MediaImage({
  src,
  alt,
  sizes = "100vw",
  className,
  preload = false,
  fallbackLabel = "Imagen próximamente",
}: MediaImageProps) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={styles.fallback}
      >
        <span className={styles.fallbackMark}>{BRAND.name.charAt(0)}</span>
        <span className={styles.fallbackLabel}>{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      fetchPriority={preload ? "high" : undefined}
      className={cn(styles.image, className)}
    />
  );
}
