"use client";

import {
  useId,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import uploadStyles from "@/components/admin/ImageUploadField.module.scss";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import {
  formErrorClasses,
  formHintClasses,
  formLabelClasses,
} from "@/components/ui/formStyles";
import {
  compressBannerImage,
  compressProductImage,
} from "@/lib/imageCompression";
import { cn } from "@/lib/utils";

interface ImageUploadFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Recibe el archivo listo para subir al guardar. */
  onFileChange?: (file: File | null) => void;
  variant?: "product" | "banner";
  label?: string;
  hint?: string;
  error?: string;
  onProcessingChange?: (processing: boolean) => void;
}

const DEFAULT_HINT = "Sube una foto desde tu galería o cámara.";

// En iOS, el selector de Fotos filtra de forma fiable solo con image/*.
// El formato real se valida después por magic bytes antes de decodificar.
const ACCEPTED_IMAGE_TYPES = "image/*";

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }

      reject(new Error("No se pudo leer la imagen."));
    };

    reader.onerror = () =>
      reject(
        reader.error ?? new Error("No se pudo leer la imagen."),
      );

    reader.readAsDataURL(file);
  });
}

/** Deja pintar el estado "Optimizando" antes del trabajo pesado de la foto. */
function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
      return;
    }

    setTimeout(resolve, 0);
  });
}

export function ImageUploadField({
  value,
  onChange,
  onFileChange,
  variant = "product",
  label = "Imagen",
  hint = DEFAULT_HINT,
  error,
  onProcessingChange,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setLocalError(null);
    setIsProcessing(true);
    onProcessingChange?.(true);

    try {
      // En móvil conviene repintar el spinner antes de decodificar la foto.
      await yieldToBrowser();

      // Obligatorio: toda foto se redimensiona y optimiza a WebP o JPEG
      // (< 1 MB) antes de guardarla o enviarla al servidor.
      const compressed =
        variant === "banner"
          ? await compressBannerImage(file)
          : await compressProductImage(file);
      const dataUrl = await readAsDataUrl(compressed.file);

      onFileChange?.(compressed.file);
      onChange(dataUrl);
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? error.message
          : "No se pudo procesar la imagen.",
      );
    } finally {
      setIsProcessing(false);
      onProcessingChange?.(false);
    }
  };

  const handleRemove = () => {
    setLocalError(null);
    onFileChange?.(null);
    onChange("");
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (file) {
      void handleFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (!isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    if (isProcessing) {
      return;
    }

    const file = event.dataTransfer.files?.[0];

    if (file) {
      void handleFile(file);
    }
  };

  const displayError = localError ?? error;
  const descriptionId = displayError
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;

  return (
    <div className={uploadStyles.root}>
      <div className={uploadStyles.labelRow}>
        <label htmlFor={inputId} className={formLabelClasses}>
          {label}
        </label>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          id={inputId}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          onChange={handleInputChange}
          disabled={isProcessing}
          aria-invalid={Boolean(displayError)}
          aria-describedby={descriptionId}
          className={uploadStyles.srOnly}
        />

        {value ? (
          <div className={uploadStyles.previewWrap}>
            <div
              className={cn(
                uploadStyles.previewFrame,
                variant === "banner"
                  ? uploadStyles.previewBanner
                  : uploadStyles.previewProduct,
                isDragging && uploadStyles.previewFrameActive,
              )}
            >
              <MediaImage
                src={value}
                alt="Vista previa de la imagen seleccionada"
                sizes={variant === "banner" ? "448px" : "128px"}
                fallbackLabel="Vista previa"
              />

              {isProcessing ? (
                <div className={uploadStyles.processingOverlay}>
                  <Loader2
                    aria-hidden="true"
                    size={20}
                    strokeWidth={1.6}
                    className={uploadStyles.spin}
                  />
                  <span className={uploadStyles.processingText}>
                    Procesando
                  </span>
                </div>
              ) : null}
            </div>

            <div className={uploadStyles.actions}>
              <label
                htmlFor={inputId}
                className={buttonClasses(
                  "quiet",
                  "sm",
                  cn(
                    uploadStyles.changeLabel,
                    isProcessing && uploadStyles.changeLabelBusy,
                  ),
                )}
              >
                Cambiar imagen
              </label>
              <button
                type="button"
                onClick={handleRemove}
                disabled={isProcessing}
                className={buttonClasses("ghost", "sm")}
              >
                Quitar
              </button>
            </div>
          </div>
        ) : (
          <label
            htmlFor={inputId}
            className={cn(
              uploadStyles.dropzone,
              isDragging && uploadStyles.dropzoneActive,
              isProcessing && uploadStyles.dropzoneBusy,
            )}
          >
            <span className={uploadStyles.iconWrap}>
              {isProcessing ? (
                <Loader2
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.6}
                  className={uploadStyles.spin}
                />
              ) : (
                <ImagePlus
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.5}
                />
              )}
            </span>
            <span className={uploadStyles.dropTitle}>
              {isProcessing
                ? "Procesando imagen..."
                : "Haz clic o arrastra una imagen aquí"}
            </span>
          </label>
        )}
      </div>

      {displayError ? (
        <p id={descriptionId} role="alert" className={formErrorClasses}>
          {displayError}
        </p>
      ) : hint ? (
        <p id={descriptionId} className={formHintClasses}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
