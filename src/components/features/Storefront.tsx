"use client";

import { Diamond } from "lucide-react";
import { CartDrawer } from "@/components/features/CartDrawer";
import { Catalog } from "@/components/features/Catalog";
import { HeroCarousel } from "@/components/features/HeroCarousel";
import { SiteFooter } from "@/components/features/SiteFooter";
import { SiteHeader } from "@/components/features/SiteHeader";
import { WhatsAppFloatButton } from "@/components/features/WhatsAppFloatButton";
import storefrontStyles from "@/components/features/Storefront.module.scss";
import { useStore } from "@/context/StoreContext";

const SERVICE_PROMISES = [
  "Curaduría de autor",
  "Atención personalizada",
  "Pedidos por WhatsApp",
];

export function Storefront() {
  const { isCartOpen, closeCart } = useStore();

  return (
    <div className={storefrontStyles.page}>
      <SiteHeader />

      <main id="inicio" className={storefrontStyles.main}>
        <HeroCarousel />

        <div className={storefrontStyles.serviceStrip}>
          <div className={storefrontStyles.serviceInner}>
            {SERVICE_PROMISES.map((promise, index) => (
              <span key={promise} className={storefrontStyles.serviceItem}>
                {index > 0 ? (
                  <Diamond
                    aria-hidden="true"
                    size={6}
                    strokeWidth={1}
                    className={storefrontStyles.serviceDiamond}
                  />
                ) : null}
                {promise}
              </span>
            ))}
          </div>
        </div>

        <Catalog />
      </main>

      <SiteFooter />

      {isCartOpen ? <CartDrawer onClose={closeCart} /> : null}

      <WhatsAppFloatButton />
    </div>
  );
}