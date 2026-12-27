"use client";

import { useId } from "react";
import { X } from "lucide-react";
import { ProductDetailContent } from "@/components/features/ProductDetailContent";
import modalStyles from "@/components/features/ProductModal.module.scss";
import { LuxeDialog } from "@/components/ui/LuxeDialog";
import type { Product } from "@/types";

interface ProductModalProps {
  product: Product;
  onClose: () => void;
  /** Abre otra fragancia desde la sección "Fragancias similares". */
  onSelectProduct?: (productId: string) => void;
}

export function ProductModal({
  product,
  onClose,
  onSelectProduct,
}: ProductModalProps) {
  const titleId = useId();

  return (
    <LuxeDialog onClose={onClose} size="lg" labelledBy={titleId}>
      <button
        type="button"
        data-autofocus
        onClick={onClose}
        aria-label="Cerrar detalles del producto"
        className={modalStyles.closeButton}
      >
        <X aria-hidden="true" size={16} strokeWidth={1.5} />
      </button>

      <ProductDetailContent
        product={product}
        variant="modal"
        titleId={titleId}
        onAddedToCart={onClose}
        onSelectProduct={onSelectProduct}
      />
    </LuxeDialog>
  );
}
