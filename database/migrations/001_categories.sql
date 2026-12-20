-- ============================================================================
-- 001_categories.sql · categorías dinámicas
-- ----------------------------------------------------------------------------
-- Migra una base creada con el esquema anterior (products.category TEXT):
--   1. Crea la tabla categories.
--   2. Inserta las 4 categorías que existían (Dama, Caballero, Unisex, Árabes).
--   3. Añade products.category_id, copia la relación y verifica que no queden
--      productos huérfanos.
--   4. Elimina la columna category y su CHECK; deja la FK ON DELETE RESTRICT.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/001_categories.sql
--
-- Es una migración de un solo uso: no la ejecutes dos veces sobre la misma base.
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. categories
-- ----------------------------------------------------------------------------
CREATE TABLE categories (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT categories_name_key UNIQUE (name),
    CONSTRAINT categories_slug_key UNIQUE (slug),
    CONSTRAINT categories_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT categories_slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT categories_sort_order_non_negative CHECK (sort_order >= 0)
);

COMMENT ON TABLE categories IS 'Categorías/líneas del catálogo, creadas y ordenadas desde el panel.';
COMMENT ON COLUMN categories.sort_order IS 'Orden ascendente de las categorías en filtros y formularios.';

CREATE UNIQUE INDEX categories_name_lower_uidx ON categories (lower(name));
CREATE INDEX categories_sort_order_idx ON categories (sort_order, name);

-- ----------------------------------------------------------------------------
-- 2. Categorías existentes (ids deterministas para que coincidan con seed.sql)
-- ----------------------------------------------------------------------------
INSERT INTO categories (id, name, slug, sort_order)
VALUES
    ('c0000000-0000-4000-8000-000000000001', 'Dama', 'dama', 10),
    ('c0000000-0000-4000-8000-000000000002', 'Caballero', 'caballero', 20),
    ('c0000000-0000-4000-8000-000000000003', 'Unisex', 'unisex', 30),
    ('c0000000-0000-4000-8000-000000000004', 'Árabes', 'arabes', 40)
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. products.category_id + copia de datos
-- ----------------------------------------------------------------------------
ALTER TABLE products ADD COLUMN category_id UUID;

UPDATE products p
SET category_id = c.id
FROM categories c
WHERE c.name = p.category;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM products WHERE category_id IS NULL) THEN
        RAISE EXCEPTION
            'Hay productos con categorías no reconocidas. Corrígelos antes de aplicar la migración.';
    END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 4. Eliminar la columna antigua y dejar la relación normalizada
-- ----------------------------------------------------------------------------
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_category_valid;
DROP INDEX IF EXISTS products_category_idx;
ALTER TABLE products DROP COLUMN category;

ALTER TABLE products ALTER COLUMN category_id SET NOT NULL;
ALTER TABLE products
    ADD CONSTRAINT products_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT;

CREATE INDEX products_category_id_idx ON products (category_id);

COMMENT ON COLUMN products.category_id IS 'Categoría del producto. ON DELETE RESTRICT impide borrar categorías con productos.';

COMMIT;
