"use client";

import {
  useEffect,
  useState,
  type FocusEvent as ReactFocusEvent,
} from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import heroStyles from "@/components/features/HeroCarousel.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useStore } from "@/context/StoreContext";
import { isExternalHref, isSafeHref } from "@/lib/link";
import { cn } from "@/lib/utils";

const AUTOPLAY_INTERVAL_MS = 5000;

export function HeroCarousel() {
  const { banners } = useStore();
  const count = banners.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);

  const activeIndex = count > 0 ? Math.min(currentIndex, count - 1) : 0;
  const activeBanner = banners[activeIndex];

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
    if (count === 0) {
      return;
    }

    setCurrentIndex(((index % count) + count) % count);
  };

  const goToNext = () => {
    if (count > 0) {
      goTo(activeIndex + 1);
    }
  };

  const goToPrevious = () => {
    if (count > 0) {
      goTo(activeIndex - 1);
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

  if (!activeBanner) {
    return (
      <section className={heroStyles.fallback}>
        <div aria-hidden="true" className={heroStyles.fallbackAmbient} />
        <div aria-hidden="true" className={heroStyles.fallbackPattern} />
        <div aria-hidden="true" className={heroStyles.fallbackGlow} />
        <div className={heroStyles.fallbackContentWrap}>
          <div className={heroStyles.slide}>
            <div className={heroStyles.eyebrowRow}>
              <span aria-hidden="true" className={heroStyles.eyebrowLine} />
              <span className={heroStyles.eyebrowText}>
                Perfumería de autor
              </span>
            </div>
            <h1 className={heroStyles.title}>El arte de lo esencial</h1>
            <p className={heroStyles.subtitle}>
              Una selección íntima de fragancias creadas para permanecer.
              Descubre la colección y encuentra tu próxima obsesión.
            </p>
            <div className={heroStyles.ctaWrap}>
              <a
                href="#catalogo"
                className={cn(buttonClasses("gold", "lg"), heroStyles.cta)}
              >
                Explorar la colección
                <ArrowRight aria-hidden="true" size={16} strokeWidth={1.6} />
              </a>
            </div>
          </div>
        </div>
        <div aria-hidden="true" className={heroStyles.fallbackMark}>
          <BrandLogo size="lg" showTagline={false} />
        </div>
      </section>
    );
  }

  const ctaHref = activeBanner.link.trim();
  const showCta =
    Boolean(activeBanner.buttonText.trim()) &&
    ctaHref.length > 0 &&
    isSafeHref(ctaHref);
  const ctaIsExternal = isExternalHref(ctaHref);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Colecciones destacadas"
      className={heroStyles.hero}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <div className={heroStyles.stage}>
        {banners.map((banner, index) => (
          <div
            key={banner.id}
            aria-hidden="true"
            className={cn(
              heroStyles.imageLayer,
              index === activeIndex && heroStyles.imageLayerActive,
            )}
          >
            <MediaImage
              src={banner.image}
              alt=""
              sizes="100vw"
              preload={index === 0}
              fallbackLabel={banner.title}
            />
          </div>
        ))}

        <div aria-hidden="true" className={heroStyles.shade} />

        <div className={heroStyles.contentWrap}>
          <div
            key={activeBanner.id}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${activeIndex + 1} de ${count}`}
            aria-live={shouldAutoplay ? "off" : "polite"}
            className={heroStyles.slide}
          >
            <div className={heroStyles.eyebrowRow}>
              <span aria-hidden="true" className={heroStyles.eyebrowLine} />
              <span className={heroStyles.eyebrowText}>
                Selección de autor
              </span>
            </div>
            <h1 className={heroStyles.title}>{activeBanner.title}</h1>
            {activeBanner.subtitle ? (
              <p className={heroStyles.subtitle}>{activeBanner.subtitle}</p>
            ) : null}

            {showCta ? (
              <div className={heroStyles.ctaWrap}>
                <a
                  href={ctaHref}
                  target={ctaIsExternal ? "_blank" : undefined}
                  rel={ctaIsExternal ? "noreferrer noopener" : undefined}
                  className={cn(buttonClasses("gold", "lg"), heroStyles.cta)}
                >
                  {activeBanner.buttonText}
                  <ArrowRight aria-hidden="true" size={16} strokeWidth={1.6} />
                </a>
              </div>
            ) : null}
          </div>
        </div>

        {count > 1 ? (
          <div className={heroStyles.controls}>
            <div className={heroStyles.controlsInner}>
              <div className={heroStyles.dotsGroup}>
                <div
                  role="group"
                  aria-label="Seleccionar banner"
                  className={heroStyles.dots}
                >
                  {banners.map((banner, index) => (
                    <button
                      key={banner.id}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-label={`Ver banner ${index + 1}: ${banner.title}`}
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
                <span className={heroStyles.count}>
                  {String(activeIndex + 1).padStart(2, "0")}{" "}
                  <span className={heroStyles.countDivider}>/</span>{" "}
                  {String(count).padStart(2, "0")}
                </span>
              </div>

              <div className={heroStyles.arrows}>
                <button
                  type="button"
                  onClick={goToPrevious}
                  aria-label="Banner anterior"
                  className={heroStyles.arrowButton}
                >
                  <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={goToNext}
                  aria-label="Banner siguiente"
                  className={heroStyles.arrowButton}
                >
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
