-- ============================================================================
-- 007_whatsapp_messages.sql · mensajes automáticos de WhatsApp configurables
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para una base que ya tiene `store_settings`
-- (esquema actual o migraciones 001–006 aplicadas).
--
-- Añade tres textos editables desde Configuración del panel:
--   · whatsapp_message           → botón flotante y enlaces generales.
--   · whatsapp_product_message   → consulta de una fragancia concreta.
--   · whatsapp_order_message     → texto inicial del resumen de la bolsa.
--
-- Los valores por defecto son exactamente los mensajes que estaban fijos en
-- el código antes de esta migración, así que las filas existentes conservan
-- el comportamiento actual. No se elimina ni se renombra ninguna columna ni
-- se modifican otros datos.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/007_whatsapp_messages.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS whatsapp_message TEXT NOT NULL
    DEFAULT 'Hola PARFUMS, quisiera asesoría para elegir una fragancia.';

ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS whatsapp_product_message TEXT NOT NULL
    DEFAULT 'Hola PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.';

ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS whatsapp_order_message TEXT NOT NULL
    DEFAULT 'Hola, quiero finalizar esta compra:';

COMMENT ON COLUMN store_settings.whatsapp_message IS
    'Mensaje inicial del botón flotante y de los enlaces generales de WhatsApp. Vacío en la app = usar el valor por defecto.';
COMMENT ON COLUMN store_settings.whatsapp_product_message IS
    'Plantilla de consulta de producto. Admite {marca}, {producto}, {ml} y {cantidad}.';
COMMENT ON COLUMN store_settings.whatsapp_order_message IS
    'Texto inicial del resumen de pedido que se envía desde la bolsa.';

COMMIT;
