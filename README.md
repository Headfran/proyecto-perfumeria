# PARFUMS · Perfumería de autor

Catálogo de perfumería de alta gama con estética **negro y dorado**. Tienda pública, bolsa con pedido por WhatsApp y panel de administración con CRUD real para productos, banners, categorías, configuración y carga de imágenes en Cloudflare R2.

El backend corre en **Cloudflare Workers** con **`@opennextjs/cloudflare`**, **PostgreSQL vía Hyperdrive**, **R2** y **Server Actions** autenticadas. Ya no es un export estático ni un demo con `localStorage`: únicamente la bolsa de compra se conserva en el navegador.

## Stack

* **Next.js 16** (App Router) + **React 19** + **TypeScript**
* **Sass / SCSS Modules** para todo el diseño. **No se usa Tailwind CSS.**
* **lucide-react** como única librería de iconos.
* **PostgreSQL** con `pg` (Hyperdrive en producción, `DATABASE_URL` en desarrollo).
* **Cloudflare R2** con `aws4fetch` (sin `@aws-sdk/client-s3`).
* **`jose`** para JWT de sesión y **`bcryptjs`** para las contraseñas.
* **`@opennextjs/cloudflare`** + **Wrangler** para desplegar en Cloudflare Workers.
* **pnpm** como gestor de paquetes.

## Requisitos

* Node.js 20.9 o superior y pnpm.
* PostgreSQL 13 o superior.
* Para desplegar: cuenta de Cloudflare con Workers, R2 y Hyperdrive, y `wrangler` autenticado.

## Puesta en marcha local

### 1. Dependencias

```bash
pnpm install
```

### 2. Base de datos

Para una base nueva:

```bash
createdb parfums
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/schema.sql
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/seed.sql  # datos demo opcionales
```

Si ya tenías la base creada con el esquema anterior (con `products.category TEXT`), aplica primero la migración de categorías —**haz una copia de seguridad antes**— y no ejecutes `schema.sql` de nuevo:

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/001_categories.sql
```

Después —o directamente si tu base ya tiene `categories` pero aún no tiene subcategorías— aplica las migraciones aditivas e idempotentes de subcategorías:

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/002_subcategories.sql
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/003_unisex_subcategory.sql
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/004_banner_actions.sql
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/seed.sql  # opcional, idempotente
```

La migración `002_subcategories.sql` crea `subcategories`, siembra **Dama** y **Caballero** para cada categoría existente, añade `products.subcategory_id` nullable con `ON DELETE SET NULL` y su índice. Los productos existentes conservan `subcategory_id = NULL` hasta que se les asigne una subcategoría desde el panel. La migración `003_unisex_subcategory.sql` añade **Unisex** a todas las categorías existentes. `004_banner_actions.sql` añade las acciones estructuradas de los banners. Todas son seguras de re-ejecutar y pueden probarse primero en una copia de la base.

Después de cambiar `R2_PUBLIC_URL` al CDN nuevo (por ejemplo `https://cdn.aaparfums.com`), reescribe las URLs ya guardadas en `products.image_url` y `banners.image_url` conservando la ruta de cada archivo:

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/005_update_cdn_urls.sql
```

La migración `005_update_cdn_urls.sql` es idempotente: sustituye el host antiguo `*.r2.dev` por `https://cdn.aaparfums.com` y no toca `image_key`, las URLs externas ni las filas ya migradas. Las fotos nuevas se suben con el valor de `R2_PUBLIC_URL`; no hay dominios antiguos escritos en el código.

Para habilitar la acción **“Ir a un producto específico”** en los banners, aplica la migración aditiva e idempotente `006_banner_product_action.sql`. Requiere la `004_banner_actions.sql` y debe ejecutarse con el usuario dueño de `banners` (por ejemplo `postgres`):

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/006_banner_product_action.sql
```

La `006_banner_product_action.sql` amplía las restricciones `CHECK` de `cta_action_type` y `cta_action_meta` para aceptar `{"productId":"<uuid>"}`. El enlace `/producto/<slug>/` se sincroniza desde la aplicación al guardar el banner.

Para que los mensajes automáticos de WhatsApp (botón flotante, consulta de producto y resumen de la bolsa) sean editables desde Configuración, aplica la migración aditiva e idempotente `007_whatsapp_messages.sql`. Los valores por defecto son los mensajes que antes estaban fijos en el código:

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/007_whatsapp_messages.sql
```

La `007_whatsapp_messages.sql` añade `store_settings.whatsapp_message`, `whatsapp_product_message` y `whatsapp_order_message`. Se puede re-ejecutar sin perder los mensajes ya personalizados.

Para mostrar **AA PARFUMS** en los mensajes automáticos de WhatsApp (sin cambiar el wordmark visual), aplica la migración aditiva e idempotente `008_whatsapp_aa_parfums.sql`:

```bash
psql -U postgres -d parfums -v ON_ERROR_STOP=1 -f database/migrations/008_whatsapp_aa_parfums.sql
```

La `008_whatsapp_aa_parfums.sql` actualiza los valores por defecto y solo reemplaza las filas que aún conservan exactamente los mensajes antiguos `"Hola PARFUMS..."`; los mensajes personalizados no se modifican.

### 3. Variables de entorno

Copia `.env.example` a `.env.local` y rellena los valores:

```bash
# PowerShell
Copy-Item .env.example .env.local
# bash
cp .env.example .env.local
```

Como mínimo para desarrollo: `DATABASE_URL` y `AUTH_SECRET` (32 caracteres o más; por ejemplo `openssl rand -base64 32`). Para subir imágenes, rellena también las cinco variables `R2_*`.

### 4. Crear el dueño del panel

No existe registro público. El dueño se crea desde el CLI, que hashea la contraseña con bcrypt e inserta/actualiza la fila en `admin_users`:

```bash
pnpm create-admin -- --email dueno@mitienda.com --password "MiClaveSegura123"
```

Sin argumentos pide los datos por consola (la contraseña no se muestra). También acepta `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Usa `DATABASE_URL` con una conexión directa a PostgreSQL, no el binding de Hyperdrive.

### 5. Arrancar

```bash
pnpm dev
```

* Tienda pública: `http://localhost:3000`
* Panel: `http://localhost:3000/admin` → redirige a `/admin/login` si no hay sesión.

> En producción la cookie de sesión se emite con `Secure`. En desarrollo se omite para permitir HTTP local; si usas `next start` local por una IP sin HTTPS, el navegador podría no guardarla, así que usa `localhost` o HTTPS.

## Scripts

| Comando | Qué hace |
| :--- | :--- |
| `pnpm dev` | Servidor de desarrollo de Next.js (usa `DATABASE_URL`). |
| `pnpm build` | Build de producción de Next.js. |
| `pnpm lint` | ESLint. |
| `pnpm exec tsc --noEmit` | Comprobación de TypeScript. |
| `pnpm start` | Servidor de Next.js con el build de producción. |
| `pnpm cf:build` | Genera el worker de OpenNext en `.open-next/`. |
| `pnpm cf:preview` | Construye y previsualiza el Worker en Wrangler (`wrangler dev`). |
| `pnpm cf:deploy` | Construye y despliega en Cloudflare Workers. |
| `pnpm create-admin` | Crea el dueño o cambia su contraseña. |

## Arquitectura

```text
src/
├── actions/                  # Server Actions ("use server")
│   ├── auth.ts               # loginAction / logoutAction
│   ├── catalog.ts            # storefront, página del catálogo, bolsa y similares
│   ├── products.ts           # CRUD de productos + página/búsqueda del panel
│   ├── banners.ts            # guardar, reordenar, activar/desactivar, eliminar
│   ├── categories.ts         # CRUD de categorías; al crear inserta Dama, Caballero y Unisex
│   └── settings.ts           # store_settings
├── app/
│   ├── page.tsx              # portada dinámica: lee PostgreSQL y monta StoreProvider
│   ├── error.tsx             # pantalla de error clasificada (sin conexión, versión, timeout...)
│   └── admin/
│       ├── layout.tsx        # metadata noindex
│       ├── error.tsx         # mismo tratamiento de errores dentro del panel
│       ├── login/page.tsx    # login (redirige a /admin si ya hay sesión)
│       └── (dashboard)/      # layout protegido + página /admin
├── components/
│   ├── admin/                # login, dashboard, paneles y formularios
│   ├── CatalogFilters/       # buscador, pills dinámicos, orden
│   ├── features/             # hero/carrusel, catálogo, tarjetas, modal, bolsa...
│   └── ui/                   # botones, diálogos, toast, inputs, imagen...
├── context/StoreContext.tsx  # datos del servidor + bolsa/búsqueda en cliente
├── lib/
│   ├── db.ts                 # pg + Hyperdrive / DATABASE_URL + logging de errores
│   ├── client-errors.ts      # clasificación de errores en cliente (offline/versión/timeout)
│   ├── error-details.ts      # extrae mensaje, código PostgreSQL, constraint y digest
│   ├── server-log.ts         # logging estructurado en una línea JSON
│   ├── auth.ts               # JWT, cookie, bcrypt
│   ├── storage/r2.ts         # uploadImage / deleteImage / validateImageForUpload
│   ├── product-queries.ts    # LIMIT/OFFSET, filtros, búsqueda y totales en PostgreSQL
│   ├── imageCompression.ts   # Canvas → WebP (< 1 MB)
│   ├── imageRules.ts         # límites y MIME compartidos cliente/servidor
│   ├── storage.ts            # solo la bolsa en localStorage
│   ├── slug.ts, validation.ts, revalidate.ts, ...
├── styles/                   # variables, mixins y estilos globales de Sass
└── types/                    # Product, Category, Banner, StoreSettings, ...
database/
├── schema.sql                # esquema completo (incluye categories y subcategories)
├── migrations/001_categories.sql
├── migrations/002_subcategories.sql
├── migrations/003_unisex_subcategory.sql
├── migrations/004_banner_actions.sql
├── migrations/005_update_cdn_urls.sql
├── migrations/006_banner_product_action.sql
├── migrations/007_whatsapp_messages.sql
├── migrations/008_whatsapp_aa_parfums.sql
└── seed.sql                  # 4 categorías, 12 subcategorías, 8 productos, 72 notas, 3 banners y settings
```

### Flujo de datos

* `src/app/page.tsx` es dinámico (`force-dynamic`): llama a `getStorefrontData()` y pasa la primera página del catálogo (12 productos, con notas, categoría y subcategoría), categorías, subcategorías, banners activos ordenados y `store_settings` a `StoreProvider`.
* El catálogo público pagina en servidor (`LIMIT`/`OFFSET`) con `getCatalogPage`: filtros de categoría, subcategoría, búsqueda y orden, más el total coincidente. La página se vuelve a 1 al cambiar cualquier filtro o búsqueda. La bolsa guarda ids y pide al servidor solo los productos que necesita; las fragancias similares también se consultan bajo demanda.
* El carrito, la búsqueda y los datos del pedido viven en el cliente. La bolsa se guarda en `localStorage`; el catálogo siempre viene de PostgreSQL. El filtro público es dependiente de la categoría y, con «Todos», permite filtrar directamente Dama / Caballero / Unisex (por slug) entre todas las categorías. La búsqueda de texto incluye el nombre de la categoría y de la subcategoría, sin distinguir tildes ni mayúsculas.
* El panel (`/admin`) está en un route group protegido por `getSession()` en su layout. `getAdminDashboardData()` también valida la sesión y devuelve todos los banners (activos e inactivos) y la primera página de productos (15). `ProductsPanel` busca y pagina en servidor con `getAdminProductsPage`.
* Cada Server Action administrativa verifica la sesión antes de validar, tocar la base o subir a R2.
* Tras cada mutación se llama a `revalidatePath("/")` y `revalidatePath("/admin")`.

### Server Actions

| Acción | Descripción |
| :--- | :--- |
| `loginAction` / `logoutAction` | Autentican contra `admin_users` y gestionan la cookie de sesión. |
| `getStorefrontData` | Lectura pública: categorías, subcategorías, banners activos, settings y primera página del catálogo. No expone `image_key`. |
| `getCatalogPage` | Página pública del catálogo (`LIMIT`/`OFFSET`) con filtros, búsqueda, orden, totales y contadores de categoría/subcategoría. |
| `getProductsByIds` / `getSimilarProducts` | Productos puntuales de la bolsa y fragancias similares bajo demanda. |
| `getAdminDashboardData` | Lectura del panel (requiere sesión): banners inactivos, primera página de productos y total del catálogo. |
| `getAdminProductsPage` | Página/búsqueda de productos del panel (`LIMIT`/`OFFSET`), solo para sesiones válidas. |
| `saveProductAction` / `deleteProductAction` | Crear/editar/eliminar productos. Valida en servidor que la subcategoría (opcional) pertenezca a la categoría seleccionada. Las notas se reemplazan con `DELETE` + `INSERT` dentro de la misma transacción. |
| `saveBannerAction` / `moveBannerAction` / `setBannerActiveAction` / `deleteBannerAction` | CRUD de banners, orden por `sort_order` y estado activo. |
| `createCategoryAction` / `renameCategoryAction` / `moveCategoryAction` / `deleteCategoryAction` | Categorías dinámicas con slug único y orden. Al crear una categoría se insertan en la misma transacción las subcategorías Dama, Caballero y Unisex. |
| `saveSettingsAction` | Moneda base (USD/EUR), tasa, WhatsApp, mensajes automáticos de WhatsApp y redes sociales. |

Los errores inesperados de Server Actions, del endpoint `/api/catalog` y de la capa de base de datos se registran como una línea JSON con `event`, `action`/`route` y `error` (`name`, `message`, `code` de PostgreSQL, `constraint`, `digest` y `stack`). En Cloudflare se pueden seguir con `pnpm exec wrangler tail` y filtrar por `event` o `code`. En el cliente, los fallos se clasifican entre sin conexión, nueva versión desplegada (Server Action obsoleto), timeout de base de datos y error del servidor, con acciones de **Reintentar** o **Recargar** cuando aplica.

### Categorías dinámicas

La tabla `categories` alimenta los pills de filtro del catálogo público, el `<select>` del formulario de producto y la sección **Categorías** del panel. `products.category_id` es una FK `ON DELETE RESTRICT`: si una categoría tiene productos, la acción devuelve un mensaje claro y el panel también lo avisa.

### Subcategorías

* `subcategories` tiene `id`, `category_id` (FK a `categories` con `ON DELETE CASCADE`), `name`, `slug`, `sort_order` y `created_at`; `unique(category_id, slug)` permite el mismo slug en categorías distintas y un índice único por `lower(name)` evita duplicados por mayúsculas dentro de la misma categoría.
* Las migraciones `002_subcategories.sql` (Dama y Caballero) y `003_unisex_subcategory.sql` (Unisex), junto con `seed.sql` (las tres), siembran **Dama**, **Caballero** y **Unisex** para todas las categorías existentes con `ON CONFLICT DO NOTHING`. `createCategoryAction` crea automáticamente esas tres subcategorías para cada categoría nueva. El panel las muestra bajo cada categoría.
* `products.subcategory_id` es nullable, con FK `ON DELETE SET NULL` e índice. Los productos existentes no se tocan. Un trigger `products_subcategory_category_check` refuerza que la subcategoría pertenezca a la categoría del producto; `saveProductAction` lo valida antes dentro de la transacción y devuelve un error de campo `subcategoryId` si no coincide.
* En el formulario de producto el selector de subcategoría solo muestra las de la categoría elegida, incluye «Sin subcategoría» y se limpia al cambiar a una categoría donde la subcategoría anterior no existe. En la tienda, el filtro y los contadores se actualizan por categoría/subcategoría y el estado vacío explica el caso; las tarjetas y el detalle muestran `Categoría · Subcategoría` cuando aplica.

### Imágenes: compresión cliente + R2

1. `ImageUploadField` ejecuta `src/lib/imageCompression.ts` antes de guardar: convierte siempre a **WebP**, redimensiona manteniendo proporción (máx. **1200 px** de ancho en productos y **1920 px** en banners) y baja la calidad desde `0.85` hasta lograr ≤ 600 KB (límite duro < 1 MB). Si hace falta, reduce dimensiones. Muestra tamaño original, tamaño optimizado, dimensiones y calidad.
2. Al guardar, el formulario envía el `File` optimizado a la Server Action. La acción llama a `validateImageForUpload` —MIME `image/webp|jpeg|png` y tamaño máximo `1024 * 1024` bytes— antes de subir a R2.
3. `uploadImage(file, folder)` usa `aws4fetch`, guarda con `Cache-Control: public, max-age=31536000, immutable` y devuelve `{ imageUrl, imageKey }`. La BD guarda ambas columnas.
4. Al reemplazar una imagen o eliminar un producto/banner se llama a `deleteImage(oldImageKey)` después de confirmar la transacción. Si la subida tuvo éxito pero falla la base, se borra la imagen nueva para no dejar huérfanos. Un fallo al borrar el objeto antiguo se registra sin invalidar el guardado.
5. Las imágenes se suben desde el servidor, por lo que R2 no necesita CORS para el navegador.

`next.config.ts` sube `experimental.serverActions.bodySizeLimit` a `2mb` para dar margen al archivo de casi 1 MB más el resto del payload; la validación estricta de 1 MB sigue en la acción.

### Autenticación

* Solo existe el acceso del dueño; no hay endpoint de registro.
* Contraseña: hash bcrypt (coste 12) en `admin_users.password_hash`; nunca se guarda en claro. El script `scripts/create-admin.mjs` hace el hash e inserta/actualiza.
* Sesión: JWT HS256 firmado con `jose` y `AUTH_SECRET` (mínimo 32 caracteres), con `sub`, `email`, `issuer`, `audience`, `iat` y expiración de 24 horas.
* Cookie: `parfums_session`, `HttpOnly`, `Secure` en producción, `SameSite=Lax`, `Path=/`, `Max-Age` de 24 horas.
* El layout protegido de `/admin` redirige a `/admin/login`; todas las acciones administrativas vuelven a comprobar la sesión en servidor y devuelven `SESSION_EXPIRED` si ya no es válida.
* `POST /api/auth/refresh` valida la sesión actual y emite un JWT y una cookie nuevos por otras 24 horas. El panel lo llama en silencio cada 30 minutos y al volver a enfocar o hacer visible la pestaña.

### Base de datos

* `categories`: `id UUID`, `name UNIQUE`, `slug UNIQUE`, `sort_order`, `created_at`; índice único sobre `lower(name)`.
* `subcategories`: `id UUID`, `category_id UUID REFERENCES categories(id) ON DELETE CASCADE`, `name`, `slug`, `sort_order`, `created_at`; `UNIQUE (category_id, slug)` e índice único sobre `(category_id, lower(name))`.
* `products`: `category_id UUID REFERENCES categories(id) ON DELETE RESTRICT`, `subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL`, `price NUMERIC(12,2)`, `size_ml`, `is_available BOOLEAN`, `featured`, `image_url`, `image_key`, timestamps.
* `product_notes`: pirámide olfativa normalizada por `(product_id, layer, position)` con `layer IN ('top','heart','base')` y `ON DELETE CASCADE`.
* `banners`: textos, `link`, `sort_order`, `is_active`, `image_url`, `image_key`, timestamps.
* `store_settings`: fila única (`id = 1`), moneda `USD|EUR`, tasa, WhatsApp, mensajes automáticos de WhatsApp, Instagram y TikTok.
* `admin_users`: email único normalizado en minúsculas y `password_hash`.
* `database/seed.sql` es idempotente: 4 categorías, 12 subcategorías por defecto, 8 productos (con subcategoría asignada en una base nueva), 72 notas, 3 banners y la configuración base. No siembra ningún administrador.

### Verificación

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

El esquema, las migraciones y las consultas se validaron contra PostgreSQL embebido (PGlite), incluyendo las migraciones 002 y 003 desde una base con datos, su idempotencia, el seed, `ON DELETE SET NULL`, la limpieza en cascada de subcategorías y la integridad categoría/subcategoría.

## Despliegue en Cloudflare Workers

1. Autentica Wrangler:

   ```bash
   pnpm exec wrangler login
   ```

2. Crea el bucket de R2 (o usa uno existente) y el Hyperdrive apuntando a tu PostgreSQL:

   ```bash
   pnpm exec wrangler r2 bucket create parfums-images
   pnpm exec wrangler hyperdrive create parfums-db --connection-string="postgres://usuario:clave@host:5432/parfums"
   ```

3. Edita `wrangler.jsonc`:
   * `hyperdrive[0].id`: el ID que devolvió `hyperdrive create` (sustituye los ceros).
   * `hyperdrive[0].localConnectionString`: tu PostgreSQL local si vas a previsualizar con Wrangler.
   * `vars.R2_ACCOUNT_ID`, `vars.R2_BUCKET_NAME`, `vars.R2_PUBLIC_URL`: tus valores reales (por ejemplo `https://cdn.aaparfums.com`, sin barra final).
   * Si cambias `name`, actualiza también `services[0].service` (`WORKER_SELF_REFERENCE`).

4. Configura los secretos (no van en `wrangler.jsonc`):

   ```bash
   pnpm exec wrangler secret put AUTH_SECRET
   pnpm exec wrangler secret put R2_ACCESS_KEY_ID
   pnpm exec wrangler secret put R2_SECRET_ACCESS_KEY
   ```

5. Aplica `database/schema.sql` (o las migraciones `001_categories.sql`, `002_subcategories.sql`, `003_unisex_subcategory.sql`, `004_banner_actions.sql`, `005_update_cdn_urls.sql`, `006_banner_product_action.sql`, `007_whatsapp_messages.sql` y `008_whatsapp_aa_parfums.sql` si la base ya existía, en ese orden) y crea el dueño con `pnpm create-admin` usando la conexión directa a PostgreSQL.

6. Construye y despliega:

   ```bash
   pnpm cf:build
   pnpm cf:deploy
   ```

   Para probar el Worker en local: copia `.dev.vars.example` a `.dev.vars`, rellena los secretos y ejecuta `pnpm cf:preview`.

> OpenNext avisa de que su soporte en Windows no es completo: el build puede fallar al crear symlinks (EPERM) en `.open-next`. Usa WSL, Linux/macOS o CI para `cf:build`/`cf:deploy`. Con `next dev` y `DATABASE_URL` no se ve afectado.

### Variables de entorno

| Variable | Uso |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | URL pública para metadata/Open Graph (opcional). |
| `DATABASE_URL` | Conexión directa a PostgreSQL en desarrollo local (`next dev`). No es necesaria en el Worker. |
| `AUTH_SECRET` | Secreto de firma JWT, mínimo 32 caracteres. Obligatorio. |
| `R2_ACCOUNT_ID` | ID de la cuenta de Cloudflare. |
| `R2_ACCESS_KEY_ID` | Access Key ID del token S3 de R2. |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key del token (nunca con prefijo `NEXT_PUBLIC_`). |
| `R2_BUCKET_NAME` | Nombre del bucket de imágenes. |
| `R2_PUBLIC_URL` | URL pública/CDN del bucket (por ejemplo `https://cdn.aaparfums.com`), sin barra final. Es la única base de las URLs nuevas. |

`src/lib/db.ts` usa `DATABASE_URL` en `next dev` y, en el Worker/preview de Cloudflare, el `connectionString` del binding `HYPERDRIVE`. Cada operación abre un `Client` de `pg` y lo cierra al terminar; Hyperdrive mantiene el pool real.

## Créditos de imágenes de demostración

Las marcas, envases y fotografías del seed son propiedad de sus titulares y se usan como referencia visual. Sustitúyelos por material propio con derechos de uso antes de publicar. Las URLs del seed apuntan a Unsplash y las de los banners a `/public/images/banners`.
