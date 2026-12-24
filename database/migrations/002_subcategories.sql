-- ============================================================================
-- 002_subcategories.sql · subcategorías por categoría
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para una base que ya tiene las tablas
-- categories y products (esquema actual o migración 001 aplicada).
--
--   1. Crea la tabla subcategories ligada a categories.
--   2. Siembra Dama y Caballero para TODAS las categorías existentes, sin
--      duplicar filas si la migración se vuelve a ejecutar.
--   3. Añade products.subcategory_id nullable con FK ON DELETE SET NULL y un
--      índice para filtrar por subcategoría. Los productos existentes quedan
--      con subcategory_id = NULL hasta que se les asigne una.
--   4. Refuerza a nivel de base de datos que la subcategoría del producto
--      pertenezca a su categoría (además de la validación en el Server Action).
--
-- No elimina tablas ni columnas y no modifica los datos existentes.
-- ON DELETE CASCADE en subcategories.category_id: al borrar una categoría sin
-- productos se limpian sus subcategorías. Los productos no se pueden borrar en
-- cascada porque products.category_id sigue siendo ON DELETE RESTRICT.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/002_subcategories.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. subcategories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subcategories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT subcategories_category_slug_key UNIQUE (category_id, slug),
    CONSTRAINT subcategories_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT subcategories_slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT subcategories_sort_order_non_negative CHECK (sort_order >= 0)
);

COMMENT ON TABLE subcategories IS 'Subcategorías (Dama, Caballero, etc.) de cada categoría del catálogo.';
COMMENT ON COLUMN subcategories.sort_order IS 'Orden ascendente de las subcategorías dentro de su categoría.';

-- Evita duplicar una subcategoría solo por mayúsculas/minúsculas dentro de la
-- misma categoría. El slug es único por categoría (puede repetirse en otra).
CREATE UNIQUE INDEX IF NOT EXISTS subcategories_category_name_lower_uidx
    ON subcategories (category_id, lower(name));
CREATE INDEX IF NOT EXISTS subcategories_category_order_idx
    ON subcategories (category_id, sort_order, name);

-- ----------------------------------------------------------------------------
-- 2. Seed idempotente de Dama y Caballero para todas las categorías actuales
-- ----------------------------------------------------------------------------
INSERT INTO subcategories (category_id, name, slug, sort_order)
SELECT c.id, d.name, d.slug, d.sort_order
FROM categories c
CROSS JOIN (
    VALUES
        ('Dama', 'dama', 10),
        ('Caballero', 'caballero', 20)
) AS d (name, slug, sort_order)
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. products.subcategory_id + FK + índice
-- ----------------------------------------------------------------------------
ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'products_subcategory_id_fkey'
          AND conrelid = 'products'::regclass
    ) THEN
        ALTER TABLE products
            ADD CONSTRAINT products_subcategory_id_fkey
            FOREIGN KEY (subcategory_id) REFERENCES subcategories (id)
            ON DELETE SET NULL;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS products_subcategory_id_idx
    ON products (subcategory_id);

COMMENT ON COLUMN products.subcategory_id IS
    'Subcategoría opcional del producto; debe pertenecer a su category_id. ON DELETE SET NULL conserva el producto si se elimina la subcategoría.';

-- ----------------------------------------------------------------------------
-- 4. Integridad: la subcategoría debe pertenecer a la categoría del producto
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION ensure_product_subcategory_matches_category()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.subcategory_id IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM subcategories
        WHERE id = NEW.subcategory_id
          AND category_id = NEW.category_id
    ) THEN
        RAISE EXCEPTION
            'La subcategoría indicada no pertenece a la categoría del producto.'
            USING
                ERRCODE = '23514',
                CONSTRAINT = 'products_subcategory_category_check';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_subcategory_category_check ON products;
CREATE TRIGGER products_subcategory_category_check
BEFORE INSERT OR UPDATE OF category_id, subcategory_id ON products
FOR EACH ROW
EXECUTE FUNCTION ensure_product_subcategory_matches_category();

COMMIT;
