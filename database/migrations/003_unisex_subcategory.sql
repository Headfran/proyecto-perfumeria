-- ============================================================================
-- 003_unisex_subcategory.sql · subcategoría Unisex por defecto
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para una base que ya tiene la tabla
-- subcategories (migración 002 aplicada).
--
-- Añade la subcategoría «Unisex» (slug: unisex, sort_order: 30) a todas las
-- categorías existentes, sin modificar las subcategorías ya creadas.
-- El ON CONFLICT (category_id, slug) permite re-ejecutar la migración sin
-- duplicar filas.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/003_unisex_subcategory.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

INSERT INTO subcategories (category_id, name, slug, sort_order)
SELECT c.id, 'Unisex', 'unisex', 30
FROM categories c
ON CONFLICT (category_id, slug) DO NOTHING;

COMMIT;
