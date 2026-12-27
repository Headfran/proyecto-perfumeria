"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Images,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  deleteBannerAction,
  moveBannerAction,
  setBannerActiveAction,
} from "@/actions/banners";
import { BannerFormDrawer } from "@/components/admin/BannerFormDrawer";
import bannersStyles from "@/components/admin/BannersPanel.module.scss";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MediaImage } from "@/components/ui/MediaImage";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import { describeBannerAction } from "@/lib/banner-actions";
import {
  describeActionResultFailure,
  describeClientError,
  type ClientErrorAction,
} from "@/lib/client-errors";
import { cn } from "@/lib/utils";
import type {
  ActionResult,
  Banner,
  Category,
  ProductOption,
  StoreSettings,
  Subcategory,
} from "@/types";

type BannerEditor =
  | { mode: "create" }
  | { mode: "edit"; banner: Banner };

interface BannersPanelProps {
  banners: Banner[];
  categories: Category[];
  subcategories: Subcategory[];
  productOptions: ProductOption[];
  settings: StoreSettings;
}

export function BannersPanel({
  banners,
  categories,
  subcategories,
  productOptions,
  settings,
}: BannersPanelProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editor, setEditor] = useState<BannerEditor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Banner | null>(null);
  const [deleteError, setDeleteError] = useState<{
    message: string;
    action?: ClientErrorAction;
  } | null>(null);

  const runAction = (
    action: () => Promise<ActionResult<unknown>>,
    onSuccess?: () => void,
    onError?: (
      feedback: { message: string; action?: ClientErrorAction } | null,
    ) => void,
  ) => {
    if (isPending) {
      return;
    }

    const retry = () => runAction(action, onSuccess, onError);

    onError?.(null);

    startTransition(async () => {
      try {
        const result = await action();

        if (!result.ok) {
          const notice = describeActionResultFailure(result, "Banners", retry);

          onError?.({ message: notice.message, action: notice.action });
          notify(notice.message, {
            tone: "error",
            title: notice.title,
            action: notice.action,
          });
          return;
        }

        onSuccess?.();
        notify(result.message, { tone: "success", title: "Banners" });
        router.refresh();
      } catch (error) {
        console.error("Error al actualizar los banners:", error);
        const feedback = describeClientError(error, retry);

        onError?.({
          message: feedback.message,
          action: feedback.action,
        });
        notify(feedback.message, {
          tone: "error",
          title: feedback.title,
          action: feedback.action,
        });
      }
    });
  };

  const requestDelete = (banner: Banner) => {
    setDeleteError(null);
    setPendingDelete(banner);
  };

  const handleDelete = () => {
    if (!pendingDelete) {
      return;
    }

    const target = pendingDelete;
    runAction(
      () => deleteBannerAction(target.id),
      () => setPendingDelete(null),
      setDeleteError,
    );
  };

  return (
    <div>
      <header className={bannersStyles.header}>
        <div>
          <p className={bannersStyles.eyebrowLabel}>Carrusel</p>
          <h1 className={bannersStyles.title}>Banners publicitarios</h1>
          <p className={bannersStyles.description}>
            Edita las piezas del carrusel principal, cambia su orden o añade
            una nueva campaña. Solo los banners activos se muestran en la
            tienda; los cambios se reflejan al instante.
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
                        <span
                          className={cn(
                            bannersStyles.statusBadge,
                            banner.isActive
                              ? bannersStyles.statusActive
                              : bannersStyles.statusInactive,
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={bannersStyles.statusDot}
                          />
                          {banner.isActive ? "Activo" : "Inactivo"}
                        </span>
                      </p>
                      <h2 className={bannersStyles.itemTitle}>
                        {banner.title}
                      </h2>
                    </div>

                    <div className={bannersStyles.itemActions}>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(() => moveBannerAction(banner.id, -1))
                        }
                        disabled={isFirst || isPending}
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
                        onClick={() =>
                          runAction(() => moveBannerAction(banner.id, 1))
                        }
                        disabled={isLast || isPending}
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
                          runAction(() =>
                            setBannerActiveAction(
                              banner.id,
                              !banner.isActive,
                            ),
                          )
                        }
                        disabled={isPending}
                        aria-label={
                          banner.isActive
                            ? `Desactivar ${banner.title}`
                            : `Activar ${banner.title}`
                        }
                        aria-pressed={banner.isActive}
                        title={
                          banner.isActive
                            ? "Desactivar (ocultar del carrusel)"
                            : "Activar en el carrusel"
                        }
                        className={buttonClasses("ghost", "iconSm")}
                      >
                        {banner.isActive ? (
                          <Eye
                            aria-hidden="true"
                            size={16}
                            strokeWidth={1.5}
                          />
                        ) : (
                          <EyeOff
                            aria-hidden="true"
                            size={16}
                            strokeWidth={1.5}
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditor({ mode: "edit", banner })
                        }
                        aria-label={`Editar ${banner.title}`}
                        title="Editar"
                        disabled={isPending}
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
                        onClick={() => requestDelete(banner)}
                        aria-label={`Eliminar ${banner.title}`}
                        title="Eliminar"
                        disabled={isPending}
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
                      Destino:{" "}
                      <span
                        className={cn(
                          bannersStyles.metaValue,
                          bannersStyles.metaValueLink,
                        )}
                      >
                        {describeBannerAction(
                          banner,
                          settings,
                          categories,
                          subcategories,
                          productOptions,
                        )}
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
          categories={categories}
          subcategories={subcategories}
          productOptions={productOptions}
          settings={settings}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="Eliminar banner"
          description={`El banner “${pendingDelete.title}” desaparecerá del carrusel y su imagen se eliminará de R2. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar banner"
          confirmingLabel="Eliminando..."
          isConfirming={isPending}
          errorMessage={deleteError?.message}
          errorAction={deleteError?.action}
          onCancel={() => {
            setPendingDelete(null);
            setDeleteError(null);
          }}
          onConfirm={handleDelete}
        />
      ) : null}
    </div>
  );
}
