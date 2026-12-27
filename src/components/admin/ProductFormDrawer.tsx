"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PackageX, Save, X } from "lucide-react";
import { saveProductAction } from "@/actions/products";
import {
  FormField,
  getFieldDescriptionId,
} from "@/components/admin/FormField";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import productFormStyles from "@/components/admin/ProductFormDrawer.module.scss";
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
  CURRENCY_SYMBOLS,
  formatBsAmount,
  toBs,
} from "@/lib/currency";
import {
  MAX_IMAGE_FILE_SIZE,
  formatImageSize,
  isAllowedImageMimeType,
} from "@/lib/imageRules";
import { parseDecimalInput } from "@/lib/number";
import { cn } from "@/lib/utils";
import type {
  Category,
  Product,
  ProductInput,
  StoreSettings,
  Subcategory,
} from "@/types";

interface ProductFormDrawerProps {
  product?: Product;
  categories: Category[];
  subcategories: Subcategory[];
  settings: StoreSettings;
  onClose: () => void;
}

interface ProductFormState {
  name: string;
  brand: string;
  categoryId: string;
  subcategoryId: string;
  family: string;
  sizeMl: string;
  price: string;
  isAvailable: boolean;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  description: string;
  image: string;
}

type ValidatedField =
  | "name"
  | "brand"
  | "categoryId"
  | "subcategoryId"
  | "family"
  | "sizeMl"
  | "price";

type ProductErrors = Partial<Record<ValidatedField | "image", string>>;

const FIELD_ORDER: ValidatedField[] = [
  "name",
  "brand",
  "categoryId",
  "subcategoryId",
  "family",
  "sizeMl",
  "price",
];

const FIELD_IDS: Record<ValidatedField, string> = {
  name: "product-name",
  brand: "product-brand",
  categoryId: "product-category",
  subcategoryId: "product-subcategory",
  family: "product-family",
  sizeMl: "product-size",
  price: "product-price",
};

function splitNotes(value: string): string[] {
  return value
    .split(",")
    .map((note) => note.trim())
    .filter(Boolean);
}

export function ProductFormDrawer({
  product,
  categories,
  subcategories,
  settings,
  onClose,
}: ProductFormDrawerProps) {
  const titleId = useId();
  const router = useRouter();
  const { notify } = useToast();

  const [isImageProcessing, setIsImageProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [submitError, setSubmitError] = useState<{
    message: string;
    action?: ClientErrorAction;
  } | null>(null);
  const initialCategoryId =
    product?.categoryId ?? categories[0]?.id ?? "";
  const initialSubcategoryId =
    product?.subcategoryId &&
    subcategories.some(
      (subcategory) =>
        subcategory.id === product.subcategoryId &&
        subcategory.categoryId === initialCategoryId,
    )
      ? product.subcategoryId
      : "";
  const [form, setForm] = useState<ProductFormState>({
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    categoryId: initialCategoryId,
    subcategoryId: initialSubcategoryId,
    family: product?.family ?? "",
    sizeMl: String(product?.sizeMl ?? 100),
    price: product ? String(product.price) : "",
    isAvailable: product?.isAvailable ?? true,
    topNotes: product?.notes.top.join(", ") ?? "",
    heartNotes: product?.notes.heart.join(", ") ?? "",
    baseNotes: product?.notes.base.join(", ") ?? "",
    description: product?.description ?? "",
    image: product?.image ?? "",
  });

  const isEditing = Boolean(product);
  const categorySubcategories = subcategories.filter(
    (subcategory) => subcategory.categoryId === form.categoryId,
  );
  const subcategoryHint =
    categorySubcategories.length === 0
      ? "Esta categoría no tiene subcategorías disponibles. Puedes guardar sin una."
      : "Opcional. Solo se muestran las subcategorías de la categoría elegida.";

  const updateField = <Key extends keyof ProductFormState>(
    field: Key,
    value: ProductFormState[Key],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    if (field === "image" || FIELD_ORDER.includes(field as ValidatedField)) {
      const errorKey = field as ValidatedField | "image";

      setErrors((previous) => ({
        ...previous,
        [errorKey]: undefined,
      }));
    }
  };

  const handleCategoryChange = (categoryId: string) => {
    setForm((previous) => ({
      ...previous,
      categoryId,
      subcategoryId: subcategories.some(
        (subcategory) =>
          subcategory.categoryId === categoryId &&
          subcategory.id === previous.subcategoryId,
      )
        ? previous.subcategoryId
        : "",
    }));
    setErrors((previous) => ({
      ...previous,
      categoryId: undefined,
      subcategoryId: undefined,
    }));
  };

  const parsedPrice = parseDecimalInput(form.price);
  const priceHint =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? `Equivale a ${formatBsAmount(
          toBs(parsedPrice, settings.exchangeRate),
        )} a la tasa actual.`
      : "Precio de venta por unidad.";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isImageProcessing || isSubmitting) {
      return;
    }

    setSubmitError(null);

    const name = form.name.trim();
    const brand = form.brand.trim();
    const family = form.family.trim();
    const sizeMl = parseDecimalInput(form.sizeMl);
    const price = parseDecimalInput(form.price);

    const nextErrors: ProductErrors = {};

    if (!name) {
      nextErrors.name = "El nombre es obligatorio.";
    }

    if (!brand) {
      nextErrors.brand = "La marca es obligatoria.";
    }

    if (
      !form.categoryId ||
      !categories.some((category) => category.id === form.categoryId)
    ) {
      nextErrors.categoryId = "Selecciona una categoría.";
    }

    if (
      form.subcategoryId &&
      !categorySubcategories.some(
        (subcategory) => subcategory.id === form.subcategoryId,
      )
    ) {
      nextErrors.subcategoryId =
        "Selecciona una subcategoría que pertenezca a la categoría elegida.";
    }

    if (!family) {
      nextErrors.family = "Indica la familia olfativa.";
    }

    if (!Number.isInteger(sizeMl) || sizeMl <= 0) {
      nextErrors.sizeMl =
        sizeMl > 0
          ? "Usa un número entero de mililitros."
          : "Ingresa una presentación válida (mayor que 0).";
    }

    if (!Number.isFinite(price) || price <= 0) {
      nextErrors.price = "Ingresa un precio mayor que 0.";
    }

    if (imageFile) {
      if (!isAllowedImageMimeType(imageFile.type.toLowerCase())) {
        nextErrors.image =
          "La imagen optimizada no tiene un formato válido. Vuelve a seleccionarla.";
      } else if (imageFile.size > MAX_IMAGE_FILE_SIZE) {
        nextErrors.image = `La imagen optimizada pesa ${formatImageSize(imageFile.size)} y supera el límite de 1 MB. Selecciona la foto de nuevo.`;
      }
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

    const input: ProductInput = {
      id: product?.id,
      name,
      brand,
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || null,
      family,
      notes: {
        top: splitNotes(form.topNotes),
        heart: splitNotes(form.heartNotes),
        base: splitNotes(form.baseNotes),
      },
      description: form.description.trim(),
      sizeMl,
      price,
      isAvailable: form.isAvailable,
      featured: product?.featured,
      removeImage: form.image === "",
      imageFile,
    };

    const retrySubmit = () => {
      const formElement = document.getElementById("product-form");

      if (formElement instanceof HTMLFormElement) {
        formElement.requestSubmit();
      }
    };

    setIsSubmitting(true);

    try {
      const result = await saveProductAction(input);

      if (!result.ok) {
        if (result.fieldErrors) {
          setErrors(result.fieldErrors as ProductErrors);
        }

        // El diálogo usa la capa superior del navegador: el toast quedaría
        // detrás del backdrop. El error también debe verse dentro del modal.
        const notice = describeActionResultFailure(
          result,
          "No se pudo guardar el producto",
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

      notify(result.message, { tone: "success", title: "Catálogo actualizado" });
      router.refresh();
      onClose();
    } catch (error) {
      console.error("Error al guardar el producto:", error);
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
        id="product-form"
        onSubmit={handleSubmit}
        noValidate
        className={productFormStyles.form}
      >
        <div className={productFormStyles.header}>
          <div>
            <p className={productFormStyles.headerEyebrow}>Catálogo</p>
            <h2 id={titleId} className={productFormStyles.headerTitle}>
              {isEditing ? "Editar producto" : "Nuevo producto"}
            </h2>
            <p className={productFormStyles.headerDescription}>
              {isEditing
                ? "Actualiza la ficha, la disponibilidad o la fotografía de esta fragancia."
                : "Completa la ficha de la fragancia. Podrás editarla cuando quieras."}
            </p>
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label="Cerrar formulario de producto"
            className={productFormStyles.closeButton}
          >
            <X aria-hidden="true" size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className={productFormStyles.body}>
          <div className={productFormStyles.grid}>
            <FormField
              id="product-name"
              label="Nombre"
              required
              error={errors.name}
              className={productFormStyles.fullWidth}
            >
              <input
                id="product-name"
                type="text"
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Ej. Ambre Nuit"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.name)}
                aria-describedby={getFieldDescriptionId(
                  "product-name",
                  errors.name,
                )}
                className={formInputClasses(Boolean(errors.name))}
              />
            </FormField>

            <FormField
              id="product-brand"
              label="Marca"
              required
              error={errors.brand}
            >
              <input
                id="product-brand"
                type="text"
                value={form.brand}
                onChange={(event) => updateField("brand", event.target.value)}
                placeholder="Ej. Aurum Privé"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.brand)}
                aria-describedby={getFieldDescriptionId(
                  "product-brand",
                  errors.brand,
                )}
                className={formInputClasses(Boolean(errors.brand))}
              />
            </FormField>

            <FormField
              id="product-category"
              label="Categoría"
              required
              error={errors.categoryId}
              hint={
                categories.length === 0
                  ? "Crea primero una categoría desde la pestaña Categorías."
                  : undefined
              }
            >
              <select
                id="product-category"
                value={form.categoryId}
                onChange={(event) => handleCategoryChange(event.target.value)}
                required
                aria-invalid={Boolean(errors.categoryId)}
                aria-describedby={getFieldDescriptionId(
                  "product-category",
                  errors.categoryId,
                  categories.length === 0
                    ? "Crea primero una categoría desde la pestaña Categorías."
                    : undefined,
                )}
                className={formSelectClasses(Boolean(errors.categoryId))}
              >
                {categories.length === 0 ? (
                  <option value="">Sin categorías</option>
                ) : (
                  categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))
                )}
              </select>
            </FormField>

            <FormField
              id="product-subcategory"
              label="Subcategoría"
              error={errors.subcategoryId}
              hint={subcategoryHint}
            >
              <select
                id="product-subcategory"
                value={form.subcategoryId}
                onChange={(event) =>
                  updateField("subcategoryId", event.target.value)
                }
                disabled={categorySubcategories.length === 0}
                aria-invalid={Boolean(errors.subcategoryId)}
                aria-describedby={getFieldDescriptionId(
                  "product-subcategory",
                  errors.subcategoryId,
                  subcategoryHint,
                )}
                className={formSelectClasses(Boolean(errors.subcategoryId))}
              >
                <option value="">Sin subcategoría</option>
                {categorySubcategories.map((subcategory) => (
                  <option key={subcategory.id} value={subcategory.id}>
                    {subcategory.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="product-family"
              label="Familia olfativa"
              required
              error={errors.family}
            >
              <input
                id="product-family"
                type="text"
                value={form.family}
                onChange={(event) =>
                  updateField("family", event.target.value)
                }
                placeholder="Ej. Oriental ámbar"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.family)}
                aria-describedby={getFieldDescriptionId(
                  "product-family",
                  errors.family,
                )}
                className={formInputClasses(Boolean(errors.family))}
              />
            </FormField>

            <FormField
              id="product-size"
              label="Presentación (ml)"
              required
              error={errors.sizeMl}
              hint="Mililitros de la presentación."
            >
              <input
                id="product-size"
                type="text"
                inputMode="numeric"
                value={form.sizeMl}
                onChange={(event) =>
                  updateField("sizeMl", event.target.value)
                }
                placeholder="100"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.sizeMl)}
                aria-describedby={getFieldDescriptionId(
                  "product-size",
                  errors.sizeMl,
                  "Mililitros de la presentación.",
                )}
                className={formInputClasses(Boolean(errors.sizeMl))}
              />
            </FormField>

            <FormField
              id="product-price"
              label={`Precio (${settings.currency})`}
              required
              error={errors.price}
              hint={priceHint}
            >
              <input
                id="product-price"
                type="text"
                inputMode="decimal"
                value={form.price}
                onChange={(event) =>
                  updateField("price", event.target.value)
                }
                placeholder={`${CURRENCY_SYMBOLS[settings.currency]}195.00`}
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.price)}
                aria-describedby={getFieldDescriptionId(
                  "product-price",
                  errors.price,
                  priceHint,
                )}
                className={formInputClasses(Boolean(errors.price))}
              />
            </FormField>

            <fieldset
              className={cn(
                productFormStyles.availabilityField,
                productFormStyles.fullWidth,
              )}
            >
              <legend className={productFormStyles.legend}>
                Disponibilidad
              </legend>
              <label
                htmlFor="product-out-of-stock"
                className={productFormStyles.availabilityToggle}
              >
                <input
                  id="product-out-of-stock"
                  type="checkbox"
                  checked={!form.isAvailable}
                  onChange={(event) =>
                    updateField("isAvailable", !event.target.checked)
                  }
                  aria-describedby="product-out-of-stock-hint"
                  className={productFormStyles.availabilityInput}
                />
                <span
                  aria-hidden="true"
                  className={productFormStyles.availabilityTrack}
                >
                  <span className={productFormStyles.availabilityThumb} />
                </span>
                <span className={productFormStyles.availabilityText}>
                  <span className={productFormStyles.availabilityTitle}>
                    <PackageX
                      aria-hidden="true"
                      size={15}
                      strokeWidth={1.6}
                    />
                    Marcar como agotado
                  </span>
                  <span
                    id="product-out-of-stock-hint"
                    className={productFormStyles.availabilityHint}
                  >
                    {form.isAvailable
                      ? "Disponible para la venta: los clientes pueden añadirlo a la bolsa."
                      : "Se mostrará como «Agotado» en el catálogo y no se podrá añadir a la bolsa."}
                  </span>
                </span>
              </label>
            </fieldset>
          </div>

          <fieldset className={productFormStyles.section}>
            <legend className={productFormStyles.legend}>
              Pirámide olfativa
            </legend>
            <p className={productFormStyles.sectionHint}>
              Separa cada nota con comas. Estos campos son opcionales.
            </p>
            <div className={productFormStyles.notesGrid}>
              <FormField id="product-top-notes" label="Notas de salida">
                <input
                  id="product-top-notes"
                  type="text"
                  value={form.topNotes}
                  onChange={(event) =>
                    updateField("topNotes", event.target.value)
                  }
                  placeholder="Bergamota, pimienta"
                  autoComplete="off"
                  className={formInputClasses()}
                />
              </FormField>
              <FormField
                id="product-heart-notes"
                label="Notas de corazón"
              >
                <input
                  id="product-heart-notes"
                  type="text"
                  value={form.heartNotes}
                  onChange={(event) =>
                    updateField("heartNotes", event.target.value)
                  }
                  placeholder="Rosa, azafrán"
                  autoComplete="off"
                  className={formInputClasses()}
                />
              </FormField>
              <FormField id="product-base-notes" label="Notas de fondo">
                <input
                  id="product-base-notes"
                  type="text"
                  value={form.baseNotes}
                  onChange={(event) =>
                    updateField("baseNotes", event.target.value)
                  }
                  placeholder="Ámbar, sándalo"
                  autoComplete="off"
                  className={formInputClasses()}
                />
              </FormField>
            </div>
          </fieldset>

          <div className={productFormStyles.section}>
            <FormField id="product-description" label="Descripción">
              <textarea
                id="product-description"
                rows={4}
                value={form.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                placeholder="Cuenta la historia de esta fragancia, su carácter y el momento ideal para llevarla."
                className={formTextareaClasses()}
              />
            </FormField>
          </div>

          <div className={productFormStyles.section}>
            <ImageUploadField
              value={form.image}
              onChange={(image) => updateField("image", image)}
              onFileChange={setImageFile}
              variant="product"
              label="Imagen del producto"
              hint="Sube una foto desde tu galería o cámara."
              error={errors.image}
              onProcessingChange={setIsImageProcessing}
            />
          </div>
        </div>

        {submitError ? (
          <div role="alert" className={productFormStyles.submitError}>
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

        <div className={productFormStyles.footer}>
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
                  : "Crear producto"}
          </button>
        </div>
      </form>
    </LuxeDialog>
  );
}
