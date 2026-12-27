-- ============================================================================
-- PARFUMS · Esquema de base de datos PostgreSQL
-- ============================================================================
-- Propuesta de modelado relacional para la tienda. No incluye conexión, API
-- ni Server Actions: este archivo solo crea la estructura y sus restricciones.
--
-- Requisitos
--   · PostgreSQL 13 o superior (gen_random_uuid() viene incluido desde PG 13).
--   · Ejecutar sobre una base de datos vacía.
--
-- Uso (sin Docker)
--   createdb parfums
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/schema.sql
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/seed.sql  -- datos demo (opcional)
--
-- Criterios de diseño
--   · snake_case; importes con NUMERIC (nunca float); fechas con TIMESTAMPTZ.
--   · Normalización: las notas olfativas (listas ordenadas) viven en
--     product_notes, no en columnas repetidas ni en JSON.
--   · Imágenes en Cloudflare R2: la base de datos solo guarda metadatos.
--       image_url -> URL pública/CDN que consume el frontend.
--       image_key -> clave del objeto dentro del bucket (p. ej.
--                    'products/<uuid>/oud-noir.webp') para borrarlo o
--                    reemplazarlo desde el servidor.
--     La base de datos no borra objetos de R2. Al reemplazar o eliminar una
--     imagen, la capa de aplicación debe borrar el objeto usando el image_key
--     anterior. image_key es NULL cuando la imagen no vive en R2 (por ejemplo,
--     las URLs externas de Unsplash del modo demo).
--   · El dueño inicia sesión con email; admin_users guarda solo el hash de la
--     contraseña (Argon2id o bcrypt). Nunca se almacena la contraseña en claro.
--   · featured todavía no se edita desde el panel: se incluye preparado para
--     el orden "Destacados" del catálogo.
--   · Las categorías son dinámicas: products.category_id referencia a
--     categories con ON DELETE RESTRICT (no se borra una categoría con productos).
--   · Las subcategorías pertenecen a una categoría (ON DELETE CASCADE). Cada
--     categoría nueva recibe Dama y Caballero desde el panel o el seed.
--     products.subcategory_id es nullable y ON DELETE SET NULL para conservar
--     los productos existentes; un trigger impide mezclar categorías.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Función reutilizable: mantiene updated_at al día en cada UPDATE.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- categories · líneas olfativas gestionables desde /admin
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

-- Evita categorías duplicadas solo por mayúsculas/minúsculas.
CREATE UNIQUE INDEX categories_name_lower_uidx ON categories (lower(name));
CREATE INDEX categories_sort_order_idx ON categories (sort_order, name);

-- ----------------------------------------------------------------------------
-- subcategories · división opcional dentro de cada categoría (Dama, Caballero,
-- etc.). El slug es único por categoría, no globalmente.
-- ----------------------------------------------------------------------------
CREATE TABLE subcategories (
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

-- Evita subcategorías duplicadas solo por mayúsculas/minúsculas dentro de la
-- misma categoría. El slug puede repetirse en categorías distintas.
CREATE UNIQUE INDEX subcategories_category_name_lower_uidx
    ON subcategories (category_id, lower(name));
CREATE INDEX subcategories_category_order_idx
    ON subcategories (category_id, sort_order, name);

-- ----------------------------------------------------------------------------
-- products · catálogo de fragancias
-- ----------------------------------------------------------------------------
CREATE TABLE products (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Identificador legible y estable para URLs. Los ids del mock se conservan
    -- aquí para facilitar la futura integración.
    slug          TEXT NOT NULL,
    name          TEXT NOT NULL,
    brand         TEXT NOT NULL,
    category_id   UUID NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
    -- Subcategoría opcional. Debe pertenecer a la categoría; si se elimina la
    -- subcategoría el producto sigue existiendo con subcategory_id = NULL.
    subcategory_id UUID,
    family        TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    size_ml       INTEGER NOT NULL,
    -- Precio en la moneda base definida en store_settings.currency.
    price         NUMERIC(12, 2) NOT NULL,
    -- Disponibilidad manual: FALSE = "Agotado". No existe stock numérico.
    is_available  BOOLEAN NOT NULL DEFAULT TRUE,
    -- No está expuesto aún en el frontend; listo para el orden "Destacados".
    featured      BOOLEAN NOT NULL DEFAULT FALSE,
    -- Imagen en Cloudflare R2: URL pública/CDN y clave del objeto en el bucket
    -- (NULL si la imagen no vive en R2, por ejemplo una URL externa del demo).
    image_url     TEXT,
    image_key     TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT products_slug_key UNIQUE (slug),
    CONSTRAINT products_slug_format
        CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT products_name_not_blank CHECK (btrim(name) <> ''),
    CONSTRAINT products_brand_not_blank CHECK (btrim(brand) <> ''),
    CONSTRAINT products_family_not_blank CHECK (btrim(family) <> ''),
    CONSTRAINT products_size_ml_positive CHECK (size_ml > 0),
    CONSTRAINT products_price_positive CHECK (price > 0),
    CONSTRAINT products_image_url_not_blank
        CHECK (image_url IS NULL OR btrim(image_url) <> ''),
    CONSTRAINT products_image_key_not_blank
        CHECK (image_key IS NULL OR btrim(image_key) <> ''),
    CONSTRAINT products_image_key_requires_url
        CHECK (image_key IS NULL OR image_url IS NOT NULL),
    CONSTRAINT products_subcategory_id_fkey
        FOREIGN KEY (subcategory_id) REFERENCES subcategories (id)
        ON DELETE SET NULL
);

COMMENT ON TABLE products IS 'Catálogo de fragancias de la tienda.';
COMMENT ON COLUMN products.is_available IS 'Disponibilidad manual. FALSE = Agotado y no se puede añadir a la bolsa.';
COMMENT ON COLUMN products.featured IS 'Preparado para el orden "Destacados"; aún no se edita desde el panel.';
COMMENT ON COLUMN products.image_url IS 'URL pública/CDN de la imagen (Cloudflare R2 o URL externa).';
COMMENT ON COLUMN products.image_key IS 'Clave del objeto en Cloudflare R2 para borrarlo o reemplazarlo; NULL si no está en R2.';
COMMENT ON COLUMN products.subcategory_id IS 'Subcategoría opcional del producto; debe pertenecer a su category_id. ON DELETE SET NULL conserva el producto si se elimina la subcategoría.';

-- ----------------------------------------------------------------------------
-- Integridad: una FK simple no puede comparar category_id con la categoría de
-- la subcategoría, así que el trigger lo garantiza también fuera del panel.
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

CREATE TRIGGER products_subcategory_category_check
BEFORE INSERT OR UPDATE OF category_id, subcategory_id ON products
FOR EACH ROW
EXECUTE FUNCTION ensure_product_subcategory_matches_category();

-- ----------------------------------------------------------------------------
-- product_notes · pirámide olfativa normalizada (una fila por nota)
-- layer: 'top' = salida · 'heart' = corazón · 'base' = fondo
-- ----------------------------------------------------------------------------
CREATE TABLE product_notes (
    product_id  UUID NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    layer       TEXT NOT NULL,
    position    SMALLINT NOT NULL,
    note        TEXT NOT NULL,

    PRIMARY KEY (product_id, layer, position),
    CONSTRAINT product_notes_layer_valid
        CHECK (layer IN ('top', 'heart', 'base')),
    CONSTRAINT product_notes_position_positive CHECK (position > 0),
    CONSTRAINT product_notes_note_not_blank CHECK (btrim(note) <> ''),
    CONSTRAINT product_notes_layer_note_key UNIQUE (product_id, layer, note)
);

COMMENT ON TABLE product_notes IS 'Notas olfativas ordenadas por capa: top (salida), heart (corazón) y base (fondo).';

-- ----------------------------------------------------------------------------
-- banners · piezas del carrusel principal
-- ----------------------------------------------------------------------------
CREATE TABLE banners (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title        TEXT NOT NULL,
    subtitle     TEXT NOT NULL DEFAULT '',
    button_text  TEXT NOT NULL DEFAULT '',
    link         TEXT NOT NULL DEFAULT '',
    -- Acción estructurada del botón: section | product | social | external.
    -- cta_action_meta guarda el destino según la familia (ver comentarios abajo).
    cta_action_type TEXT NOT NULL DEFAULT 'section',
    cta_action_meta JSONB NOT NULL DEFAULT '{"section":"catalog"}'::jsonb,
    -- Menor valor = aparece primero en el carrusel. El panel reordena esta columna.
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    image_url    TEXT NOT NULL,
    image_key    TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT banners_title_not_blank CHECK (btrim(title) <> ''),
    CONSTRAINT banners_sort_order_non_negative CHECK (sort_order >= 0),
    CONSTRAINT banners_image_url_not_blank CHECK (btrim(image_url) <> ''),
    CONSTRAINT banners_image_key_not_blank
        CHECK (image_key IS NULL OR btrim(image_key) <> ''),
    -- Un botón visible necesita un destino.
    CONSTRAINT banners_button_requires_link
        CHECK (btrim(button_text) = '' OR btrim(link) <> ''),
    -- Enlaces permitidos: ancla (#...), ruta interna (/...) o URL http(s).
    -- Se rechazan esquemas peligrosos como javascript: o data:.
    CONSTRAINT banners_link_safe
        CHECK (link = '' OR link ~* '^(#|/|https?://)'),
    CONSTRAINT banners_cta_action_type_valid
        CHECK (cta_action_type IN ('section', 'product', 'social', 'external')),
    CONSTRAINT banners_cta_action_meta_object
        CHECK (jsonb_typeof(cta_action_meta) = 'object'),
    -- Cada familia exige la forma mínima de su destino. La aplicación valida
    -- además que la categoría/subcategoría exista y que la URL sea segura.
    CONSTRAINT banners_cta_action_shape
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
        )
);

COMMENT ON TABLE banners IS 'Banners del carrusel principal de la tienda.';
COMMENT ON COLUMN banners.sort_order IS 'Orden ascendente dentro del carrusel.';
COMMENT ON COLUMN banners.image_key IS 'Clave del objeto en Cloudflare R2 para borrarlo o reemplazarlo; NULL si no está en R2.';
COMMENT ON COLUMN banners.cta_action_type IS 'Familia de la acción del botón: section (sección de la página), product (ficha de producto), social (red social/WhatsApp) o external (URL externa).';
COMMENT ON COLUMN banners.cta_action_meta IS 'Destino estructurado según cta_action_type. section: {"section":"catalog"|"catalog_filtered"|"footer",...}; product: {"productId":"<uuid>"}; social: {"network":"whatsapp"|"instagram"|"facebook","message"?}; external: {"url":"https://..."}.';
COMMENT ON COLUMN banners.link IS 'Enlace heredado sincronizado con la acción (#catalogo, #footer, /producto/<slug>/ o URL http(s)); se conserva por compatibilidad.';

-- ----------------------------------------------------------------------------
-- store_settings · configuración de la tienda (fila única, id = 1)
-- ----------------------------------------------------------------------------
CREATE TABLE store_settings (
    id               SMALLINT PRIMARY KEY DEFAULT 1,
    currency         TEXT NOT NULL DEFAULT 'USD',
    -- Bolívares por cada unidad de la moneda base.
    exchange_rate    NUMERIC(14, 4) NOT NULL,
    whatsapp_number  TEXT NOT NULL,
    whatsapp_message TEXT NOT NULL
        DEFAULT 'Hola AA PARFUMS, quisiera asesoría para elegir una fragancia.',
    whatsapp_product_message TEXT NOT NULL
        DEFAULT 'Hola AA PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.',
    whatsapp_order_message TEXT NOT NULL
        DEFAULT 'Hola, quiero finalizar esta compra:',
    instagram_url    TEXT NOT NULL DEFAULT '',
    tiktok_url       TEXT NOT NULL DEFAULT '',
    facebook_url     TEXT NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- El PRIMARY KEY + este CHECK garantizan que solo exista la fila id = 1.
    CONSTRAINT store_settings_single_row CHECK (id = 1),
    CONSTRAINT store_settings_currency_valid CHECK (currency IN ('USD', 'EUR')),
    CONSTRAINT store_settings_exchange_rate_positive CHECK (exchange_rate > 0),
    -- Mismo criterio que isValidWhatsAppNumber(): de 10 a 15 dígitos.
    CONSTRAINT store_settings_whatsapp_format
        CHECK (whatsapp_number ~ '^[0-9]{10,15}$'),
    CONSTRAINT store_settings_instagram_url_format
        CHECK (instagram_url = '' OR instagram_url ~* '^https?://'),
    CONSTRAINT store_settings_tiktok_url_format
        CHECK (tiktok_url = '' OR tiktok_url ~* '^https?://'),
    CONSTRAINT store_settings_facebook_url_format
        CHECK (facebook_url = '' OR facebook_url ~* '^https?://')
);

COMMENT ON TABLE store_settings IS 'Configuración de la tienda. Una única fila (id = 1).';
COMMENT ON COLUMN store_settings.exchange_rate IS 'Bolívares por cada unidad de currency (USD o EUR).';
COMMENT ON COLUMN store_settings.whatsapp_message IS 'Mensaje inicial del botón flotante y de los enlaces generales de WhatsApp.';
COMMENT ON COLUMN store_settings.whatsapp_product_message IS 'Plantilla de consulta de producto. Admite {marca}, {producto}, {ml} y {cantidad}.';
COMMENT ON COLUMN store_settings.whatsapp_order_message IS 'Texto inicial del resumen de pedido que se envía desde la bolsa.';
COMMENT ON COLUMN store_settings.facebook_url IS 'URL pública de Facebook usada en los botones de banners que abren Facebook.';

-- ----------------------------------------------------------------------------
-- admin_users · acceso al panel (dueño / administradores)
-- ----------------------------------------------------------------------------
CREATE TABLE admin_users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Login único. Se guarda en minúsculas para evitar duplicados por mayúsculas.
    email         TEXT NOT NULL,
    -- Hash Argon2id o bcrypt generado en el servidor. Nunca la contraseña en claro.
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT admin_users_email_key UNIQUE (email),
    CONSTRAINT admin_users_email_normalized
        CHECK (email = btrim(email) AND email = lower(email)),
    CONSTRAINT admin_users_email_format
        CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
    CONSTRAINT admin_users_password_hash_length
        CHECK (char_length(password_hash) >= 20)
);

COMMENT ON TABLE admin_users IS 'Acceso al panel administrativo. Solo se guarda el hash de la contraseña (Argon2id o bcrypt).';

-- ----------------------------------------------------------------------------
-- Triggers de updated_at
-- ----------------------------------------------------------------------------
CREATE TRIGGER products_set_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER banners_set_updated_at
BEFORE UPDATE ON banners
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER store_settings_set_updated_at
BEFORE UPDATE ON store_settings
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- Índices
-- ----------------------------------------------------------------------------

-- Catálogo: filtro por categoría, disponibilidad y orden por precio.
CREATE INDEX products_category_id_idx ON products (category_id);
CREATE INDEX products_subcategory_id_idx ON products (subcategory_id);
CREATE INDEX products_availability_idx ON products (is_available);
CREATE INDEX products_price_idx ON products (price);

-- Sección de destacados disponibles.
CREATE INDEX products_featured_idx ON products (created_at DESC)
    WHERE featured AND is_available;

-- Búsqueda por nota (comparaciones exactas sin distinguir mayúsculas).
CREATE INDEX product_notes_note_idx ON product_notes (lower(note));

-- Un mismo objeto de R2 no debe quedar referenciado por dos filas.
CREATE UNIQUE INDEX products_image_key_uidx ON products (image_key)
    WHERE image_key IS NOT NULL;
CREATE UNIQUE INDEX banners_image_key_uidx ON banners (image_key)
    WHERE image_key IS NOT NULL;

-- Carrusel: orden de los banners activos (consulta pública) y del listado del
-- panel (incluye inactivos).
CREATE INDEX banners_active_order_idx ON banners (sort_order) WHERE is_active;
CREATE INDEX banners_sort_order_idx ON banners (sort_order);

COMMIT;
