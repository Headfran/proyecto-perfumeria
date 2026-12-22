import Image from "next/image";
import heroStyles from "@/components/features/HeroCarousel.module.scss";

/**
 * Inicio de la tienda: logo centrado sobre fondo con resplandor dorado.
 * Mantiene el nombre HeroCarousel para no tocar Storefront.tsx.
 */
export function HeroCarousel() {
  return (
    <section aria-labelledby="hero-title" className={heroStyles.hero}>
      <Image
        src="/images/logo-parfums.jpg"
        alt="Logo PARFUMS since 2023"
        width={760}
        height={977}
        quality={95}
        preload
        className={heroStyles.logo}
      />

      <h1 id="hero-title" className={heroStyles.title}>
        El rastro que queda cuando ya te has ido
      </h1>

      <p className={heroStyles.lead}>
        Perfumería de inspiración árabe y francesa. Elige tu fragancia y haz el
        pedido directamente por WhatsApp.
      </p>

      <a href="#catalogo" className={heroStyles.cta}>
        Ver fragancias
      </a>
    </section>
  );
}