-- ============================================================================
-- 005_update_cdn_urls.sql · migración de URLs públicas de R2 al CDN nuevo
-- ----------------------------------------------------------------------------
-- Reemplaza el host público antiguo (por ejemplo, un subdominio *.r2.dev) por
-- https://cdn.aaparfums.com en products.image_url y banners.image_url,
-- conservando intacta la ruta/nombre de cada archivo.
--
-- · image_key no se modifica: el objeto sigue viviendo en el mismo bucket.
-- · Solo se reescriben URLs cuyo host termina en .r2.dev; las URLs externas
--   (imágenes de demo, otros dominios) no se tocan.
-- · Es idempotente: al re-ejecutarla, las filas ya migradas no vuelven a
--   coincidir porque su host ya es cdn.aaparfums.com.
-- · Si tu dominio anterior era un dominio propio distinto de *.r2.dev, añade
--   su patrón a la condición WHERE (comentario al final del archivo).
--
-- Uso:
--   psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/005_update_cdn_urls.sql
--
-- HAZ UNA COPIA DE SEGURIDAD antes de aplicarla en producción.
-- ============================================================================

BEGIN;

UPDATE products
SET image_url = regexp_replace(
        image_url,
        '^https?://[^/]+',
        'https://cdn.aaparfums.com',
        'i'
    )
WHERE image_url ~* '^https?://[^/]+\.r2\.dev(/|$)';

UPDATE banners
SET image_url = regexp_replace(
        image_url,
        '^https?://[^/]+',
        'https://cdn.aaparfums.com',
        'i'
    )
WHERE image_url ~* '^https?://[^/]+\.r2\.dev(/|$)';

COMMIT;

-- Si el dominio anterior era propio (no *.r2.dev), replica los UPDATE con una
-- condición adicional. Ejemplo para https://media.tu-dominio-anterior.com:
--
-- WHERE image_url ~* '^(https?://[^/]+\.r2\.dev|https?://media\.tu-dominio-anterior\.com)(/|$)';
