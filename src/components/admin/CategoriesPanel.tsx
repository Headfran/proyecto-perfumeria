"use client";

import {
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  renameCategoryAction,
} from "@/actions/categories";
import categoriesStyles from "@/components/admin/CategoriesPanel.module.scss";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useToast } from "@/components/ui/Toast";
import {
  describeActionResultFailure,
  describeClientError,
  type ClientErrorAction,
} from "@/lib/client-errors";
import { cn } from "@/lib/utils";
import type { ActionResult, Category, Subcategory } from "@/types";

const MAX_CATEGORY_NAME_LENGTH = 60;

interface CategoriesPanelProps {
  categories: Category[];
  subcategories: Subcategory[];
}

export function CategoriesPanel({
  categories,
  subcategories,
}: CategoriesPanelProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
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
          const notice = describeActionResultFailure(
            result,
            "Categorías",
            retry,
          );

          onError?.({ message: notice.message, action: notice.action });
          notify(notice.message, {
            tone: "error",
            title: notice.title,
            action: notice.action,
          });
          return;
        }

        onSuccess?.();
        notify(result.message, { tone: "success", title: "Categorías" });
        router.refresh();
      } catch (error) {
        console.error("Error al actualizar las categorías:", error);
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

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();

    if (!name) {
      setCreateError("Escribe un nombre para la nueva categoría.");
      return;
    }

    if (name.length > MAX_CATEGORY_NAME_LENGTH) {
      setCreateError(
        `El nombre no puede superar ${MAX_CATEGORY_NAME_LENGTH} caracteres.`,
      );
      return;
    }

    setCreateError(null);
    runAction(
      () => createCategoryAction(name),
      () => setNewName(""),
    );
  };

  const startRename = (category: Category) => {
    setEditingId(category.id);
    setEditName(category.name);
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditName("");
  };

  const handleRename = (
    event: FormEvent<HTMLFormElement>,
    category: Category,
  ) => {
    event.preventDefault();
    const name = editName.trim();

    if (!name) {
      notify("El nombre de la categoría no puede estar vacío.", {
        tone: "error",
        title: "Categorías",
      });
      return;
    }

    runAction(
      () => renameCategoryAction(category.id, name),
      cancelRename,
    );
  };

  const handleMove = (category: Category, direction: -1 | 1) => {
    runAction(() => moveCategoryAction(category.id, direction));
  };

  const handleDeleteRequest = (category: Category) => {
    if (category.productCount > 0) {
      notify(
        `No se puede eliminar «${category.name}» porque tiene ${category.productCount} ${
          category.productCount === 1 ? "producto asociado" : "productos asociados"
        }. Cambia esos productos a otra categoría primero.`,
        { tone: "error", title: "Categoría con productos" },
      );
      return;
    }

    setDeleteError(null);
    setPendingDelete(category);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) {
      return;
    }

    const target = pendingDelete;
    runAction(
      () => deleteCategoryAction(target.id),
      () => setPendingDelete(null),
      setDeleteError,
    );
  };

  return (
    <div>
      <header className={categoriesStyles.header}>
        <div>
          <p className={categoriesStyles.eyebrowRow}>
            <Tags aria-hidden="true" size={14} strokeWidth={1.6} />
            <span className={categoriesStyles.eyebrow}>Catálogo</span>
          </p>
          <h1 className={categoriesStyles.title}>Líneas del catálogo</h1>
        </div>
      </header>

      <section
        aria-label="Gestionar categorías"
        className={categoriesStyles.card}
      >
        <form
          onSubmit={handleCreate}
          noValidate
          className={categoriesStyles.createForm}
        >
          <div className={categoriesStyles.createField}>
            <label htmlFor="new-category-name" className={categoriesStyles.srOnly}>
              Nombre de la nueva categoría
            </label>
            <input
              id="new-category-name"
              type="text"
              value={newName}
              onChange={(event) => {
                setNewName(event.target.value);
                setCreateError(null);
              }}
              placeholder="Ej. Nicho, Exclusivos, Edición limitada..."
              autoComplete="off"
              maxLength={MAX_CATEGORY_NAME_LENGTH}
              disabled={isPending}
              aria-invalid={Boolean(createError)}
              aria-describedby={createError ? "new-category-error" : undefined}
              className={cn(
                categoriesStyles.input,
                createError && categoriesStyles.inputError,
              )}
            />
            {createError ? (
              <p
                id="new-category-error"
                role="alert"
                className={categoriesStyles.error}
              >
                {createError}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className={buttonClasses("gold", "sm")}
          >
            <Plus aria-hidden="true" size={15} strokeWidth={1.8} />
            Añadir categoría
          </button>
        </form>

        {categories.length === 0 ? (
          <p className={categoriesStyles.emptyList}>
            Todavía no hay categorías. Añade la primera para poder clasificar
            tus productos.
          </p>
        ) : (
          <ol className={categoriesStyles.list}>
            {categories.map((category, index) => {
              const isFirst = index === 0;
              const isLast = index === categories.length - 1;
              const isEditing = editingId === category.id;
              const categorySubcategories = subcategories.filter(
                (subcategory) => subcategory.categoryId === category.id,
              );
              const productLabel =
                category.productCount === 0
                  ? "Sin productos"
                  : `${category.productCount} ${
                      category.productCount === 1 ? "producto" : "productos"
                    }`;

              return (
                <li key={category.id} className={categoriesStyles.item}>
                  <span
                    aria-hidden="true"
                    className={categoriesStyles.order}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className={categoriesStyles.itemMain}>
                    {isEditing ? (
                      <form
                        onSubmit={(event) => handleRename(event, category)}
                        noValidate
                        className={categoriesStyles.renameForm}
                      >
                        <label
                          htmlFor={`rename-category-${category.id}`}
                          className={categoriesStyles.srOnly}
                        >
                          Nuevo nombre para {category.name}
                        </label>
                        <input
                          id={`rename-category-${category.id}`}
                          type="text"
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          autoComplete="off"
                          maxLength={MAX_CATEGORY_NAME_LENGTH}
                          disabled={isPending}
                          autoFocus
                          className={categoriesStyles.input}
                        />
                        <button
                          type="submit"
                          disabled={isPending}
                          aria-label={`Guardar el nuevo nombre de ${category.name}`}
                          title="Guardar"
                          className={buttonClasses("ghost", "iconSm")}
                        >
                          <Check
                            aria-hidden="true"
                            size={16}
                            strokeWidth={1.6}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          disabled={isPending}
                          aria-label={`Cancelar el renombrado de ${category.name}`}
                          title="Cancelar"
                          className={buttonClasses("ghost", "iconSm")}
                        >
                          <X
                            aria-hidden="true"
                            size={16}
                            strokeWidth={1.6}
                          />
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className={categoriesStyles.nameRow}>
                          <span className={categoriesStyles.name}>
                            {category.name}
                          </span>
                          <span
                            className={cn(
                              categoriesStyles.countBadge,
                              category.productCount === 0 &&
                                categoriesStyles.countBadgeEmpty,
                            )}
                          >
                            {productLabel}
                          </span>
                        </div>
                        <span className={categoriesStyles.slug}>
                          /{category.slug}
                        </span>
                        {categorySubcategories.length > 0 ? (
                          <div className={categoriesStyles.subcategoryList}>
                            <span
                              className={categoriesStyles.subcategoryLabel}
                            >
                              Subcategorías
                            </span>
                            {categorySubcategories.map((subcategory) => (
                              <span
                                key={subcategory.id}
                                className={categoriesStyles.subcategoryBadge}
                              >
                                {subcategory.name}
                                {subcategory.productCount > 0
                                  ? ` · ${subcategory.productCount}`
                                  : ""}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>

                  {!isEditing ? (
                    <div className={categoriesStyles.itemActions}>
                      <button
                        type="button"
                        onClick={() => handleMove(category, -1)}
                        disabled={isFirst || isPending}
                        aria-label={`Mover ${category.name} hacia arriba`}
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
                        onClick={() => handleMove(category, 1)}
                        disabled={isLast || isPending}
                        aria-label={`Mover ${category.name} hacia abajo`}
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
                        className={categoriesStyles.actionDivider}
                      />
                      <button
                        type="button"
                        onClick={() => startRename(category)}
                        disabled={isPending}
                        aria-label={`Renombrar ${category.name}`}
                        title="Renombrar"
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
                        onClick={() => handleDeleteRequest(category)}
                        disabled={isPending}
                        aria-label={`Eliminar ${category.name}`}
                        title={
                          category.productCount > 0
                            ? "No se puede eliminar: tiene productos asociados"
                            : "Eliminar"
                        }
                        className={buttonClasses("ghostDanger", "iconSm")}
                      >
                        <Trash2
                          aria-hidden="true"
                          size={16}
                          strokeWidth={1.5}
                        />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {pendingDelete ? (
        <ConfirmDialog
          title="Eliminar categoría"
          description={`La categoría «${pendingDelete.name}» se eliminará del catálogo. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar categoría"
          confirmingLabel="Eliminando..."
          isConfirming={isPending}
          errorMessage={deleteError?.message}
          errorAction={deleteError?.action}
          onCancel={() => {
            setPendingDelete(null);
            setDeleteError(null);
          }}
          onConfirm={handleConfirmDelete}
        />
      ) : null}
    </div>
  );
}
