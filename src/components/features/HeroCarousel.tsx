"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import heroStyles from "@/components/features/HeroCarousel.module.scss";
import { useStore } from "@/context/StoreContext";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 5000;

function StaticHero() {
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

/**
 * Carrusel principal alimentado por los banners activos de PostgreSQL,
 * ordenados por sort_order. Si no hay ninguno activo se muestra el hero
 * editorial con el logo de la marca.
 */
export function HeroCarousel() {
  const { banners } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const slideCount = banners.length;
  const activeIndexSafe = slideCount > 0 ? activeIndex % slideCount : 0;
  const activeBanner = banners[activeIndexSafe];

  useEffect(() => {
    if (slideCount < 2 || isPaused) {
      return;
    }

    const timer = window.setInterval(() => {
      // Respeta a quien prefiere movimiento reducido.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      setActiveIndex((current) => (current + 1) % slideCount);
    }, AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [slideCount, isPaused]);

  if (!activeBanner) {
    return <StaticHero />;
  }

  const goTo = (index: number) => {
    const next = ((index % slideCount) + slideCount) % slideCount;
    setActiveIndex(next);
  };

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Campañas destacadas"
      className={cn(heroStyles.hero, heroStyles.carouselHero)}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget as Node | null)
        ) {
          setIsPaused(false);
        }
      }}
    >
      <div aria-hidden="true" className={heroStyles.slideMedia}>
        {banners.map((banner, index) => (
          <div
            key={banner.id}
            className={cn(
              heroStyles.slideImageWrap,
              index === activeIndexSafe && heroStyles.slideImageActive,
            )}
          >
            <Image
              src={banner.image}
              alt=""
              fill
              sizes="100vw"
              preload={index === 0}
              className={heroStyles.slideImage}
            />
          </div>
        ))}
        <div className={heroStyles.slideShade} />
      </div>

      <div className={heroStyles.carouselContent}>
        <p className={heroStyles.carouselEyebrow}>
          Colección {BRAND.name} · Since 2023
        </p>
        <h1 id="hero-title" className={heroStyles.carouselTitle}>
          {activeBanner.title}
        </h1>
        {activeBanner.subtitle ? (
          <p className={heroStyles.carouselLead}>{activeBanner.subtitle}</p>
        ) : null}
        {activeBanner.buttonText && activeBanner.link ? (
          <a href={activeBanner.link} className={heroStyles.cta}>
            {activeBanner.buttonText}
          </a>
        ) : null}

        {slideCount > 1 ? (
          <div className={heroStyles.carouselControls}>
            <button
              type="button"
              onClick={() => goTo(activeIndexSafe - 1)}
              aria-label="Banner anterior"
              title="Banner anterior"
              className={heroStyles.carouselArrow}
            >
              <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.6} />
            </button>

            <div className={heroStyles.dots}>
              {banners.map((banner, index) => (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Ir al banner ${index + 1}: ${banner.title}`}
                  aria-current={
                    index === activeIndexSafe ? "true" : undefined
                  }
                  title={banner.title}
                  className={cn(
                    heroStyles.dot,
                    index === activeIndexSafe && heroStyles.dotActive,
                  )}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => goTo(activeIndexSafe + 1)}
              aria-label="Banner siguiente"
              title="Banner siguiente"
              className={heroStyles.carouselArrow}
            >
              <ChevronRight aria-hidden="true" size={18} strokeWidth={1.6} />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
