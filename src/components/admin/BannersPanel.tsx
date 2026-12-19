"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Images,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { BannerFormDrawer } from "@/components/admin/BannerFormDrawer";
import bannersStyles from "@/components/admin/BannersPanel.module.scss";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/context/StoreContext";
import { cn } from "@/lib/utils";
import type { Banner } from "@/types";

type BannerEditor =
  | { mode: "create" }
  | { mode: "edit"; banner: Banner };

export function BannersPanel() {
  const { banners, deleteBanner, moveBanner } = useStore();
  const { notify } = useToast();
  const [editor, setEditor] = useState<BannerEditor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Banner | null>(null);

  const handleDelete = () => {
    if (!pendingDelete) {
      return;
    }

    // TODO: Conectar con Server Action / R2 para eliminar el banner.
    deleteBanner(pendingDelete.id);
    notify("El banner fue eliminado del carrusel.", {
      tone: "success",
      title: "Banner eliminado",
    });
    setPendingDelete(null);
  };

  return (
    <div>
      <header className={bannersStyles.header}>
        <div>
          <p className={bannersStyles.eyebrowLabel}>Carrusel</p>
          <h1 className={bannersStyles.title}>Banners publicitarios</h1>
          <p className={bannersStyles.description}>
            Edita las piezas del carrusel principal, cambia su orden o añade
            una nueva campaña. Los cambios se ven al instante en la tienda.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditor({ mode: "create" })}
          className={buttonClasses("gold", "md", bannersStyles.newButton)}
        >
          <Plus aria-hidden="true" size={16} strokeWidth={1.8} />
          Nuevo banner
        </button>
      </header>

      {banners.length === 0 ? (
        <div className={bannersStyles.empty}>
          <div className={bannersStyles.emptyIconWrap}>
            <Images
              aria-hidden="true"
              size={24}
              strokeWidth={1.4}
            />
          </div>
          <h2 className={bannersStyles.emptyTitle}>
            El carrusel está vacío
          </h2>
          <p className={bannersStyles.emptyText}>
            Añade un primer banner para darle la bienvenida a tu colección.
          </p>
          <button
            type="button"
            onClick={() => setEditor({ mode: "create" })}
            className={buttonClasses("outline", "sm", bannersStyles.emptyAction)}
          >
            Crear primer banner
          </button>
        </div>
      ) : (
        <ol className={bannersStyles.list}>
          {banners.map((banner, index) => {
            const isFirst = index === 0;
            const isLast = index === banners.length - 1;

            return (
              <li key={banner.id} className={bannersStyles.item}>
                <div className={bannersStyles.thumb}>
                  <MediaImage
                    src={banner.image}
                    alt={banner.title}
                    sizes="(min-width: 640px) 220px, 100vw"
                    fallbackLabel="Banner"
                  />
                  <span className={bannersStyles.thumbBadge}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                <div className={bannersStyles.content}>
                  <div className={bannersStyles.itemHeader}>
                    <div className={bannersStyles.itemTitleBlock}>
                      <p className={bannersStyles.itemLabel}>
                        Banner {String(index + 1).padStart(2, "0")}
                      </p>
                      <h2 className={bannersStyles.itemTitle}>
                        {banner.title}
                      </h2>
                    </div>

                    <div className={bannersStyles.itemActions}>
                      <button
                        type="button"
                        onClick={() => moveBanner(banner.id, -1)}
                        disabled={isFirst}
                        aria-label={`Mover ${banner.title} hacia arriba`}
                        title="Mover arriba"
                        className={buttonClasses("ghost", "iconSm")}
                      >
                        <ArrowUp
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBanner(banner.id, 1)}
                        disabled={isLast}
                        aria-label={`Mover ${banner.title} hacia abajo`}
                        title="Mover abajo"
                        className={buttonClasses("ghost", "iconSm")}
                      >
                        <ArrowDown
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      </button>
                      <span
                        aria-hidden="true"
                        className={bannersStyles.actionDivider}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditor({ mode: "edit", banner })
                        }
                        aria-label={`Editar ${banner.title}`}
                        title="Editar"
                        className={buttonClasses("ghost", "iconSm")}
                      >
                        <Pencil
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(banner)}
                        aria-label={`Eliminar ${banner.title}`}
                        title="Eliminar"
                        className={buttonClasses("ghostDanger", "iconSm")}
                      >
                        <Trash2
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      </button>
                    </div>
                  </div>

                  {banner.subtitle ? (
                    <p className={bannersStyles.itemDescription}>
                      {banner.subtitle}
                    </p>
                  ) : null}

                  <div className={bannersStyles.itemMeta}>
                    <span>
                      Botón:{" "}
                      <span className={bannersStyles.metaValue}>
                        {banner.buttonText || "sin botón"}
                      </span>
                    </span>
                    <span>
                      Enlace:{" "}
                      <span
                        className={cn(
                          bannersStyles.metaValue,
                          bannersStyles.metaValueLink,
                        )}
                      >
                        {banner.link || "sin enlace"}
                      </span>
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {editor ? (
        <BannerFormDrawer
          key={editor.mode === "edit" ? editor.banner.id : "new"}
          banner={editor.mode === "edit" ? editor.banner : undefined}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Eliminar banner"
          description={`El banner “${pendingDelete.title}” desaparecerá del carrusel. Si es el único, la portada mostrará el diseño editorial de respaldo.`}
          confirmLabel="Eliminar banner"
          onCancel={() => setPendingDelete(null)}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
