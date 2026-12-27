-- ============================================================================
-- PARFUMS · Datos iniciales de demostración (opcional)
-- ----------------------------------------------------------------------------
-- Requiere database/schema.sql aplicado antes. Es idempotente: puede repetirse
-- sin duplicar filas (ON CONFLICT DO NOTHING).
--
-- Uso: psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/seed.sql
--
-- Incluye la configuración base, las 4 categorías iniciales, las subcategorías
-- Dama, Caballero y Unisex de cada una, los 8 productos mock con su subcategoría y
-- pirámide olfativa, y los 3 banners. Los banners apuntan a las
-- imágenes locales de /public y los
-- productos a las URLs externas de Unsplash del modo demo. image_key queda NULL
-- hasta que esas imágenes se suban a Cloudflare R2.
--
-- No se crea ningún usuario administrador: sembrar una contraseña conocida en
-- el repositorio sería un riesgo de seguridad. Ver el final del archivo.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Configuración base (fila única id = 1)
-- ----------------------------------------------------------------------------
INSERT INTO store_settings (id, currency, exchange_rate, whatsapp_number, whatsapp_message, whatsapp_product_message, whatsapp_order_message, instagram_url, tiktok_url, facebook_url)
VALUES (
    1,
    'USD',
    36.50,
    '584121234567',
    'Hola AA PARFUMS, quisiera asesoría para elegir una fragancia.',
    'Hola AA PARFUMS, me interesa {marca} {producto} ({ml} ml). Cantidad: {cantidad}.',
    'Hola, quiero finalizar esta compra:',
    'https://www.instagram.com/aurum.parfums/',
    'https://www.tiktok.com/@aurum.parfums',
    'https://www.facebook.com/aurum.parfums'
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Categorías base (ids deterministas, iguales que en la migración)
-- ----------------------------------------------------------------------------
INSERT INTO categories (id, name, slug, sort_order)
VALUES
    ('c0000000-0000-4000-8000-000000000001', 'Dama', 'dama', 10),
    ('c0000000-0000-4000-8000-000000000002', 'Caballero', 'caballero', 20),
    ('c0000000-0000-4000-8000-000000000003', 'Unisex', 'unisex', 30),
    ('c0000000-0000-4000-8000-000000000004', 'Árabes', 'arabes', 40)
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- Subcategorías por defecto: Dama, Caballero y Unisex para todas las categorías
-- ----------------------------------------------------------------------------
INSERT INTO subcategories (category_id, name, slug, sort_order)
SELECT c.id, d.name, d.slug, d.sort_order
FROM categories c
CROSS JOIN (
    VALUES
        ('Dama', 'dama', 10),
        ('Caballero', 'caballero', 20),
        ('Unisex', 'unisex', 30)
) AS d (name, slug, sort_order)
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- Productos mock (los slugs conservan los ids del frontend)
-- ----------------------------------------------------------------------------
INSERT INTO products (id, slug, name, brand, category_id, subcategory_id, family, description, size_ml, price, is_available, featured, image_url)
VALUES
    ('a0000000-0000-4000-8000-000000000001', 'p-oud-noir-majeste', 'Oud Noir Majesté', 'Privé Collection', 'c0000000-0000-4000-8000-000000000004', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000004' AND slug = 'caballero'), 'Oud Imperial', 'Una composición nocturna e hipnótica que rinde homenaje al oro negro de Oriente. El oud ahumado de Assam se funde con rosa damascena oscura y un velo de incienso sagrado.', 100, 285.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000002', 'p-ambre-celeste', 'Ambre Céleste', 'Atelier Doré', 'c0000000-0000-4000-8000-000000000004', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000004' AND slug = 'caballero'), 'Ámbar Especiado', 'Calidez aterciopelada envuelta en especias doradas. Una estela opulenta y envolvente que evoca palacios iluminados por velas bajo el cielo del desierto.', 100, 240.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000003', 'p-nuit-de-santal', 'Nuit de Santal', 'Maison Nocturne', 'c0000000-0000-4000-8000-000000000003', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000003' AND slug = 'caballero'), 'Oriental Amaderado', 'El sándalo cremoso de Mysore se encuentra con el misterio del cedro del Atlas y un susurro de iris empolvado. Elegancia silenciosa y magnética.', 75, 260.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000004', 'p-rose-de-velours', 'Rose de Velours', 'Privé Collection', 'c0000000-0000-4000-8000-000000000001', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000001' AND slug = 'dama'), 'Floral Nocturno', 'Una rosa profunda y aterciopelada cosechada al anochecer, realzada con grosella negra y un fondo seductor de pachulí oscuro y almizcle.', 100, 225.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000005', 'p-elixir-de-sultan', 'Élixir du Sultan', 'Héritage Royal', 'c0000000-0000-4000-8000-000000000004', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000004' AND slug = 'caballero'), 'Oud Imperial', 'La joya de la casa. Un elixir majestuoso que combina oud envejecido, miel silvestre y resinas preciosas en un frasco diseñado para perdurar en la memoria.', 100, 320.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000006', 'p-cuir-imperial', 'Cuir Impérial', 'Maison Nocturne', 'c0000000-0000-4000-8000-000000000002', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000002' AND slug = 'caballero'), 'Oriental Amaderado', 'Fuerza y sofisticación en perfecta armonía. Un cuero fino y especiado suavizado por flores oscuras y maderas nobles de proyección inconfundible.', 100, 270.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000007', 'p-bergamote-dor', 'Bergamote d''Or', 'Atelier Doré', 'c0000000-0000-4000-8000-000000000003', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000003' AND slug = 'dama'), 'Cítrico Aromático', 'Frescura luminosa con alma nocturna. La bergamota de Calabria resplandece sobre un corazón aromático de té negro y un fondo elegante de ámbar claro.', 100, 195.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?auto=format&fit=crop&w=900&q=80'),
    ('a0000000-0000-4000-8000-000000000008', 'p-jasmin-minuit', 'Jasmin de Minuit', 'Héritage Royal', 'c0000000-0000-4000-8000-000000000001', (SELECT id FROM subcategories WHERE category_id = 'c0000000-0000-4000-8000-000000000001' AND slug = 'dama'), 'Floral Nocturno', 'Un tributo a la flor que solo revela su secreto bajo la luna. Jazmín sambac embriagador entrelazado con nardo cremoso y ámbar gris.', 75, 250.00, TRUE, FALSE, 'https://images.unsplash.com/photo-1587017539504-67cfbddac569?auto=format&fit=crop&w=900&q=80')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Pirámide olfativa: top = salida · heart = corazón · base = fondo
-- ----------------------------------------------------------------------------
INSERT INTO product_notes (product_id, layer, position, note)
VALUES
    ('a0000000-0000-4000-8000-000000000001', 'top', 1, 'Azafrán de Irán'),
    ('a0000000-0000-4000-8000-000000000001', 'top', 2, 'Pimienta Rosa'),
    ('a0000000-0000-4000-8000-000000000001', 'top', 3, 'Bergamota Negra'),
    ('a0000000-0000-4000-8000-000000000001', 'heart', 1, 'Oud de Assam'),
    ('a0000000-0000-4000-8000-000000000001', 'heart', 2, 'Rosa de Damasco'),
    ('a0000000-0000-4000-8000-000000000001', 'heart', 3, 'Incienso de Omán'),
    ('a0000000-0000-4000-8000-000000000001', 'base', 1, 'Ámbar Gris'),
    ('a0000000-0000-4000-8000-000000000001', 'base', 2, 'Cuero Toscano'),
    ('a0000000-0000-4000-8000-000000000001', 'base', 3, 'Madera de Sándalo'),
    ('a0000000-0000-4000-8000-000000000002', 'top', 1, 'Cardamomo Verde'),
    ('a0000000-0000-4000-8000-000000000002', 'top', 2, 'Canela de Ceilán'),
    ('a0000000-0000-4000-8000-000000000002', 'top', 3, 'Nuez Moscada'),
    ('a0000000-0000-4000-8000-000000000002', 'heart', 1, 'Resina de Ládano'),
    ('a0000000-0000-4000-8000-000000000002', 'heart', 2, 'Mirra'),
    ('a0000000-0000-4000-8000-000000000002', 'heart', 3, 'Vainilla de Madagascar'),
    ('a0000000-0000-4000-8000-000000000002', 'base', 1, 'Ámbar Dorado'),
    ('a0000000-0000-4000-8000-000000000002', 'base', 2, 'Benjuí de Siam'),
    ('a0000000-0000-4000-8000-000000000002', 'base', 3, 'Haba Tonka'),
    ('a0000000-0000-4000-8000-000000000003', 'top', 1, 'Enebro'),
    ('a0000000-0000-4000-8000-000000000003', 'top', 2, 'Ciprés Oscuro'),
    ('a0000000-0000-4000-8000-000000000003', 'top', 3, 'Pimienta Negra'),
    ('a0000000-0000-4000-8000-000000000003', 'heart', 1, 'Sándalo de Mysore'),
    ('a0000000-0000-4000-8000-000000000003', 'heart', 2, 'Iris Pallida'),
    ('a0000000-0000-4000-8000-000000000003', 'heart', 3, 'Madera de Guayaco'),
    ('a0000000-0000-4000-8000-000000000003', 'base', 1, 'Cedro del Atlas'),
    ('a0000000-0000-4000-8000-000000000003', 'base', 2, 'Vetiver Ahumado'),
    ('a0000000-0000-4000-8000-000000000003', 'base', 3, 'Almizcle Blanco'),
    ('a0000000-0000-4000-8000-000000000004', 'top', 1, 'Grosella Negra'),
    ('a0000000-0000-4000-8000-000000000004', 'top', 2, 'Lichi Oscuro'),
    ('a0000000-0000-4000-8000-000000000004', 'top', 3, 'Mandarina Roja'),
    ('a0000000-0000-4000-8000-000000000004', 'heart', 1, 'Rosa Turca'),
    ('a0000000-0000-4000-8000-000000000004', 'heart', 2, 'Jazmín Sambac'),
    ('a0000000-0000-4000-8000-000000000004', 'heart', 3, 'Geranio'),
    ('a0000000-0000-4000-8000-000000000004', 'base', 1, 'Pachulí de Indonesia'),
    ('a0000000-0000-4000-8000-000000000004', 'base', 2, 'Madera de Cachemira'),
    ('a0000000-0000-4000-8000-000000000004', 'base', 3, 'Almizcle'),
    ('a0000000-0000-4000-8000-000000000005', 'top', 1, 'Azafrán Real'),
    ('a0000000-0000-4000-8000-000000000005', 'top', 2, 'Clavo de Olor'),
    ('a0000000-0000-4000-8000-000000000005', 'top', 3, 'Naranja Amarga'),
    ('a0000000-0000-4000-8000-000000000005', 'heart', 1, 'Oud Envejecido'),
    ('a0000000-0000-4000-8000-000000000005', 'heart', 2, 'Miel de Azahar'),
    ('a0000000-0000-4000-8000-000000000005', 'heart', 3, 'Papiro'),
    ('a0000000-0000-4000-8000-000000000005', 'base', 1, 'Ámbar Gris'),
    ('a0000000-0000-4000-8000-000000000005', 'base', 2, 'Cuero Oscuro'),
    ('a0000000-0000-4000-8000-000000000005', 'base', 3, 'Vainilla Bourbon'),
    ('a0000000-0000-4000-8000-000000000006', 'top', 1, 'Tomillo Blanco'),
    ('a0000000-0000-4000-8000-000000000006', 'top', 2, 'Frambuesa Negra'),
    ('a0000000-0000-4000-8000-000000000006', 'top', 3, 'Azafrán'),
    ('a0000000-0000-4000-8000-000000000006', 'heart', 1, 'Olíbano'),
    ('a0000000-0000-4000-8000-000000000006', 'heart', 2, 'Jazmín Nocturno'),
    ('a0000000-0000-4000-8000-000000000006', 'heart', 3, 'Gamuza'),
    ('a0000000-0000-4000-8000-000000000006', 'base', 1, 'Cuero Negro'),
    ('a0000000-0000-4000-8000-000000000006', 'base', 2, 'Madera de Ámbar'),
    ('a0000000-0000-4000-8000-000000000006', 'base', 3, 'Abedul Ahumado'),
    ('a0000000-0000-4000-8000-000000000007', 'top', 1, 'Bergamota de Calabria'),
    ('a0000000-0000-4000-8000-000000000007', 'top', 2, 'Yuzu'),
    ('a0000000-0000-4000-8000-000000000007', 'top', 3, 'Neroli'),
    ('a0000000-0000-4000-8000-000000000007', 'heart', 1, 'Té Negro Ahumado'),
    ('a0000000-0000-4000-8000-000000000007', 'heart', 2, 'Lavanda Francesa'),
    ('a0000000-0000-4000-8000-000000000007', 'heart', 3, 'Salvia'),
    ('a0000000-0000-4000-8000-000000000007', 'base', 1, 'Ámbar Blanco'),
    ('a0000000-0000-4000-8000-000000000007', 'base', 2, 'Cedro de Virginia'),
    ('a0000000-0000-4000-8000-000000000007', 'base', 3, 'Vetiver'),
    ('a0000000-0000-4000-8000-000000000008', 'top', 1, 'Pera Oscura'),
    ('a0000000-0000-4000-8000-000000000008', 'top', 2, 'Pimienta Rosa'),
    ('a0000000-0000-4000-8000-000000000008', 'top', 3, 'Flor de Azahar'),
    ('a0000000-0000-4000-8000-000000000008', 'heart', 1, 'Jazmín Sambac'),
    ('a0000000-0000-4000-8000-000000000008', 'heart', 2, 'Nardo de Grasse'),
    ('a0000000-0000-4000-8000-000000000008', 'heart', 3, 'Ylang-Ylang'),
    ('a0000000-0000-4000-8000-000000000008', 'base', 1, 'Ámbar Gris'),
    ('a0000000-0000-4000-8000-000000000008', 'base', 2, 'Sándalo Australiano'),
    ('a0000000-0000-4000-8000-000000000008', 'base', 3, 'Vainilla')
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- Banners del carrusel (orden 10, 20, 30 para dejar huecos al reordenar)
-- ----------------------------------------------------------------------------
INSERT INTO banners (id, title, subtitle, button_text, link, cta_action_type, cta_action_meta, sort_order, is_active, image_url)
VALUES
    ('b0000000-0000-4000-8000-000000000001', 'El arte de lo esencial', 'Fragancias de autor para una estela que se recuerda mucho después de partir.', 'Descubrir la colección', '#catalogo', 'section', '{"section":"catalog"}'::jsonb, 10, TRUE, '/images/banners/banner-gold.jpg'),
    ('b0000000-0000-4000-8000-000000000002', 'Iconos atemporales', 'Los grandes clásicos de la alta perfumería, seleccionados para ti.', 'Ver la selección', '#catalogo', 'section', '{"section":"catalog"}'::jsonb, 20, TRUE, '/images/banners/banner-icons.jpg'),
    ('b0000000-0000-4000-8000-000000000003', 'El ritual del oud', 'Orientales profundos, especias nobles y una estela que permanece.', 'Explorar la colección', '#catalogo', 'section', '{"section":"catalog"}'::jsonb, 30, TRUE, '/images/banners/banner-oud.jpg')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Usuario administrador (NO se siembra por seguridad)
-- ----------------------------------------------------------------------------
-- El login de demostración del frontend (admin@aurum.com / Aurum2026) vive en
-- src/data/mock.ts y no debe trasladarse a la base de datos. Cuando exista la
-- autenticación real, genera un hash Argon2id o bcrypt en el servidor y crea
-- el usuario, por ejemplo:
--
--   INSERT INTO admin_users (email, password_hash)
--   VALUES ('dueno@tutienda.com', '$argon2id$v=19$m=65536,t=3,p=4$...');
--
-- El email debe ir en minúsculas (lo exige admin_users_email_normalized).

COMMIT;
