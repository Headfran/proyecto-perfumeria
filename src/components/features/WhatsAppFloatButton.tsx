"use client";

import { MessageCircle } from "lucide-react";
import styles from "@/components/features/WhatsAppFloatButton.module.scss";
import { useStore } from "@/context/StoreContext";
import {
  buildWhatsAppContactUrl,
  DEFAULT_WHATSAPP_MESSAGE,
} from "@/lib/whatsapp";

/** Botón redondo dorado fijo abajo a la derecha. Usa el número de Ajustes. */
export function WhatsAppFloatButton() {
  const { settings } = useStore();
  const message = settings.whatsappMessage.trim() || DEFAULT_WHATSAPP_MESSAGE;
  const url = buildWhatsAppContactUrl(settings.whatsappNumber, message);

  if (!url) {
    return null;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      className={styles.button}
    >
      <MessageCircle aria-hidden="true" size={26} strokeWidth={1.6} />
    </a>
  );
}
