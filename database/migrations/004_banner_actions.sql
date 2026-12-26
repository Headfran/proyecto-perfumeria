-- ============================================================================
-- 004_banner_actions.sql · acciones/destinos estructurados de los banners
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para una base que ya tiene `banners` y
-- `store_settings` (esquema actual o migraciones 001–003 aplicadas).
--
--   1. Añade banners.cta_action_type y banners.cta_action_meta (JSONB).
--      Los banners existentes quedan con la acción por defecto
--      {"section":"catalog"} (ir al catálogo general). Si un banner antiguo
--      tenía una URL http(s) o #footer en `link`, se conserva ese destino.
--   2. Añade store_settings.facebook_url para los botones que abren Facebook.
--   3. Añade restricciones CHECK para que la acción guardada sea siempre una
--      de las tres familias válidas: section, social o external.
--
-- `banners.link` se mantiene: la aplicación lo sincroniza con la acción para
-- que los consumidores antiguos sigan funcionando. No se elimina ni se
-- renombra ninguna columna ni se borran datos.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/004_banner_actions.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. banners: acción estructurada
-- ----------------------------------------------------------------------------
ALTER TABLE banners
    ADD COLUMN IF NOT EXISTS cta_action_type TEXT NOT NULL DEFAULT 'section';
ALTER TABLE banners
    ADD COLUMN IF NOT EXISTS cta_action_meta JSONB NOT NULL
    DEFAULT '{"section":"catalog"}'::jsonb;

-- Conserva el destino de banners antiguos con URL externa o pie de página.
-- La condición sobre la acción por defecto hace que re-ejecutar la migración
-- no pise acciones que el administrador ya haya personalizado.
UPDATE banners
SET cta_action_type = 'external',
    cta_action_meta = jsonb_build_object('url', btrim(link))
WHERE cta_action_type = 'section'
  AND cta_action_meta = '{"section":"catalog"}'::jsonb
  AND link ~* '^https?://';

UPDATE banners
SET cta_action_type = 'section',
    cta_action_meta = '{"section":"footer"}'::jsonb
WHERE cta_action_type = 'section'
  AND cta_action_meta = '{"section":"catalog"}'::jsonb
  AND btrim(link) = '#footer';

-- ----------------------------------------------------------------------------
-- 2. store_settings: URL de Facebook (opcional, como Instagram o TikTok)
-- ----------------------------------------------------------------------------
ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS facebook_url TEXT NOT NULL DEFAULT '';

-- ----------------------------------------------------------------------------
-- 3. Restricciones (solo se crean si no existen)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'banners_cta_action_type_valid'
          AND conrelid = 'banners'::regclass
    ) THEN
        ALTER TABLE banners
            ADD CONSTRAINT banners_cta_action_type_valid
            CHECK (cta_action_type IN ('section', 'social', 'external'));
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'banners_cta_action_meta_object'
          AND conrelid = 'banners'::regclass
    ) THEN
        ALTER TABLE banners
            ADD CONSTRAINT banners_cta_action_meta_object
            CHECK (jsonb_typeof(cta_action_meta) = 'object');
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'banners_cta_action_shape'
          AND conrelid = 'banners'::regclass
    ) THEN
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
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'store_settings_facebook_url_format'
          AND conrelid = 'store_settings'::regclass
    ) THEN
        ALTER TABLE store_settings
            ADD CONSTRAINT store_settings_facebook_url_format
            CHECK (facebook_url = '' OR facebook_url ~* '^https?://');
    END IF;
END
$$;

COMMENT ON COLUMN banners.cta_action_type IS
    'Familia de la acción del botón: section (sección de la página), social (red social/WhatsApp) o external (URL externa).';
COMMENT ON COLUMN banners.cta_action_meta IS
    'Destino estructurado según cta_action_type. section: {"section":"catalog"|"catalog_filtered"|"footer",...}; social: {"network":"whatsapp"|"instagram"|"facebook","message"?}; external: {"url":"https://..."}.';
COMMENT ON COLUMN banners.link IS
    'Enlace heredado sincronizado con la acción (#catalogo, #footer o URL http(s)); se conserva por compatibilidad.';
COMMENT ON COLUMN store_settings.facebook_url IS
    'URL pública de Facebook usada en el pie de tienda y en los botones de banners que abren Facebook.';

COMMIT;
