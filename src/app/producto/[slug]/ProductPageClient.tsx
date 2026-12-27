"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import pageStyles from "./producto.module.scss";
import { CartDrawer } from "@/components/features/CartDrawer";
import { ProductDetailContent } from "@/components/features/ProductDetailContent";
import { useStore } from "@/context/StoreContext";
import type { Product } from "@/types";

interface ProductPageClientProps {
  product: Product;
  similarProducts: Product[];
}

export function ProductPageClient({
  product,
  similarProducts,
}: ProductPageClientProps) {
  const { isCartOpen, closeCart } = useStore();

  return (
    <main className={pageStyles.page}>
      <div className={pageStyles.container}>
        <Link href="/" className={pageStyles.backLink}>
          <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.6} />
          Volver al catálogo
        </Link>

        <article className={pageStyles.detail}>
          <ProductDetailContent
            product={product}
            variant="page"
            initialSimilarProducts={similarProducts}
          />
        </article>
      </div>

      {isCartOpen ? <CartDrawer onClose={closeCart} /> : null}
    </main>
  );
}
