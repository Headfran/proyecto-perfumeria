"use client";

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { GoldWaves } from "@/components/features/GoldWaves";
import heroStyles from "@/components/features/HeroCarousel.module.scss";
import { MediaImage } from "@/components/ui/MediaImage";
import { useStore } from "@/context/StoreContext";
import {
  getBannerActionHref,
  resolveBannerAction,
  type ResolvedBannerAction,
} from "@/lib/banner-actions";
import type { Banner } from "@/types";
import { cn } from "@/lib/utils";

const AUTOPLAY_INTERVAL_MS = 6000;
const SWIPE_THRESHOLD_PX = 48;

const SLOGAN = "Una tienda creada del amor más grande; hecha para perdurar.";
const SIGNATURE = "AA Parfums";

type Slide =
  | { kind: "brand"; id: string }
  | { kind: "banner"; id: string; banner: Banner };

/**
 * Inicio de la tienda: carrusel a ancho completo sin marco.
 *  1. Primera diapositiva: el logo.
 *  2. Siguientes: la publicidad y ofertas del panel de administración.
 * Debajo van las ondas doradas, el eslogan y el botón para ver el catálogo.
 */
export function HeroCarousel() {
  const { banners, settings, applyCatalogPreset, resetCatalogFilters } =
    useStore();

  const slides: Slide[] = [
    { kind: "brand", id: "brand" },
    ...banners.map((banner): Slide => ({ kind: "banner", id: banner.id, banner })),
  ];
  const count = slides.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const activeIndex = Math.min(currentIndex, count - 1);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);

    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const updateVisibility = () => setIsDocumentHidden(document.hidden);

    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);

    return () =>
      document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  const shouldAutoplay =
    count > 1 &&
    !isHovered &&
    !isKeyboardFocused &&
    !prefersReducedMotion &&
    !isDocumentHidden;

  useEffect(() => {
    if (!shouldAutoplay) {
      return;
    }

    const interval = window.setInterval(() => {
      setCurrentIndex((activeIndex + 1) % count);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [activeIndex, count, shouldAutoplay]);

  const goTo = (index: number) => {
    setCurrentIndex(((index % count) + count) % count);
  };

  const goToNext = () => goTo(activeIndex + 1);
  const goToPrevious = () => goTo(activeIndex - 1);

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);

    if (!target) {
      return;
    }

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  // Las secciones se resuelven en cliente (scroll + filtros); los productos,
  // las redes y los enlaces externos usan su href real. Los productos navegan
  // a su ficha `/producto/<slug>/` sin interceptar el clic.
  const handleBannerCtaClick = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    resolved: ResolvedBannerAction,
  ) => {
    if (resolved.kind === "catalog") {
      event.preventDefault();
      resetCatalogFilters();
      scrollToSection("catalogo");
    } else if (resolved.kind === "catalog-filtered") {
      event.preventDefault();
      applyCatalogPreset(resolved.categoryId, resolved.subcategory);
      scrollToSection("catalogo");
    } else if (resolved.kind === "footer") {
      event.preventDefault();
      scrollToSection("footer");
    } else if (resolved.kind === "product") {
      // La ficha individual es una ruta SSR real; se deja navegar al href.
      return;
    }
  };

  const handleFocus = (event: ReactFocusEvent<HTMLElement>) => {
    const target = event.target;

    if (target instanceof HTMLElement && target.matches(":focus-visible")) {
      setIsKeyboardFocused(true);
    }
  };

  const handleBlur = (event: ReactFocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsKeyboardFocused(false);
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (count < 2) {
      return;
    }

    if (event.key === "ArrowRight") {
      goToNext();
    } else if (event.key === "ArrowLeft") {
      goToPrevious();
    }
  };

  // Deslizar con el dedo (celular y tablet)
  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    swipeStart.current =
      event.pointerType === "mouse"
        ? null
        : { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const start = swipeStart.current;

    swipeStart.current = null;

    if (!start || count < 2) {
      return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) {
        goToNext();
      } else {
        goToPrevious();
      }
    }
  };

  const slideLabel = (slide: Slide, index: number) =>
    slide.kind === "brand" ? "logo" : `oferta ${index}: ${slide.banner.title}`;

  return (
    <section aria-labelledby="hero-title" className={heroStyles.hero}>
      <div
        role="region"
        aria-roledescription="carrusel"
        aria-label="Logo y ofertas destacadas"
        className={heroStyles.carousel}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
      >
        <div
          aria-live={shouldAutoplay ? "off" : "polite"}
          className={heroStyles.frame}
        >
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            const slideClass = cn(
              heroStyles.slide,
              isActive && heroStyles.slideActive,
            );

            if (slide.kind === "brand") {
              return (
                <div
                  key={slide.id}
                  role="group"
                  aria-roledescription="diapositiva"
                  aria-label={`${index + 1} de ${count}`}
                  inert={!isActive}
                  className={cn(slideClass, heroStyles.brandSlide)}
                >
                  <Image
                    src="/images/logo-parfums.jpg"
                    alt="Logo PARFUMS since 2023"
                    width={760}
                    height={977}
                    quality={95}
                    preload
                    className={heroStyles.logo}
                  />
                </div>
              );
            }

            const { banner } = slide;
            const resolvedAction = resolveBannerAction(banner, settings);
            const ctaHref = getBannerActionHref(resolvedAction);
            const showCta = Boolean(banner.buttonText.trim());
            const ctaOpensNewTab =
              resolvedAction.kind === "external" ||
              resolvedAction.kind === "social";
            const hasCaption = Boolean(banner.title.trim()) || showCta;

            return (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="diapositiva"
                aria-label={`${index + 1} de ${count}`}
                inert={!isActive}
                className={cn(slideClass, heroStyles.bannerSlide)}
              >
                <div className={heroStyles.imageLayer}>
                  <MediaImage
                    src={banner.image}
                    alt={banner.title}
                    sizes="100vw"
                    fallbackLabel={banner.title}
                  />
                </div>

                {hasCaption ? (
                  <>
                    <div aria-hidden="true" className={heroStyles.shade} />
                    <div className={heroStyles.caption}>
                      {banner.title.trim() ? (
                        <h2 className={heroStyles.captionTitle}>
                          {banner.title}
                        </h2>
                      ) : null}
                      {banner.subtitle ? (
                        <p className={heroStyles.captionText}>
                          {banner.subtitle}
                        </p>
                      ) : null}
                      {showCta ? (
                        <a
                          href={ctaHref}
                          target={ctaOpensNewTab ? "_blank" : undefined}
                          rel={ctaOpensNewTab ? "noopener noreferrer" : undefined}
                          onClick={(event) =>
                            handleBannerCtaClick(event, resolvedAction)
                          }
                          className={cn(heroStyles.cta, heroStyles.captionCta)}
                        >
                          {banner.buttonText}
                          <ArrowRight aria-hidden="true" size={14} strokeWidth={1.6} />
                        </a>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            );
          })}

          {count > 1 ? (
            <>
              <button
                type="button"
                onClick={goToPrevious}
                aria-label="Diapositiva anterior"
                className={cn(heroStyles.arrowButton, heroStyles.arrowPrev)}
              >
                <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.6} />
              </button>

              <button
                type="button"
                onClick={goToNext}
                aria-label="Siguiente diapositiva"
                className={cn(heroStyles.arrowButton, heroStyles.arrowNext)}
              >
                <ChevronRight aria-hidden="true" size={20} strokeWidth={1.6} />
              </button>

              <div
                role="group"
                aria-label="Seleccionar diapositiva"
                className={heroStyles.dots}
              >
                {slides.map((slide, index) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goTo(index)}
                    aria-label={`Ver ${slideLabel(slide, index)}`}
                    aria-current={index === activeIndex ? "true" : undefined}
                    className={heroStyles.dotButton}
                  >
                    <span
                      className={cn(
                        heroStyles.dotBar,
                        index === activeIndex && heroStyles.dotBarActive,
                      )}
                    />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>

      <GoldWaves />

      <div className={heroStyles.intro}>
        <h1 id="hero-title" className={heroStyles.slogan}>
          {SLOGAN}
        </h1>

        <p className={heroStyles.signature}>
          <span aria-hidden="true" className={heroStyles.signatureLine} />
          {SIGNATURE}
          <span aria-hidden="true" className={heroStyles.signatureLine} />
        </p>

        <p className={heroStyles.lead}>
          <span>Nicho -</span>
          <span aria-hidden="true" className={heroStyles.goldDot} />
          <span> Diseñador -</span>
          <span aria-hidden="true" className={heroStyles.goldDot} />
          <span> Árabes de Lujo</span>
        </p>

        <a href="#catalogo" className={cn(heroStyles.cta, heroStyles.brandCta)}>
          Ver fragancias
        </a>
      </div>
    </section>
  );
}
