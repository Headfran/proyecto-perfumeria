"use client";

import { MessageCircle } from "lucide-react";
import styles from "@/components/features/WhatsAppFloatButton.module.scss";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppContactUrl } from "@/lib/whatsapp";
import { BRAND } from "@/lib/brand";

const GREETING = `Hola ${BRAND.name}, quisiera asesoría para elegir una fragancia.`;

/** Botón redondo dorado fijo abajo a la derecha. Usa el número de Ajustes. */
export function WhatsAppFloatButton() {
  const { settings } = useStore();
  const base = buildWhatsAppContactUrl(settings.whatsappNumber);

  if (!base) {
    return null;
  }

  return (
    <a
      href={`${base}?text=${encodeURIComponent(GREETING)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      className={styles.button}
    >
      <MessageCircle aria-hidden="true" size={26} strokeWidth={1.6} />
    </a>
  );
}
