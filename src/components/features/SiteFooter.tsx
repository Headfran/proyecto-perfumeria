"use client";

import Link from "next/link";
import {
  Camera,
  LockKeyhole,
  MessageCircle,
  Music2,
} from "lucide-react";
import footerStyles from "@/components/features/SiteFooter.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/context/StoreContext";
import { BRAND } from "@/lib/brand";
import { normalizeExternalUrl } from "@/lib/link";
import {
  buildWhatsAppContactUrl,
  DEFAULT_WHATSAPP_MESSAGE,
  isValidWhatsAppNumber,
} from "@/lib/whatsapp";

export function SiteFooter() {
  const { settings } = useStore();
  const instagramUrl = normalizeExternalUrl(settings.instagramUrl);
  const tiktokUrl = normalizeExternalUrl(settings.tiktokUrl);
  const whatsappUrl = buildWhatsAppContactUrl(
    settings.whatsappNumber,
    settings.whatsappMessage.trim() || DEFAULT_WHATSAPP_MESSAGE,
  );
  const year = new Date().getFullYear();

  const socialLinks = [
    instagramUrl
      ? {
          label: "Instagram de AURUM",
          href: instagramUrl,
          icon: Camera,
        }
      : null,
    tiktokUrl
      ? {
          label: "TikTok de AURUM",
          href: tiktokUrl,
          icon: Music2,
        }
      : null,
    whatsappUrl
      ? {
          label: "WhatsApp de AURUM",
          href: whatsappUrl,
          icon: MessageCircle,
        }
      : null,
  ].filter((social): social is NonNullable<typeof social> => social !== null);

  return (
    <footer id="footer" className={footerStyles.footer}>
      <div aria-hidden="true" className={footerStyles.ambient} />

      <div className={footerStyles.inner}>
        <div className={footerStyles.grid}>
          <div>
            <Link
              href="/"
              aria-label="AURUM, ir al inicio"
              className={footerStyles.brandLink}
            >
              <BrandLogo size="md" />
            </Link>
            <p className={footerStyles.description}>
              Una casa dedicada al arte de la perfumería. Seleccionamos
              fragancias que dicen algo de quien las lleva y las acompañamos
              con una atención cercana.
            </p>
            <div className={footerStyles.taglineRow}>
              <span aria-hidden="true" className={footerStyles.taglineRule} />
              <span className={footerStyles.taglineText}>
                Atención personalizada
              </span>
            </div>
          </div>

          <nav aria-label="Explorar">
            <p className={footerStyles.columnTitle}>Explorar</p>
            <ul className={footerStyles.navList}>
              <li>
                <Link href="/" className={footerStyles.navLink}>
                  Inicio
                </Link>
              </li>
              <li>
                <a href="#catalogo" className={footerStyles.navLink}>
                  La colección
                </a>
              </li>
              {whatsappUrl ? (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={footerStyles.navLink}
                  >
                    Pedidos por WhatsApp
                  </a>
                </li>
              ) : null}
            </ul>
          </nav>

          <div>
            <p className={footerStyles.columnTitle}>Síguenos</p>
            <div className={footerStyles.socials}>
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={label}
                  className={footerStyles.socialLink}
                >
                  <Icon aria-hidden="true" size={17} strokeWidth={1.5} />
                </a>
              ))}
            </div>

            <p className={footerStyles.socialCopy}>
              ¿No sabes cuál elegir? Escríbenos y te ayudamos a encontrar tu
              próxima fragancia.
            </p>

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer noopener"
                className={footerStyles.contactLink}
              >
                <MessageCircle
                  aria-hidden="true"
                  size={16}
                  strokeWidth={1.5}
                />
                Iniciar conversación
              </a>
            ) : null}

            {!isValidWhatsAppNumber(settings.whatsappNumber) ? (
              <p className={footerStyles.configNotice}>
                Configura el WhatsApp del negocio desde el panel.
              </p>
            ) : null}
          </div>
        </div>

        <div className={footerStyles.bottom}>
          <p className={footerStyles.copyright}>
            © <span suppressHydrationWarning>{year}</span> {BRAND.legalName}.
            Todos los derechos reservados.
          </p>
          <Link href="/admin" className={footerStyles.adminLink}>
            <LockKeyhole
              aria-hidden="true"
              size={14}
              strokeWidth={1.5}
            />
            Acceso privado
          </Link>
        </div>
      </div>
    </footer>
  );
}
