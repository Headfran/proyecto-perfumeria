"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Info, Save, X } from "lucide-react";
import { saveBannerAction } from "@/actions/banners";
import {
  FormField,
  getFieldDescriptionId,
} from "@/components/admin/FormField";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import bannerFormStyles from "@/components/admin/BannerFormDrawer.module.scss";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { LuxeDialog } from "@/components/ui/LuxeDialog";
import { useToast } from "@/components/ui/Toast";
import {
  describeActionResultFailure,
  describeClientError,
  type ClientErrorAction,
} from "@/lib/client-errors";
import {
  formInputClasses,
  formSelectClasses,
  formTextareaClasses,
} from "@/components/ui/formStyles";
import {
  BANNER_WHATSAPP_MESSAGE_MAX_LENGTH,
  isBannerSocialConfigured,
  normalizeSafeExternalUrl,
} from "@/lib/banner-actions";
import { cn } from "@/lib/utils";
import type {
  Banner,
  BannerAction,
  BannerActionType,
  BannerInput,
  BannerSectionTarget,
  BannerSocialNetwork,
  Category,
  ProductOption,
  StoreSettings,
  Subcategory,
} from "@/types";

interface BannerFormDrawerProps {
  banner?: Banner;
  categories: Category[];
  subcategories: Subcategory[];
  productOptions: ProductOption[];
  settings: StoreSettings;
  onClose: () => void;
}

interface BannerFormState {
  title: string;
  subtitle: string;
  buttonText: string;
  actionType: BannerActionType;
  sectionTarget: BannerSectionTarget;
  categoryId: string;
  /** Slug de la subcategoría o "" para "Todas". */
  subcategory: string;
  productId: string;
  socialNetwork: BannerSocialNetwork;
  whatsappMessage: string;
  externalUrl: string;
  image: string;
}

type BannerField =
  | "title"
  | "buttonText"
  | "action"
  | "sectionTarget"
  | "categoryId"
  | "subcategory"
  | "productId"
  | "socialNetwork"
  | "whatsappMessage"
  | "externalUrl"
  | "image";

type BannerErrors = Partial<Record<BannerField, string>>;

const FIELD_ORDER: BannerField[] = [
  "title",
  "buttonText",
  "action",
  "sectionTarget",
  "categoryId",
  "subcategory",
  "productId",
  "socialNetwork",
  "whatsappMessage",
  "externalUrl",
  "image",
];

const FIELD_IDS: Record<BannerField, string> = {
  title: "banner-title",
  buttonText: "banner-button-text",
  action: "banner-action-type",
  sectionTarget: "banner-section-target",
  categoryId: "banner-category",
  subcategory: "banner-subcategory",
  productId: "banner-product",
  socialNetwork: "banner-social-network",
  whatsappMessage: "banner-whatsapp-message",
  externalUrl: "banner-external-url",
  image: "banner-image",
};

const SOCIAL_LABELS: Record<BannerSocialNetwork, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
};

function getInitialForm(banner?: Banner): BannerFormState {
  const form: BannerFormState = {
    title: banner?.title ?? "",
    subtitle: banner?.subtitle ?? "",
    buttonText: banner?.buttonText ?? "Descubrir la colección",
    actionType: "section",
    sectionTarget: "catalog",
    categoryId: "",
    subcategory: "",
    productId: "",
    socialNetwork: "whatsapp",
    whatsappMessage: "",
    externalUrl: "",
    image: banner?.image ?? "",
  };

  const action = banner?.action;

  if (!action) {
    return form;
  }

  if (action.type === "section") {
    form.sectionTarget = action.section;

    if (action.section === "catalog_filtered") {
      form.categoryId = action.categoryId;
      form.subcategory = action.subcategory ?? "";
    }
  } else if (action.type === "product") {
    form.actionType = "product";
    form.productId = action.productId;
  } else if (action.type === "social") {
    form.actionType = "social";
    form.socialNetwork = action.network;
    form.whatsappMessage = action.network === "whatsapp" ? action.message : "";
  } else {
    form.actionType = "external";
    form.externalUrl = action.url;
  }

  return form;
}

export function BannerFormDrawer({
  banner,
  categories,
  subcategories,
  productOptions,
  settings,
  onClose,
}: BannerFormDrawerProps) {
  const titleId = useId();
  const router = useRouter();
  const { notify } = useToast();

  const [isImageProcessing, setIsImageProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<BannerErrors>({});
  const [submitError, setSubmitError] = useState<{
    message: string;
    action?: ClientErrorAction;
  } | null>(null);
  const [form, setForm] = useState<BannerFormState>(() =>
    getInitialForm(banner),
  );

  const isEditing = Boolean(banner);

  const selectedCategoryId = categories.some(
    (category) => category.id === form.categoryId,
  )
    ? form.categoryId
    : "";

  const subcategoryOptions = useMemo(
    () =>
      subcategories.filter(
        (subcategory) => subcategory.categoryId === selectedCategoryId,
      ),
    [subcategories, selectedCategoryId],
  );

  const selectedSubcategory = subcategoryOptions.some(
    (subcategory) => subcategory.slug === form.subcategory,
  )
    ? form.subcategory
    : "";

  const selectedProductId = productOptions.some(
    (product) => product.id === form.productId,
  )
    ? form.productId
    : "";

  const socialNotice =
    form.actionType === "social" &&
    !isBannerSocialConfigured(form.socialNetwork, settings)
      ? `Aún no has registrado ${
          form.socialNetwork === "whatsapp"
            ? "un número de WhatsApp"
            : `el enlace de ${SOCIAL_LABELS[form.socialNetwork]}`
        } en la configuración de la tienda. Puedes guardar el banner; mientras tanto, el botón llevará al catálogo general.`
      : null;

  const clearErrors = (...fields: BannerField[]) => {
    setErrors((previous) => {
      const next = { ...previous };
      let changed = false;

      for (const field of fields) {
        if (next[field]) {
          delete next[field];
          changed = true;
        }
      }

      return changed ? next : previous;
    });
  };

  const updateField = <Key extends keyof BannerFormState>(
    field: Key,
    value: BannerFormState[Key],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    if (field === "title") {
      clearErrors("title");
    } else if (field === "buttonText") {
      clearErrors("buttonText");
    } else if (field === "image") {
      clearErrors("image");
    }
  };

  const handleActionTypeChange = (value: BannerActionType) => {
    setForm((previous) => ({ ...previous, actionType: value }));
    clearErrors(
      "action",
      "sectionTarget",
      "categoryId",
      "subcategory",
      "productId",
      "socialNetwork",
      "whatsappMessage",
      "externalUrl",
    );
  };

  const handleSectionTargetChange = (value: BannerSectionTarget) => {
    setForm((previous) => ({ ...previous, sectionTarget: value }));
    clearErrors("action", "sectionTarget", "categoryId", "subcategory");
  };

  const handleCategoryChange = (value: string) => {
    // La subcategoría pertenece a la categoría: al cambiarla se limpia.
    setForm((previous) => ({
      ...previous,
      categoryId: value,
      subcategory: "",
    }));
    clearErrors("action", "sectionTarget", "categoryId", "subcategory");
  };

  const handleSubcategoryChange = (value: string) => {
    setForm((previous) => ({ ...previous, subcategory: value }));
    clearErrors("action", "sectionTarget", "subcategory");
  };

  const handleProductChange = (value: string) => {
    setForm((previous) => ({ ...previous, productId: value }));
    clearErrors("action", "productId");
  };

  const handleSocialNetworkChange = (value: BannerSocialNetwork) => {
    setForm((previous) => ({ ...previous, socialNetwork: value }));
    clearErrors("action", "socialNetwork", "whatsappMessage");
  };

  const handleWhatsappMessageChange = (value: string) => {
    setForm((previous) => ({ ...previous, whatsappMessage: value }));
    clearErrors("action", "whatsappMessage");
  };

  const handleExternalUrlChange = (value: string) => {
    setForm((previous) => ({ ...previous, externalUrl: value }));
    clearErrors("action", "externalUrl");
  };

  const titleHint = "Aparece como titular principal sobre la fotografía.";
  const subtitleHint = "Una frase breve que acompaña al título.";
  const buttonTextHint = "Déjalo vacío si quieres un banner sin botón.";
  const actionTypeHint = "Elige qué hará el botón al pulsarlo.";
  const sectionTargetHint = "El botón llevará a esta parte de la página.";
  const categoryHint = "Categorías creadas en tu catálogo.";
  const subcategoryHint =
    "Opcional. Si eliges «Todas», se muestran todas las de la categoría.";
  const productHint =
    "El botón abrirá la ficha pública del producto seleccionado.";
  const socialNetworkHint = "Se abrirá en una pestaña nueva.";
  const whatsappMessageHint = `Opcional. Si lo dejas vacío se abre el chat sin mensaje. Máximo ${BANNER_WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`;
  const externalUrlHint =
    "Se abrirá en una pestaña nueva. Debe empezar por https:// o http://.";
  const imageHint =
    "Sube una imagen horizontal desde tu galería o cámara.";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isImageProcessing || isSubmitting) {
      return;
    }

    setSubmitError(null);

    const nextErrors: BannerErrors = {};
    const title = form.title.trim();
    const subtitle = form.subtitle.trim();
    const buttonText = form.buttonText.trim();
    let action: BannerAction | null = null;

    if (!title) {
      nextErrors.title = "El título es obligatorio.";
    }

    if (form.actionType === "section") {
      if (form.sectionTarget === "catalog_filtered") {
        const categoryId = form.categoryId;

        if (!categoryId) {
          nextErrors.categoryId = "Elige una categoría.";
        } else if (!categories.some((category) => category.id === categoryId)) {
          nextErrors.categoryId =
            "La categoría ya no está disponible. Elige otra.";
        } else {
          const subcategory = form.subcategory.trim();

          if (
            subcategory &&
            !subcategories.some(
              (item) =>
                item.categoryId === categoryId &&
                item.slug === subcategory,
            )
          ) {
            nextErrors.subcategory =
              "La subcategoría ya no está disponible para esta categoría.";
          } else {
            action = {
              type: "section",
              section: "catalog_filtered",
              categoryId,
              subcategory: subcategory || null,
            };
          }
        }
      } else if (form.sectionTarget === "footer") {
        action = { type: "section", section: "footer" };
      } else {
        action = { type: "section", section: "catalog" };
      }
    } else if (form.actionType === "product") {
      const productId = form.productId;

      if (!productId) {
        nextErrors.productId = "Elige una fragancia.";
      } else if (!productOptions.some((product) => product.id === productId)) {
        nextErrors.productId =
          "La fragancia ya no está disponible. Elige otra.";
      } else {
        action = { type: "product", productId };
      }
    } else if (form.actionType === "social") {
      if (form.socialNetwork === "whatsapp") {
        const message = form.whatsappMessage.trim();

        if (message.length > BANNER_WHATSAPP_MESSAGE_MAX_LENGTH) {
          nextErrors.whatsappMessage = `El mensaje no puede superar los ${BANNER_WHATSAPP_MESSAGE_MAX_LENGTH} caracteres.`;
        } else {
          action = { type: "social", network: "whatsapp", message };
        }
      } else {
        action = { type: "social", network: form.socialNetwork };
      }
    } else {
      const rawUrl = form.externalUrl.trim();
      const url = normalizeSafeExternalUrl(rawUrl);

      if (!rawUrl) {
        nextErrors.externalUrl =
          "Escribe el enlace externo al que debe llevar el botón.";
      } else if (!url) {
        nextErrors.externalUrl =
          "Escribe un enlace válido que empiece por http:// o https://.";
      } else {
        action = { type: "external", url };
      }
    }

    if (!action && Object.keys(nextErrors).length === 0) {
      nextErrors.action = "Revisa la configuración del botón.";
    }

    if (!form.image) {
      nextErrors.image = "Añade una imagen de fondo para el banner.";
    }

    if (Object.keys(nextErrors).length > 0 || !action) {
      setErrors(nextErrors);
      const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);

      if (firstInvalid && firstInvalid !== "image") {
        const fieldId = FIELD_IDS[firstInvalid];
        window.requestAnimationFrame(() => {
          document.getElementById(fieldId)?.focus();
        });
      }

      return;
    }

    const input: BannerInput = {
      id: banner?.id,
      title,
      subtitle,
      buttonText,
      action,
      isActive: banner?.isActive ?? true,
      imageFile,
    };

    const retrySubmit = () => {
      const formElement = document.getElementById("banner-form");

      if (formElement instanceof HTMLFormElement) {
        formElement.requestSubmit();
      }
    };

    setIsSubmitting(true);

    try {
      const result = await saveBannerAction(input);

      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors as BannerErrors);
        }

        const notice = describeActionResultFailure(
          result,
          "No se pudo guardar el banner",
          retrySubmit,
        );

        setSubmitError({ message: notice.message, action: notice.action });
        notify(notice.message, {
          tone: "error",
          title: notice.title,
          action: notice.action,
        });
        return;
      }

      notify(result.message, { tone: "success", title: "Banner guardado" });
      router.refresh();
      onClose();
    } catch (error) {
      console.error("Error al guardar el banner:", error);
      const feedback = describeClientError(error, retrySubmit);
      setSubmitError({
        message: feedback.message,
        action: feedback.action,
      });
      notify(feedback.message, {
        tone: "error",
        title: feedback.title,
        action: feedback.action,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <LuxeDialog
      variant="drawer"
      size="lg"
      labelledBy={titleId}
      onClose={onClose}
    >
      <form
        id="banner-form"
        onSubmit={handleSubmit}
        noValidate
        className={bannerFormStyles.form}
      >
        <div className={bannerFormStyles.header}>
          <div>
            <p className={bannerFormStyles.headerEyebrow}>Carrusel</p>
            <h2 id={titleId} className={bannerFormStyles.headerTitle}>
              {isEditing ? "Editar banner" : "Nuevo banner"}
            </h2>
            <p className={bannerFormStyles.headerDescription}>
              {isEditing
                ? "Ajusta el texto, el destino del botón o la imagen de este banner."
                : "Crea una pieza para el carrusel principal de la tienda."}
            </p>
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label="Cerrar formulario de banner"
            className={bannerFormStyles.closeButton}
          >
            <X aria-hidden="true" size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className={bannerFormStyles.body}>
          <div className={bannerFormStyles.grid}>
            <FormField
              id="banner-title"
              label="Título"
              required
              error={errors.title}
              hint={titleHint}
              className={bannerFormStyles.fullWidth}
            >
              <input
                id="banner-title"
                type="text"
                value={form.title}
                onChange={(event) =>
                  updateField("title", event.target.value)
                }
                placeholder="El arte de lo esencial"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.title)}
                aria-describedby={getFieldDescriptionId(
                  "banner-title",
                  errors.title,
                  titleHint,
                )}
                className={formInputClasses(Boolean(errors.title))}
              />
            </FormField>

            <FormField
              id="banner-subtitle"
              label="Subtítulo"
              hint={subtitleHint}
              className={bannerFormStyles.fullWidth}
            >
              <textarea
                id="banner-subtitle"
                rows={2}
                value={form.subtitle}
                onChange={(event) =>
                  updateField("subtitle", event.target.value)
                }
                placeholder="Una frase breve que acompañe al título."
                aria-describedby="banner-subtitle-hint"
                className={formTextareaClasses()}
              />
            </FormField>

            <FormField
              id="banner-button-text"
              label="Texto del botón"
              error={errors.buttonText}
              hint={buttonTextHint}
            >
              <input
                id="banner-button-text"
                type="text"
                value={form.buttonText}
                onChange={(event) =>
                  updateField("buttonText", event.target.value)
                }
                placeholder="Descubrir la colección"
                autoComplete="off"
                aria-invalid={Boolean(errors.buttonText)}
                aria-describedby={getFieldDescriptionId(
                  "banner-button-text",
                  errors.buttonText,
                  buttonTextHint,
                )}
                className={formInputClasses(Boolean(errors.buttonText))}
              />
            </FormField>

            <FormField
              id="banner-action-type"
              label="¿Qué debe hacer el botón?"
              required
              error={errors.action}
              hint={actionTypeHint}
            >
              <select
                id="banner-action-type"
                value={form.actionType}
                onChange={(event) =>
                  handleActionTypeChange(
                    event.target.value as BannerActionType,
                  )
                }
                required
                aria-invalid={Boolean(errors.action)}
                aria-describedby={getFieldDescriptionId(
                  "banner-action-type",
                  errors.action,
                  actionTypeHint,
                )}
                className={formSelectClasses(Boolean(errors.action))}
              >
                <option value="section">
                  Llevar a una sección de la página
                </option>
                <option value="product">Ir a un producto específico</option>
                <option value="social">
                  Abrir una red social o WhatsApp
                </option>
                <option value="external">Abrir un enlace externo</option>
              </select>
            </FormField>

            {form.actionType === "section" ? (
              <>
                <FormField
                  id="banner-section-target"
                  label="¿A qué parte de la página?"
                  required
                  error={errors.sectionTarget}
                  hint={sectionTargetHint}
                >
                  <select
                    id="banner-section-target"
                    value={form.sectionTarget}
                    onChange={(event) =>
                      handleSectionTargetChange(
                        event.target.value as BannerSectionTarget,
                      )
                    }
                    required
                    aria-invalid={Boolean(errors.sectionTarget)}
                    aria-describedby={getFieldDescriptionId(
                      "banner-section-target",
                      errors.sectionTarget,
                      sectionTargetHint,
                    )}
                    className={formSelectClasses(
                      Boolean(errors.sectionTarget),
                    )}
                  >
                    <option value="catalog">
                      Catálogo general (todas las fragancias)
                    </option>
                    <option value="catalog_filtered">
                      Catálogo filtrado por categoría
                    </option>
                    <option value="footer">
                      Pie de página / Contacto
                    </option>
                  </select>
                </FormField>

                {form.sectionTarget === "catalog_filtered" ? (
                  <>
                    <FormField
                      id="banner-category"
                      label="Categoría"
                      required
                      error={errors.categoryId}
                      hint={categoryHint}
                    >
                      <select
                        id="banner-category"
                        value={selectedCategoryId}
                        onChange={(event) =>
                          handleCategoryChange(event.target.value)
                        }
                        required
                        aria-invalid={Boolean(errors.categoryId)}
                        aria-describedby={getFieldDescriptionId(
                          "banner-category",
                          errors.categoryId,
                          categoryHint,
                        )}
                        className={formSelectClasses(
                          Boolean(errors.categoryId),
                        )}
                      >
                        <option value="">Selecciona una categoría</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField
                      id="banner-subcategory"
                      label="Subcategoría (opcional)"
                      error={errors.subcategory}
                      hint={subcategoryHint}
                    >
                      <select
                        id="banner-subcategory"
                        value={selectedSubcategory}
                        onChange={(event) =>
                          handleSubcategoryChange(event.target.value)
                        }
                        disabled={!selectedCategoryId}
                        aria-invalid={Boolean(errors.subcategory)}
                        aria-describedby={getFieldDescriptionId(
                          "banner-subcategory",
                          errors.subcategory,
                          subcategoryHint,
                        )}
                        className={formSelectClasses(
                          Boolean(errors.subcategory),
                        )}
                      >
                        <option value="">Todas</option>
                        {subcategoryOptions.map((subcategory) => (
                          <option
                            key={subcategory.id}
                            value={subcategory.slug}
                          >
                            {subcategory.name}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </>
                ) : null}
              </>
            ) : null}

            {form.actionType === "product" ? (
              <FormField
                id="banner-product"
                label="Producto"
                required
                error={errors.productId}
                hint={productHint}
                className={bannerFormStyles.fullWidth}
              >
                <select
                  id="banner-product"
                  value={selectedProductId}
                  onChange={(event) =>
                    handleProductChange(event.target.value)
                  }
                  required
                  aria-invalid={Boolean(errors.productId)}
                  aria-describedby={getFieldDescriptionId(
                    "banner-product",
                    errors.productId,
                    productHint,
                  )}
                  className={formSelectClasses(Boolean(errors.productId))}
                >
                  <option value="">Selecciona una fragancia</option>
                  {productOptions.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} · {product.category}
                      {product.isAvailable ? "" : " (agotado)"}
                    </option>
                  ))}
                </select>
              </FormField>
            ) : null}

            {form.actionType === "social" ? (
              <>
                <FormField
                  id="banner-social-network"
                  label="Red social"
                  required
                  error={errors.socialNetwork}
                  hint={socialNetworkHint}
                >
                  <select
                    id="banner-social-network"
                    value={form.socialNetwork}
                    onChange={(event) =>
                      handleSocialNetworkChange(
                        event.target.value as BannerSocialNetwork,
                      )
                    }
                    required
                    aria-invalid={Boolean(errors.socialNetwork)}
                    aria-describedby={getFieldDescriptionId(
                      "banner-social-network",
                      errors.socialNetwork,
                      socialNetworkHint,
                    )}
                    className={formSelectClasses(
                      Boolean(errors.socialNetwork),
                    )}
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                  </select>
                </FormField>

                {form.socialNetwork === "whatsapp" ? (
                  <FormField
                    id="banner-whatsapp-message"
                    label="Mensaje para WhatsApp (opcional)"
                    error={errors.whatsappMessage}
                    hint={whatsappMessageHint}
                    className={bannerFormStyles.fullWidth}
                  >
                    <input
                      id="banner-whatsapp-message"
                      type="text"
                      value={form.whatsappMessage}
                      onChange={(event) =>
                        handleWhatsappMessageChange(event.target.value)
                      }
                      placeholder="Hola, quiero más información sobre sus fragancias."
                      maxLength={BANNER_WHATSAPP_MESSAGE_MAX_LENGTH}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.whatsappMessage)}
                      aria-describedby={getFieldDescriptionId(
                        "banner-whatsapp-message",
                        errors.whatsappMessage,
                        whatsappMessageHint,
                      )}
                      className={formInputClasses(
                        Boolean(errors.whatsappMessage),
                      )}
                    />
                  </FormField>
                ) : null}

                {socialNotice ? (
                  <p
                    role="status"
                    className={cn(
                      bannerFormStyles.notice,
                      bannerFormStyles.fullWidth,
                    )}
                  >
                    <Info aria-hidden="true" size={14} strokeWidth={1.6} />
                    <span>{socialNotice}</span>
                  </p>
                ) : null}
              </>
            ) : null}

            {form.actionType === "external" ? (
              <FormField
                id="banner-external-url"
                label="Enlace externo"
                required
                error={errors.externalUrl}
                hint={externalUrlHint}
                className={bannerFormStyles.fullWidth}
              >
                <input
                  id="banner-external-url"
                  type="url"
                  inputMode="url"
                  value={form.externalUrl}
                  onChange={(event) =>
                    handleExternalUrlChange(event.target.value)
                  }
                  placeholder="https://..."
                  autoComplete="off"
                  required
                  aria-invalid={Boolean(errors.externalUrl)}
                  aria-describedby={getFieldDescriptionId(
                    "banner-external-url",
                    errors.externalUrl,
                    externalUrlHint,
                  )}
                  className={formInputClasses(Boolean(errors.externalUrl))}
                />
              </FormField>
            ) : null}
          </div>

          <div className={bannerFormStyles.section}>
            <ImageUploadField
              value={form.image}
              onChange={(image) => updateField("image", image)}
              onFileChange={setImageFile}
              variant="banner"
              label="Imagen del banner"
              hint={imageHint}
              error={errors.image}
              onProcessingChange={setIsImageProcessing}
            />
          </div>
        </div>

        {submitError ? (
          <div role="alert" className={bannerFormStyles.submitError}>
            <span>{submitError.message}</span>
            {submitError.action ? (
              <button
                type="button"
                onClick={submitError.action.onClick}
                className={buttonClasses("outline", "sm")}
              >
                {submitError.action.label}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className={bannerFormStyles.footer}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={buttonClasses("quiet", "md")}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isImageProcessing || isSubmitting}
            className={buttonClasses("gold", "md")}
          >
            <Save aria-hidden="true" size={16} strokeWidth={1.6} />
            {isSubmitting
              ? "Guardando..."
              : isImageProcessing
                ? "Procesando imagen..."
                : isEditing
                  ? "Guardar cambios"
                  : "Crear banner"}
          </button>
        </div>
      </form>
    </LuxeDialog>
  );
}
