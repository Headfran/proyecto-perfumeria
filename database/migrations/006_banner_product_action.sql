-- ============================================================================
-- 006_banner_product_action.sql · acción "product" para banners
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para bases que ya tienen las columnas
-- cta_action_type / cta_action_meta de la 004_banner_actions.sql.
--
--   1. Permite cta_action_type = 'product'.
--   2. Amplía la restricción de forma para exigir:
--        {"productId":"<uuid>"}
--      La existencia del producto y la sincronización de banners.link con
--      /producto/<slug>/ se validan en la aplicación (un CHECK no puede
--      consultar otra tabla).
--
-- No modifica columnas, no borra datos ni reescribe banners existentes.
-- Re-ejecutarla vuelve a dejar las dos restricciones en el estado esperado.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/006_banner_product_action.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Familias de acción permitidas
-- ----------------------------------------------------------------------------
ALTER TABLE banners
    DROP CONSTRAINT IF EXISTS banners_cta_action_type_valid;

ALTER TABLE banners
    ADD CONSTRAINT banners_cta_action_type_valid
    CHECK (cta_action_type IN ('section', 'product', 'social', 'external'));

-- ----------------------------------------------------------------------------
-- 2. Forma mínima del destino según la familia
-- ----------------------------------------------------------------------------
ALTER TABLE banners
    DROP CONSTRAINT IF EXISTS banners_cta_action_shape;

ALTER TABLE banners
    ADD CONSTRAINT banners_cta_action_shape
    CHECK (
        (
            cta_action_type = 'section'
            AND (
                cta_action_meta->>'section' IN ('catalog', 'footer')
                OR (
                    cta_action_meta->>'section' = 'catalog_filtered'
                    AND cta_action_meta->>'categoryId'
                        ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                    AND (
                        NOT (cta_action_meta ? 'subcategory')
                        OR cta_action_meta->'subcategory' = 'null'::jsonb
                        OR (
                            jsonb_typeof(cta_action_meta->'subcategory') = 'string'
                            AND btrim(cta_action_meta->>'subcategory') <> ''
                        )
                    )
                )
            )
        )
        OR (
            cta_action_type = 'product'
            AND cta_action_meta->>'productId'
                ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        )
        OR (
            cta_action_type = 'social'
            AND cta_action_meta->>'network'
                IN ('whatsapp', 'instagram', 'facebook')
            AND (
                NOT (cta_action_meta ? 'message')
                OR jsonb_typeof(cta_action_meta->'message') = 'string'
            )
        )
        OR (
            cta_action_type = 'external'
            AND jsonb_typeof(cta_action_meta->'url') = 'string'
            AND cta_action_meta->>'url' ~* '^https?://'
        )
    );

-- ----------------------------------------------------------------------------
-- 3. Comentarios de columnas
-- ----------------------------------------------------------------------------
COMMENT ON COLUMN banners.cta_action_type IS
    'Familia de la acción del botón: section (sección de la página), product (ficha de producto), social (red social/WhatsApp) o external (URL externa).';
COMMENT ON COLUMN banners.cta_action_meta IS
    'Destino estructurado según cta_action_type. section: {"section":"catalog"|"catalog_filtered"|"footer",...}; product: {"productId":"<uuid>"}; social: {"network":"whatsapp"|"instagram"|"facebook","message"?}; external: {"url":"https://..."}.';
COMMENT ON COLUMN banners.link IS
    'Enlace heredado sincronizado con la acción (#catalogo, #footer, /producto/<slug>/ o URL http(s)); se conserva por compatibilidad.';

COMMIT;
