"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CircleDollarSign,
  MessageCircle,
  RefreshCw,
  Save,
} from "lucide-react";
import { saveSettingsAction } from "@/actions/settings";
import {
  FormField,
  getFieldDescriptionId,
} from "@/components/admin/FormField";
import settingsStyles from "@/components/admin/SettingsPanel.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import {
  formInputClasses,
  formTextareaClasses,
} from "@/components/ui/formStyles";
import { useToast } from "@/components/ui/Toast";
import {
  describeActionResultFailure,
  describeClientError,
} from "@/lib/client-errors";
import {
  CURRENCY_SYMBOLS,
  exchangeRateToCents,
  formatBaseAmount,
  formatBsAmount,
  formatExchangeRate,
  formatExchangeRateCents,
  getCurrencyName,
  getRateLabel,
  parseExchangeRateCentsInput,
  toBs,
} from "@/lib/currency";
import { normalizeExternalUrl } from "@/lib/link";
import {
  DEFAULT_WHATSAPP_MESSAGE,
  DEFAULT_WHATSAPP_ORDER_MESSAGE,
  DEFAULT_WHATSAPP_PRODUCT_MESSAGE,
  isValidWhatsAppNumber,
  normalizeWhatsAppNumber,
  WHATSAPP_MESSAGE_MAX_LENGTH,
} from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { Currency, Product, StoreSettings } from "@/types";

interface SettingsFormState {
  currency: Currency;
  whatsappNumber: string;
  whatsappMessage: string;
  whatsappProductMessage: string;
  whatsappOrderMessage: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
}

type SettingsField =
  | "exchangeRate"
  | "whatsappNumber"
  | "whatsappMessage"
  | "whatsappProductMessage"
  | "whatsappOrderMessage"
  | "instagramUrl"
  | "tiktokUrl"
  | "facebookUrl";

type SettingsErrors = Partial<Record<SettingsField, string>>;

const FIELD_ORDER: SettingsField[] = [
  "exchangeRate",
  "whatsappNumber",
  "whatsappMessage",
  "whatsappProductMessage",
  "whatsappOrderMessage",
  "instagramUrl",
  "tiktokUrl",
  "facebookUrl",
];

const FIELD_IDS: Record<SettingsField, string> = {
  exchangeRate: "settings-rate",
  whatsappNumber: "settings-whatsapp",
  whatsappMessage: "settings-whatsapp-message",
  whatsappProductMessage: "settings-whatsapp-product-message",
  whatsappOrderMessage: "settings-whatsapp-order-message",
  instagramUrl: "settings-instagram",
  tiktokUrl: "settings-tiktok",
  facebookUrl: "settings-facebook",
};

interface SettingsPanelProps {
  settings: StoreSettings;
  products: Product[];
}

export function SettingsPanel({ settings, products }: SettingsPanelProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const rateInputRef = useRef<HTMLInputElement>(null);
  const [rateCents, setRateCents] = useState(() =>
    exchangeRateToCents(settings.exchangeRate),
  );
  const [form, setForm] = useState<SettingsFormState>({
    currency: settings.currency,
    whatsappNumber: settings.whatsappNumber,
    whatsappMessage: settings.whatsappMessage,
    whatsappProductMessage: settings.whatsappProductMessage,
    whatsappOrderMessage: settings.whatsappOrderMessage,
    instagramUrl: settings.instagramUrl,
    tiktokUrl: settings.tiktokUrl,
    facebookUrl: settings.facebookUrl,
  });

  const updateField = <Key extends keyof SettingsFormState>(
    field: Key,
    value: SettingsFormState[Key],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    if (field !== "currency") {
      setErrors((previous) => ({
        ...previous,
        [field as SettingsField]: undefined,
      }));
    }
  };

  useEffect(() => {
    const input = rateInputRef.current;

    if (!input || document.activeElement !== input) {
      return;
    }

    const end = input.value.length;
    input.setSelectionRange(end, end);
  }, [rateCents]);

  const clearRateError = () => {
    setErrors((previous) =>
      previous.exchangeRate
        ? { ...previous, exchangeRate: undefined }
        : previous,
    );
  };

  const handleRateChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRateCents(parseExchangeRateCentsInput(event.target.value));
    clearRateError();
  };

  const handleRatePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text");

    if (!/\d/.test(pasted)) {
      return;
    }

    setRateCents(parseExchangeRateCentsInput(pasted));
    clearRateError();
  };

  const parsedRate = rateCents / 100;
  const previewRate =
    Number.isFinite(parsedRate) && parsedRate > 0
      ? Math.round(parsedRate * 100) / 100
      : settings.exchangeRate;
  const exampleProduct = products[0];
  const exampleAmount = exampleProduct?.price ?? 100;
  const exampleLabel = exampleProduct
    ? `${exampleProduct.brand} ${exampleProduct.name}`
    : "un perfume de referencia";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    const nextErrors: SettingsErrors = {};

    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      nextErrors.exchangeRate = "Ingresa una tasa mayor que 0.";
    }

    const whatsappNumber = normalizeWhatsAppNumber(form.whatsappNumber);

    if (!isValidWhatsAppNumber(whatsappNumber)) {
      nextErrors.whatsappNumber =
        "Ingresa un número con código de país (entre 10 y 15 dígitos).";
    }

    const whatsappMessage = form.whatsappMessage.trim();
    const whatsappProductMessage = form.whatsappProductMessage.trim();
    const whatsappOrderMessage = form.whatsappOrderMessage.trim();

    if (whatsappMessage.length > WHATSAPP_MESSAGE_MAX_LENGTH) {
      nextErrors.whatsappMessage = `El mensaje no puede superar los ${WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`;
    }

    if (whatsappProductMessage.length > WHATSAPP_MESSAGE_MAX_LENGTH) {
      nextErrors.whatsappProductMessage = `El mensaje no puede superar los ${WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`;
    }

    if (whatsappOrderMessage.length > WHATSAPP_MESSAGE_MAX_LENGTH) {
      nextErrors.whatsappOrderMessage = `El mensaje no puede superar los ${WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`;
    }

    const instagramUrl = normalizeExternalUrl(form.instagramUrl);

    if (form.instagramUrl.trim() && !instagramUrl) {
      nextErrors.instagramUrl =
        "Ingresa una URL válida que empiece por http:// o https://.";
    }

    const tiktokUrl = normalizeExternalUrl(form.tiktokUrl);

    if (form.tiktokUrl.trim() && !tiktokUrl) {
      nextErrors.tiktokUrl =
        "Ingresa una URL válida que empiece por http:// o https://.";
    }

    const facebookUrl = normalizeExternalUrl(form.facebookUrl);

    if (form.facebookUrl.trim() && !facebookUrl) {
      nextErrors.facebookUrl =
        "Ingresa una URL válida que empiece por http:// o https://.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);

      if (firstInvalid) {
        const fieldId = FIELD_IDS[firstInvalid];
        window.requestAnimationFrame(() => {
          document.getElementById(fieldId)?.focus();
        });
      }

      return;
    }

    const exchangeRate = Math.round(parsedRate * 100) / 100;
    const nextSettings: StoreSettings = {
      currency: form.currency,
      exchangeRate,
      whatsappNumber,
      whatsappMessage,
      whatsappProductMessage,
      whatsappOrderMessage,
      instagramUrl,
      tiktokUrl,
      facebookUrl,
    };

    const retrySave = () => {
      const formElement = document.getElementById("settings-form");

      if (formElement instanceof HTMLFormElement) {
        formElement.requestSubmit();
      }
    };

    setIsSubmitting(true);

    try {
      const result = await saveSettingsAction(nextSettings);

      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors as SettingsErrors);
        }

        const notice = describeActionResultFailure(
          result,
          "No se pudo guardar la configuración",
          retrySave,
        );

        notify(notice.message, {
          tone: "error",
          title: notice.title,
          action: notice.action,
        });
        return;
      }

      setRateCents(exchangeRateToCents(result.data.exchangeRate));
      setForm({
        currency: result.data.currency,
        whatsappNumber: result.data.whatsappNumber,
        whatsappMessage: result.data.whatsappMessage,
        whatsappProductMessage: result.data.whatsappProductMessage,
        whatsappOrderMessage: result.data.whatsappOrderMessage,
        instagramUrl: result.data.instagramUrl,
        tiktokUrl: result.data.tiktokUrl,
        facebookUrl: result.data.facebookUrl,
      });
      setErrors({});
      notify(result.message, {
        tone: "success",
        title: "Configuración actualizada",
      });
      router.refresh();
    } catch (error) {
      console.error("Error al guardar la configuración:", error);
      const feedback = describeClientError(error, retrySave);
      notify(feedback.message, {
        tone: "error",
        title: feedback.title,
        action: feedback.action,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const rateErrorId = getFieldDescriptionId(
    "settings-rate",
    errors.exchangeRate,
    "Escribe los dígitos; se interpretan como céntimos. Ej. 9485 → 94,85.",
  );
  const whatsappErrorId = getFieldDescriptionId(
    "settings-whatsapp",
    errors.whatsappNumber,
    "Solo números, con código de país. Ej. 584121234567.",
  );
  const whatsappMessageErrorId = getFieldDescriptionId(
    "settings-whatsapp-message",
    errors.whatsappMessage,
    "Se usa en el botón flotante y en los enlaces de contacto.",
  );
  const whatsappProductMessageErrorId = getFieldDescriptionId(
    "settings-whatsapp-product-message",
    errors.whatsappProductMessage,
    "Variables: {marca}, {producto}, {ml} y {cantidad}.",
  );
  const whatsappOrderMessageErrorId = getFieldDescriptionId(
    "settings-whatsapp-order-message",
    errors.whatsappOrderMessage,
    "Se muestra al inicio del resumen del pedido.",
  );
  const instagramErrorId = getFieldDescriptionId(
    "settings-instagram",
    errors.instagramUrl,
    "Opcional. Ej. https://instagram.com/tu-tienda",
  );
  const tiktokErrorId = getFieldDescriptionId(
    "settings-tiktok",
    errors.tiktokUrl,
    "Opcional. Ej. https://tiktok.com/@tu-tienda",
  );
  const facebookErrorId = getFieldDescriptionId(
    "settings-facebook",
    errors.facebookUrl,
    "Opcional. Ej. https://facebook.com/tu-tienda",
  );

  return (
    <div>
      <header>
        <p className={settingsStyles.eyebrowLabel}>Configuración</p>
        <h1 className={settingsStyles.title}>Tasa de cambio y moneda</h1>
        {/* <p className={settingsStyles.description}>
          Define la moneda base, la tasa del día y los canales de contacto. Los
          precios en bolívares del catálogo y de la bolsa se recalculan al
          guardar.
        </p> */}
      </header>

      <form
        id="settings-form"
        onSubmit={handleSubmit}
        noValidate
        className={settingsStyles.form}
      >
        <div className={settingsStyles.grid}>
          <section className={settingsStyles.card}>
            <div className={settingsStyles.cardHeader}>
              <div className={settingsStyles.cardIconWrap}>
                <CircleDollarSign
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.5}
                />
              </div>
              <div>
                <h2 className={settingsStyles.cardTitle}>Moneda base</h2>
                <p className={settingsStyles.cardDescription}>
                  Los precios del catálogo se muestran en esta divisa.
                </p>
              </div>
            </div>

            <fieldset className={settingsStyles.fieldset}>
              <legend className={settingsStyles.srOnly}>
                Seleccionar moneda base
              </legend>
              <div className={settingsStyles.currencyGrid}>
                {(["USD", "EUR"] as const).map((currency) => {
                  const isSelected = form.currency === currency;

                  return (
                    <label
                      key={currency}
                      className={cn(
                        settingsStyles.currencyOption,
                        isSelected && settingsStyles.currencyOptionSelected,
                      )}
                    >
                      <input
                        type="radio"
                        name="base-currency"
                        value={currency}
                        checked={isSelected}
                        onChange={() => updateField("currency", currency)}
                        className={settingsStyles.radioInput}
                      />
                      <span className={settingsStyles.currencySymbol}>
                        {CURRENCY_SYMBOLS[currency]}
                      </span>
                      <span className={settingsStyles.currencyCode}>
                        {currency}
                      </span>
                      <span className={settingsStyles.currencyName}>
                        {getCurrencyName(currency)}
                      </span>
                      {isSelected ? (
                        <Check
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.8}
                          className={settingsStyles.currencyCheck}
                        />
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <p className={settingsStyles.fieldNote}>
              Al cambiar de moneda, los importes se mantienen y cambia su
              símbolo. Edita los precios de cada producto en la moneda activa.
            </p>
          </section>

          <section className={settingsStyles.card}>
            <div className={settingsStyles.cardHeader}>
              <div className={settingsStyles.cardIconWrap}>
                <RefreshCw
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.5}
                />
              </div>
              <div>
                <h2 className={settingsStyles.cardTitle}>Tasa del día</h2>
                <p className={settingsStyles.cardDescription}>
                  Bolívares por cada unidad de la moneda base.
                </p>
              </div>
            </div>

            <div className={settingsStyles.rateField}>
              <FormField
                id="settings-rate"
                label={`Tasa de cambio (${getRateLabel(form.currency)})`}
                error={errors.exchangeRate}
                hint="Escribe los dígitos; se interpretan como céntimos. Ej. 9485 → 94,85."
                required
              >
                <input
                  id="settings-rate"
                  ref={rateInputRef}
                  type="text"
                  inputMode="numeric"
                  value={formatExchangeRateCents(rateCents)}
                  onChange={handleRateChange}
                  onPaste={handleRatePaste}
                  placeholder="0,00"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  aria-invalid={Boolean(errors.exchangeRate)}
                  aria-describedby={rateErrorId}
                  className={formInputClasses(Boolean(errors.exchangeRate))}
                />
              </FormField>
            </div>

            <div className={settingsStyles.previewBox}>
              <p className={settingsStyles.previewLabel}>Vista previa</p>
              <p className={settingsStyles.previewRate}>
                1 {form.currency} = Bs. {formatExchangeRate(previewRate)}
              </p>
              <p className={settingsStyles.previewExample}>
                {exampleLabel} (
                {formatBaseAmount(exampleAmount, form.currency)}) equivale a{" "}
                <span className={settingsStyles.previewExampleValue}>
                  {formatBsAmount(toBs(exampleAmount, previewRate))}
                </span>
              </p>
            </div>
          </section>
        </div>

        <section className={settingsStyles.contactCard}>
          <div className={settingsStyles.cardHeader}>
            <div className={settingsStyles.cardIconWrap}>
              <MessageCircle
                aria-hidden="true"
                size={20}
                strokeWidth={1.5}
              />
            </div>
            <div>
              <h2 className={settingsStyles.cardTitle}>
                Pedidos y contacto
              </h2>
              <p className={settingsStyles.cardDescription}>
                El WhatsApp recibe el resumen de cada pedido y los mensajes
                automáticos. Personalízalos aquí; los enlaces sociales aparecen
                en el pie de la tienda.
              </p>
            </div>
          </div>

          <div className={settingsStyles.contactGrid}>
            <FormField
              id="settings-whatsapp"
              label="WhatsApp del negocio"
              error={errors.whatsappNumber}
              hint="Solo números, con código de país. Ej. 584121234567."
              required
              className={settingsStyles.fullWidth}
            >
              <input
                id="settings-whatsapp"
                type="tel"
                inputMode="tel"
                value={form.whatsappNumber}
                onChange={(event) =>
                  updateField("whatsappNumber", event.target.value)
                }
                placeholder="584121234567"
                autoComplete="tel"
                required
                aria-invalid={Boolean(errors.whatsappNumber)}
                aria-describedby={whatsappErrorId}
                className={formInputClasses(Boolean(errors.whatsappNumber))}
              />
            </FormField>

            <FormField
              id="settings-whatsapp-message"
              label="Mensaje del botón flotante"
              error={errors.whatsappMessage}
              hint="Se usa en el botón general y en los enlaces de contacto. Si lo dejas vacío se usa el mensaje por defecto."
              className={settingsStyles.fullWidth}
            >
              <textarea
                id="settings-whatsapp-message"
                rows={2}
                value={form.whatsappMessage}
                onChange={(event) =>
                  updateField("whatsappMessage", event.target.value)
                }
                placeholder={DEFAULT_WHATSAPP_MESSAGE}
                maxLength={WHATSAPP_MESSAGE_MAX_LENGTH}
                aria-invalid={Boolean(errors.whatsappMessage)}
                aria-describedby={whatsappMessageErrorId}
                className={formTextareaClasses(
                  Boolean(errors.whatsappMessage),
                )}
              />
            </FormField>

            <FormField
              id="settings-whatsapp-product-message"
              label="Mensaje de consulta de producto"
              error={errors.whatsappProductMessage}
              hint="Variables disponibles: {marca}, {producto}, {ml} y {cantidad}. Si lo dejas vacío se usa el mensaje por defecto."
              className={settingsStyles.fullWidth}
            >
              <textarea
                id="settings-whatsapp-product-message"
                rows={3}
                value={form.whatsappProductMessage}
                onChange={(event) =>
                  updateField("whatsappProductMessage", event.target.value)
                }
                placeholder={DEFAULT_WHATSAPP_PRODUCT_MESSAGE}
                maxLength={WHATSAPP_MESSAGE_MAX_LENGTH}
                aria-invalid={Boolean(errors.whatsappProductMessage)}
                aria-describedby={whatsappProductMessageErrorId}
                className={formTextareaClasses(
                  Boolean(errors.whatsappProductMessage),
                )}
              />
            </FormField>

            <FormField
              id="settings-whatsapp-order-message"
              label="Mensaje inicial del pedido"
              error={errors.whatsappOrderMessage}
              hint="Se muestra al inicio del resumen enviado desde la bolsa. Si lo dejas vacío se usa el mensaje por defecto."
              className={settingsStyles.fullWidth}
            >
              <textarea
                id="settings-whatsapp-order-message"
                rows={2}
                value={form.whatsappOrderMessage}
                onChange={(event) =>
                  updateField("whatsappOrderMessage", event.target.value)
                }
                placeholder={DEFAULT_WHATSAPP_ORDER_MESSAGE}
                maxLength={WHATSAPP_MESSAGE_MAX_LENGTH}
                aria-invalid={Boolean(errors.whatsappOrderMessage)}
                aria-describedby={whatsappOrderMessageErrorId}
                className={formTextareaClasses(
                  Boolean(errors.whatsappOrderMessage),
                )}
              />
            </FormField>

            <FormField
              id="settings-instagram"
              label="Instagram"
              error={errors.instagramUrl}
              hint="Opcional. Ej. https://instagram.com/tu-tienda"
            >
              <input
                id="settings-instagram"
                type="url"
                inputMode="url"
                value={form.instagramUrl}
                onChange={(event) =>
                  updateField("instagramUrl", event.target.value)
                }
                placeholder="https://instagram.com/aurum.parfums"
                autoComplete="off"
                aria-invalid={Boolean(errors.instagramUrl)}
                aria-describedby={instagramErrorId}
                className={formInputClasses(Boolean(errors.instagramUrl))}
              />
            </FormField>

            <FormField
              id="settings-tiktok"
              label="TikTok"
              error={errors.tiktokUrl}
              hint="Opcional. Ej. https://tiktok.com/@tu-tienda"
            >
              <input
                id="settings-tiktok"
                type="url"
                inputMode="url"
                value={form.tiktokUrl}
                onChange={(event) =>
                  updateField("tiktokUrl", event.target.value)
                }
                placeholder="https://tiktok.com/@aurum.parfums"
                autoComplete="off"
                aria-invalid={Boolean(errors.tiktokUrl)}
                aria-describedby={tiktokErrorId}
                className={formInputClasses(Boolean(errors.tiktokUrl))}
              />
            </FormField>

            <FormField
              id="settings-facebook"
              label="Facebook"
              error={errors.facebookUrl}
              hint="Opcional. Se usa en los botones de banners que abren Facebook."
            >
              <input
                id="settings-facebook"
                type="url"
                inputMode="url"
                value={form.facebookUrl}
                onChange={(event) =>
                  updateField("facebookUrl", event.target.value)
                }
                placeholder="https://facebook.com/aurum.parfums"
                autoComplete="off"
                aria-invalid={Boolean(errors.facebookUrl)}
                aria-describedby={facebookErrorId}
                className={formInputClasses(Boolean(errors.facebookUrl))}
              />
            </FormField>
          </div>
        </section>

        <div className={settingsStyles.formFooter}>
          <p className={settingsStyles.footerNote}>
            Al guardar se actualizan la tasa y la configuración de la tienda.
            Esta acción no recarga la página.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className={buttonClasses(
              "gold",
              "lg",
              settingsStyles.saveButton,
            )}
          >
            <Save aria-hidden="true" size={16} strokeWidth={1.6} />
            {isSubmitting ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}
