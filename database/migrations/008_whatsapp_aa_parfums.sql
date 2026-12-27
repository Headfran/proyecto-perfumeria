-- ============================================================================
-- 008_whatsapp_aa_parfums.sql · nombre «AA PARFUMS» en WhatsApp
-- ----------------------------------------------------------------------------
-- Migración aditiva e idempotente para bases que ya tienen las columnas de
-- mensajes de WhatsApp de la 007_whatsapp_messages.sql.
--
--   1. Actualiza los DEFAULT de whatsapp_message y whatsapp_product_message.
--   2. Reemplaza solo las filas que aún conservan exactamente los mensajes por
--      defecto antiguos ("Hola PARFUMS..."). Los mensajes personalizados no se
--      tocan.
--
-- El encabezado del pedido ("NUEVO PEDIDO - AA PARFUMS") se genera en el
-- código, por lo que no vive en la base de datos.
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/008_whatsapp_aa_parfums.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

ALTER TABLE store_settings
    ALTER COLUMN whatsapp_message SET DEFAULT
    'Hola AA PARFUMS, quisiera asesoría para elegir una fragancia.';

ALTER TABLE store_settings
    ALTER COLUMN whatsapp_product_message SET DEFAULT
    'Hola AA PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.';

UPDATE store_settings
SET whatsapp_message =
    'Hola AA PARFUMS, quisiera asesoría para elegir una fragancia.'
WHERE btrim(whatsapp_message) =
    'Hola PARFUMS, quisiera asesoría para elegir una fragancia.';

UPDATE store_settings
SET whatsapp_product_message =
    'Hola AA PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.'
WHERE btrim(whatsapp_product_message) =
    'Hola PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.';

COMMIT;
