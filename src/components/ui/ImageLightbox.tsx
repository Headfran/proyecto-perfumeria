"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import styles from "@/components/ui/ImageLightbox.module.scss";

interface ImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
}

interface DragState {
  x: number;
  y: number;
  left: number;
  top: number;
}

/**
 * Visor de imagen a pantalla completa.
 * - Toca o haz clic en la imagen para acercar; otra vez para alejar.
 * - Acercada: desliza con el dedo (celular) o arrastra con el mouse.
 * - Escape primero aleja y luego cierra.
 */
export function ImageLightbox({ src, alt, onClose }: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }

    closeRef.current?.focus({ preventScroll: true });

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  // El padre desmonta el visor al cerrar; el cleanup del efecto cierra el <dialog>.
  const closeDialog = () => {
    onClose();
  };

  const zoomIn = (ratioX: number, ratioY: number) => {
    setZoomed(true);

    requestAnimationFrame(() => {
      const stage = stageRef.current;
      const image = imageRef.current;

      if (!stage || !image) {
        return;
      }

      stage.scrollLeft = ratioX * image.offsetWidth - stage.clientWidth / 2;
      stage.scrollTop = ratioY * image.offsetHeight - stage.clientHeight / 2;
    });
  };

  const handleStageClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    if (zoomed) {
      setZoomed(false);
      return;
    }

    const image = imageRef.current;

    if (image && event.target === image) {
      const rect = image.getBoundingClientRect();

      zoomIn(
        (event.clientX - rect.left) / rect.width,
        (event.clientY - rect.top) / rect.height,
      );
      return;
    }

    closeDialog();
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;

    suppressClickRef.current = false;

    if (!zoomed || event.pointerType !== "mouse" || !stage) {
      return;
    }

    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      left: stage.scrollLeft,
      top: stage.scrollTop,
    };
    stage.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const stage = stageRef.current;

    if (!drag || !stage) {
      return;
    }

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    if (Math.abs(dx) + Math.abs(dy) > 4) {
      suppressClickRef.current = true;
    }

    stage.scrollLeft = drag.left - dx;
    stage.scrollTop = drag.top - dy;
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Imagen ampliada: ${alt}`}
      onCancel={(event) => {
        event.preventDefault();

        if (zoomed) {
          setZoomed(false);
          return;
        }

        closeDialog();
      }}
      className={styles.dialog}
    >
      <div
        ref={stageRef}
        onClick={handleStageClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={styles.stage}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          src={src}
          alt={alt}
          draggable={false}
          className={zoomed ? styles.imageZoomed : styles.image}
        />
      </div>

      <button
        ref={closeRef}
        type="button"
        onClick={closeDialog}
        aria-label="Cerrar imagen ampliada"
        className={styles.close}
      >
        <X aria-hidden="true" size={18} strokeWidth={1.6} />
      </button>

      <div className={styles.toolbar}>
        <span className={styles.hint}>
          {zoomed ? "Desliza para mover" : "Toca para acercar"}
        </span>
        <button
          type="button"
          onClick={() => (zoomed ? setZoomed(false) : zoomIn(0.5, 0.5))}
          aria-label={zoomed ? "Alejar imagen" : "Acercar imagen"}
          className={styles.zoomToggle}
        >
          {zoomed ? (
            <ZoomOut aria-hidden="true" size={18} strokeWidth={1.6} />
          ) : (
            <ZoomIn aria-hidden="true" size={18} strokeWidth={1.6} />
          )}
        </button>
      </div>
    </dialog>
  );
}