"use server";

import { ActionError, actionFailure } from "@/lib/action-result";
import { getSession } from "@/lib/auth";
import { withDb } from "@/lib/db";
import { normalizeExternalUrl } from "@/lib/link";
import { revalidateStorefrontAndAdmin } from "@/lib/revalidate";
import {
  isValidWhatsAppNumber,
  normalizeWhatsAppNumber,
} from "@/lib/whatsapp";
import {
  CURRENCIES,
  type ActionResult,
  type Currency,
  type StoreSettings,
} from "@/types";

const UNAUTHORIZED_MESSAGE =
  "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.";

interface SettingsRow {
  currency: string;
  exchange_rate: number;
  whatsapp_number: string;
  instagram_url: string;
  tiktok_url: string;
  facebook_url: string;
}

function mapSettingsRow(row: SettingsRow): StoreSettings {
  return {
    currency: row.currency === "EUR" ? "EUR" : "USD",
    exchangeRate: Number(row.exchange_rate),
    whatsappNumber: row.whatsapp_number,
    instagramUrl: row.instagram_url,
    tiktokUrl: row.tiktok_url,
    facebookUrl: row.facebook_url,
  };
}

function normalizeSettingsInput(input: StoreSettings): StoreSettings {
  if (!input || typeof input !== "object") {
    throw new ActionError("La configuración no es válida.");
  }

  if (!CURRENCIES.includes(input.currency as Currency)) {
    throw new ActionError(
      "La moneda base debe ser USD o EUR.",
      "currency",
    );
  }

  const exchangeRate = Math.round(Number(input.exchangeRate) * 100) / 100;

  if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
    throw new ActionError("Ingresa una tasa mayor que 0.", "exchangeRate");
  }

  const whatsappNumber = normalizeWhatsAppNumber(
    typeof input.whatsappNumber === "string" ? input.whatsappNumber : "",
  );

  if (!isValidWhatsAppNumber(whatsappNumber)) {
    throw new ActionError(
      "Ingresa un número con código de país (entre 10 y 15 dígitos).",
      "whatsappNumber",
    );
  }

  const rawInstagram =
    typeof input.instagramUrl === "string" ? input.instagramUrl.trim() : "";
  const instagramUrl = normalizeExternalUrl(rawInstagram);

  if (rawInstagram && !instagramUrl) {
    throw new ActionError(
      "Ingresa una URL válida que empiece por http:// o https://.",
      "instagramUrl",
    );
  }

  const rawTiktok =
    typeof input.tiktokUrl === "string" ? input.tiktokUrl.trim() : "";
  const tiktokUrl = normalizeExternalUrl(rawTiktok);

  if (rawTiktok && !tiktokUrl) {
    throw new ActionError(
      "Ingresa una URL válida que empiece por http:// o https://.",
      "tiktokUrl",
    );
  }

  const rawFacebook =
    typeof input.facebookUrl === "string" ? input.facebookUrl.trim() : "";
  const facebookUrl = normalizeExternalUrl(rawFacebook);

  if (rawFacebook && !facebookUrl) {
    throw new ActionError(
      "Ingresa una URL válida que empiece por http:// o https://.",
      "facebookUrl",
    );
  }

  return {
    currency: input.currency,
    exchangeRate,
    whatsappNumber,
    instagramUrl,
    tiktokUrl,
    facebookUrl,
  };
}

/** Actualiza la única fila de store_settings (id = 1). */
export async function saveSettingsAction(
  input: StoreSettings,
): Promise<ActionResult<StoreSettings>> {
  const session = await getSession();

  if (!session) {
    return { ok: false, message: UNAUTHORIZED_MESSAGE };
  }

  let settings: StoreSettings;

  try {
    settings = normalizeSettingsInput(input);
  } catch (error) {
    return actionFailure(error, "No se pudo guardar la configuración.");
  }

  try {
    const saved = await withDb(async (client) => {
      const result = await client.query<SettingsRow>(
        `INSERT INTO store_settings
           (id, currency, exchange_rate, whatsapp_number, instagram_url,
            tiktok_url, facebook_url)
         VALUES (1, $1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE
           SET currency = EXCLUDED.currency,
               exchange_rate = EXCLUDED.exchange_rate,
               whatsapp_number = EXCLUDED.whatsapp_number,
               instagram_url = EXCLUDED.instagram_url,
               tiktok_url = EXCLUDED.tiktok_url,
               facebook_url = EXCLUDED.facebook_url
         RETURNING currency, exchange_rate::float8 AS exchange_rate,
                   whatsapp_number, instagram_url, tiktok_url, facebook_url`,
        [
          settings.currency,
          settings.exchangeRate,
          settings.whatsappNumber,
          settings.instagramUrl,
          settings.tiktokUrl,
          settings.facebookUrl,
        ],
      );

      return mapSettingsRow(result.rows[0]);
    });

    revalidateStorefrontAndAdmin();

    return {
      ok: true,
      data: saved,
      message: "Configuración actualizada. Los precios en Bs ya se recalcularon.",
    };
  } catch (error) {
    return actionFailure(error, "No se pudo guardar la configuración.");
  }
}
