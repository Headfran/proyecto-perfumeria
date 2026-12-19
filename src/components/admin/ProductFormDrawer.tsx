"use client";

import { useId, useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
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
  formInputClasses,
  formSelectClasses,
  formTextareaClasses,
} from "@/components/ui/formStyles";
import { useStore } from "@/context/StoreContext";
import {
  CURRENCY_SYMBOLS,
  formatBsAmount,
  toBs,
} from "@/lib/currency";
import { parseDecimalInput } from "@/lib/number";
import {
  PRODUCT_CATEGORIES,
  type Product,
  type ProductCategory,
  type ProductDraft,
} from "@/types";

interface ProductFormDrawerProps {
  product?: Product;
  onClose: () => void;
}

interface ProductFormState {
  name: string;
  brand: string;
  category: ProductCategory;
  family: string;
  sizeMl: string;
  price: string;
  stock: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  description: string;
  image: string;
}

type ValidatedField =
  | "name"
  | "brand"
  | "category"
  | "family"
  | "sizeMl"
  | "price"
  | "stock";

type ProductErrors = Partial<Record<ValidatedField, string>>;

const FIELD_ORDER: ValidatedField[] = [
  "name",
  "brand",
  "category",
  "family",
  "sizeMl",
  "price",
  "stock",
];

const FIELD_IDS: Record<ValidatedField, string> = {
  name: "product-name",
  brand: "product-brand",
  category: "product-category",
  family: "product-family",
  sizeMl: "product-size",
  price: "product-price",
  stock: "product-stock",
};

function splitNotes(value: string): string[] {
  return value
    .split(",")
    .map((note) => note.trim())
    .filter(Boolean);
}

export function ProductFormDrawer({
  product,
  onClose,
}: ProductFormDrawerProps) {
  const titleId = useId();
  const { saveProduct, settings } = useStore();
  const { notify } = useToast();

  const [isImageProcessing, setIsImageProcessing] = useState(false);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [form, setForm] = useState<ProductFormState>({
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "Dama",
    family: product?.family ?? "",
    sizeMl: String(product?.sizeMl ?? 100),
    price: product ? String(product.price) : "",
    stock: String(product?.stock ?? 10),
    topNotes: product?.notes.top.join(", ") ?? "",
    heartNotes: product?.notes.heart.join(", ") ?? "",
    baseNotes: product?.notes.base.join(", ") ?? "",
    description: product?.description ?? "",
    image: product?.image ?? "",
  });

  const isEditing = Boolean(product);

  const updateField = <Key extends keyof ProductFormState>(
    field: Key,
    value: ProductFormState[Key],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));

    const errorKey = field as ValidatedField;

    if (FIELD_ORDER.includes(errorKey)) {
      setErrors((previous) => ({
        ...previous,
        [errorKey]: undefined,
      }));
    }
  };

  const parsedPrice = parseDecimalInput(form.price);
  const priceHint =
    Number.isFinite(parsedPrice) && parsedPrice > 0
      ? `Equivale a ${formatBsAmount(
          toBs(parsedPrice, settings.exchangeRate),
        )} a la tasa actual.`
      : "Precio de venta por unidad.";

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isImageProcessing) {
      return;
    }

    const name = form.name.trim();
    const brand = form.brand.trim();
    const family = form.family.trim();
    const sizeMl = parseDecimalInput(form.sizeMl);
    const price = parseDecimalInput(form.price);
    const stock = parseDecimalInput(form.stock);

    const nextErrors: ProductErrors = {};

    if (!name) {
      nextErrors.name = "El nombre es obligatorio.";
    }

    if (!brand) {
      nextErrors.brand = "La marca es obligatoria.";
    }

    if (!PRODUCT_CATEGORIES.includes(form.category)) {
      nextErrors.category = "Selecciona una categoría.";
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

    if (!Number.isInteger(stock) || stock < 0) {
      nextErrors.stock =
        "El stock debe ser un número entero mayor o igual a 0.";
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

    const draft: ProductDraft = {
      id: product?.id,
      name,
      brand,
      category: form.category,
      family,
      notes: {
        top: splitNotes(form.topNotes),
        heart: splitNotes(form.heartNotes),
        base: splitNotes(form.baseNotes),
      },
      description: form.description.trim(),
      sizeMl,
      price,
      stock,
      image: form.image,
    };

    // TODO: Conectar con Server Action / R2 para guardar el producto y su imagen.
    saveProduct(draft);

    notify(
      isEditing
        ? "Los cambios del producto ya están publicados."
        : "El producto se añadió al catálogo.",
      { tone: "success", title: "Catálogo actualizado" },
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
                ? "Actualiza la ficha, el stock o la fotografía de esta fragancia."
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
              error={errors.category}
            >
              <select
                id="product-category"
                value={form.category}
                onChange={(event) =>
                  updateField(
                    "category",
                    event.target.value as ProductCategory,
                  )
                }
                required
                aria-invalid={Boolean(errors.category)}
                aria-describedby={getFieldDescriptionId(
                  "product-category",
                  errors.category,
                )}
                className={formSelectClasses(Boolean(errors.category))}
              >
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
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

            <FormField
              id="product-stock"
              label="Stock disponible"
              required
              error={errors.stock}
              hint="Usa 0 para marcarlo como agotado."
            >
              <input
                id="product-stock"
                type="text"
                inputMode="numeric"
                value={form.stock}
                onChange={(event) =>
                  updateField("stock", event.target.value)
                }
                placeholder="10"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.stock)}
                aria-describedby={getFieldDescriptionId(
                  "product-stock",
                  errors.stock,
                  "Usa 0 para marcarlo como agotado.",
                )}
                className={formInputClasses(Boolean(errors.stock))}
              />
            </FormField>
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
              variant="product"
              label="Imagen del producto"
              hint="JPG, PNG o WebP. Máximo 8 MB. Se recomienda una foto vertical (4:5)."
              onProcessingChange={setIsImageProcessing}
            />
          </div>
        </div>

        <div className={productFormStyles.footer}>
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
                : "Crear producto"}
          </button>
        </div>
      </form>
    </LuxeDialog>
  );
}
