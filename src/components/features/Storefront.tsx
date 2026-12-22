"use client";

import { CartDrawer } from "@/components/features/CartDrawer";
import { Catalog } from "@/components/features/Catalog";
import { GoldWaves } from "@/components/features/GoldWaves";
import { HeroCarousel } from "@/components/features/HeroCarousel";
import { SiteFooter } from "@/components/features/SiteFooter";
import { SiteHeader } from "@/components/features/SiteHeader";
import { WhatsAppFloatButton } from "@/components/features/WhatsAppFloatButton";
import storefrontStyles from "@/components/features/Storefront.module.scss";
import { useStore } from "@/context/StoreContext";

export function Storefront() {
  const { isCartOpen, closeCart } = useStore();

  return (
    <div className={storefrontStyles.page}>
      <SiteHeader />

      <main id="inicio" className={storefrontStyles.main}>
        <HeroCarousel />

        <GoldWaves />

        <Catalog />
      </main>

      <SiteFooter />

      {isCartOpen ? <CartDrawer onClose={closeCart} /> : null}

      <WhatsAppFloatButton />
    </div>
  );
}