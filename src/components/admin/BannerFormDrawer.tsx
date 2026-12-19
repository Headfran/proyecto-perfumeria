"use client";

import { useId, useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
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
  formInputClasses,
  formTextareaClasses,
} from "@/components/ui/formStyles";
import { useStore } from "@/context/StoreContext";
import { normalizeBannerLink } from "@/lib/link";
import type { Banner, BannerDraft } from "@/types";

interface BannerFormDrawerProps {
  banner?: Banner;
  onClose: () => void;
}

interface BannerFormState {
  title: string;
  subtitle: string;
  buttonText: string;
  link: string;
  image: string;
}

type BannerField = "title" | "buttonText" | "link" | "image";

type BannerErrors = Partial<Record<BannerField, string>>;

const FIELD_ORDER: BannerField[] = ["title", "buttonText", "link", "image"];

const FIELD_IDS: Record<BannerField, string> = {
  title: "banner-title",
  buttonText: "banner-button-text",
  link: "banner-link",
  image: "banner-image",
};

export function BannerFormDrawer({
  banner,
  onClose,
}: BannerFormDrawerProps) {
  const titleId = useId();
  const { saveBanner } = useStore();
  const { notify } = useToast();

  const [isImageProcessing, setIsImageProcessing] = useState(false);
  const [errors, setErrors] = useState<BannerErrors>({});
  const [form, setForm] = useState<BannerFormState>({
    title: banner?.title ?? "",
    subtitle: banner?.subtitle ?? "",
    buttonText: banner?.buttonText ?? "Descubrir la colección",
    link: banner?.link ?? "#catalogo",
    image: banner?.image ?? "",
  });

  const isEditing = Boolean(banner);

  const updateField = <Key extends keyof BannerFormState>(
    field: Key,
    value: BannerFormState[Key],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    if (
      field === "title" ||
      field === "buttonText" ||
      field === "link" ||
      field === "image"
    ) {
      setErrors((previous) => ({ ...previous, [field]: undefined }));
    }
  };

  const titleHint = "Aparece como titular principal sobre la fotografía.";
  const subtitleHint = "Una frase breve que acompaña al título.";
  const buttonTextHint = "Déjalo vacío si quieres un banner sin botón.";
  const linkHint =
    "Usa #catalogo, una ruta interna (/...) o una URL https://...";
  const imageHint =
    "JPG, PNG o WebP. Máximo 8 MB. Se recomienda una imagen horizontal 16:9.";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isImageProcessing) {
      return;
    }

    const nextErrors: BannerErrors = {};
    const title = form.title.trim();
    const subtitle = form.subtitle.trim();
    const buttonText = form.buttonText.trim();
    const normalizedLink = normalizeBannerLink(form.link);

    if (!title) {
      nextErrors.title = "El título es obligatorio.";
    }

    if (form.link.trim() && !normalizedLink) {
      nextErrors.link =
        "Usa un enlace válido: #ancla, ruta interna o URL https://...";
    } else if (buttonText && !normalizedLink) {
      nextErrors.link =
        "Añade un enlace para el botón o deja el texto del botón vacío.";
    }

    if (!form.image) {
      nextErrors.image = "Añade una imagen de fondo para el banner.";
    }

    if (Object.keys(nextErrors).length > 0) {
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

    const draft: BannerDraft = {
      id: banner?.id,
      title,
      subtitle,
      buttonText,
      link: normalizedLink,
      image: form.image,
    };

    // TODO: Conectar con Server Action / R2 para guardar el banner y su imagen.
    saveBanner(draft);

    notify(
      isEditing
        ? "El banner ya muestra los cambios en el carrusel."
        : "El banner se añadió al final del carrusel.",
      { tone: "success", title: "Banner guardado" },
    );
    onClose();
  };

  return (
    <LuxeDialog
      variant="drawer"
      size="lg"
      labelledBy={titleId}
      onClose={onClose}
    >
      <form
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
                ? "Ajusta el texto, el enlace o la imagen de este banner."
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
              id="banner-link"
              label="Enlace del botón"
              error={errors.link}
              hint={linkHint}
            >
              <input
                id="banner-link"
                type="text"
                value={form.link}
                onChange={(event) =>
                  updateField("link", event.target.value)
                }
                placeholder="#catalogo"
                autoComplete="off"
                aria-invalid={Boolean(errors.link)}
                aria-describedby={getFieldDescriptionId(
                  "banner-link",
                  errors.link,
                  linkHint,
                )}
                className={formInputClasses(Boolean(errors.link))}
              />
            </FormField>
          </div>

          <div className={bannerFormStyles.section}>
            <ImageUploadField
              value={form.image}
              onChange={(image) => updateField("image", image)}
              variant="banner"
              label="Imagen del banner"
              hint={imageHint}
              error={errors.image}
              onProcessingChange={setIsImageProcessing}
            />
          </div>
        </div>

        <div className={bannerFormStyles.footer}>
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses("quiet", "md")}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isImageProcessing}
            className={buttonClasses("gold", "md")}
          >
            <Save aria-hidden="true" size={16} strokeWidth={1.6} />
            {isImageProcessing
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
