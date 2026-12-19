# AURUM · Perfumería de autor

Catálogo de perfumería de alta gama con estética **negro y dorado**. Incluye tienda pública, carrito con pedido por WhatsApp, login simulado y panel administrativo para gestionar tasa de cambio, productos y banners.

> Proyecto de demostración: todo el estado vive en el cliente y se persiste en `localStorage`. No hay backend real todavía.

## Stack

* **Next.js 16** (App Router) + **React 19** + **TypeScript**
* **Sass / SCSS Modules** para todo el diseño. **No se usa Tailwind CSS.**
* **lucide-react** como única librería de iconos.
* **pnpm** como gestor de paquetes.
* Build estático (`output: "export"`) listo para **Cloudflare Pages**.

## Primeros pasos

Requisitos: Node.js 20.9+ y pnpm.

```bash
pnpm install
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000).

```bash
pnpm lint
pnpm build      # genera la carpeta out/
```

## Rutas

| Ruta | Descripción |
| :--- | :--- |
| `/` | Tienda: hero con banners administrables, catálogo con buscador/filtros/orden y bolsa lateral. |
| `/admin/login` | Acceso privado de demostración. |
| `/admin` | Panel protegido en cliente: configuración, productos y banners. |

### Acceso de demostración

```text
Correo: admin@aurum.com
Contraseña: Aurum2026
```

Credenciales definidas en `src/data/mock.ts`. La sesión también se guarda en el navegador; es solo una simulación de autenticación.

## Funcionalidades

### Tienda

* **Hero/carrusel** con tres banners de ejemplo, autoplay de 5 segundos, pausa al hacer hover, pausa con foco de teclado, controles manuales y respeto por `prefers-reduced-motion`.
* **Buscador en tiempo real** compartido entre header y catálogo. Coincide por **nombre, marca, familia olfativa o notas** (salida, corazón y fondo), sin distinguir mayúsculas ni tildes.
* **Filtros por categoría**: Todos, Dama, Caballero, Unisex y Árabes. En móvil se desplazan horizontalmente.
* **Ordenamiento**: Destacados, Menor precio, Mayor precio y Nombre (A-Z).
* **Contador** de resultados y botón **Limpiar filtros** (con icono Lucide) que solo aparece cuando hay búsqueda o categoría activa.
* **Estado vacío** con icono `SearchX` y botón para restablecer filtros.
* **Tarjetas de producto**, modal de detalle con pirámide olfativa, selector de cantidad, stock y precios duales (moneda base + Bs).
* **Bolsa lateral** con control de cantidades, subtotal en moneda base, total estimado en Bs, datos opcionales del cliente y enlace de WhatsApp con el pedido formateado.
* **Pie de página** con enlaces sociales configurables y acceso discreto al panel.

La lógica de catálogo está separada en:

* `src/components/CatalogFilters/useCatalogFilters.ts`: estado, búsqueda, filtros, orden y contadores mediante `useMemo`, leyendo directamente de `StoreContext`.
* `src/components/CatalogFilters/CatalogFilters.tsx`: buscador, pills, selector de orden, contador y botón de limpiar.
* `src/lib/catalog.ts`: coincidencia de búsqueda y ordenamiento puro.
* `src/components/features/Catalog.tsx`: integración con las tarjetas, el modal y el estado vacío.

### Panel administrativo

* **Configuración**: moneda base (USD/EUR), tasa del día en Bs, WhatsApp del negocio y enlaces de Instagram/TikTok. Al guardar, los precios en Bs del catálogo y de la bolsa se recalculan al instante.
* **Productos**: búsqueda, creación, edición y eliminación. Incluye stock, notas, descripción, precio y carga de imagen con vista previa.
* **Banners**: creación, edición, eliminación y reordenamiento del carrusel. Incluye carga de imagen con vista previa.
* Los cambios se reflejan de inmediato en la tienda durante la sesión y se conservan al recargar mediante `localStorage` (clave `aurum-perfumeria-demo-v1`).

Las imágenes subidas se comprimen en el cliente (WebP con fallback a JPEG) y se guardan como data URL para que sobrevivan a una recarga en modo demo. En los handlers de guardado hay comentarios `TODO` para sustituir esto por una Server Action y Cloudflare R2.

## Arquitectura

```text
src/
├── app/
│   ├── layout.tsx              # Fuentes, metadata, providers globales
│   ├── page.tsx                # Portada
│   ├── icon.svg                # Favicon
│   └── admin/
│       ├── layout.tsx          # noindex para el panel
│       ├── page.tsx            # Panel administrativo
│       └── login/page.tsx      # Login de demostración
├── components/
│   ├── admin/                  # Login, dashboard, formularios y paneles CRUD
│   ├── CatalogFilters/         # Buscador + filtros + hook de catálogo
│   ├── features/               # Header, hero, catálogo, tarjetas, bolsa, footer
│   └── ui/                     # Botones, diálogos, toast, inputs, logo, imagen
├── context/StoreContext.tsx    # Productos, banners, carrito, tasa, sesión y persistencia
├── data/mock.ts                # 8 perfumes y 3 banners de prueba
├── lib/                        # Moneda, WhatsApp, búsqueda/orden, imágenes, enlaces, storage
├── styles/                     # Variables, mixins y estilos globales de Sass
└── types/                      # Product, Banner, CartItem, StoreSettings, etc.
```

## Sistema de diseño y estilos

* Toda la estética de componentes vive en archivos `*.module.scss`.
* La paleta, tipografías, breakpoints, radios, transiciones y sombras se editan en `src/styles/_variables.scss`.
* Los mixins reutilizables se editan en `src/styles/_mixins.scss` (`container`, `eyebrow`, `gold-text`, `focus-ring`, `ambient-gold`, `no-scrollbar`, etc.).
* `src/styles/globals.scss` contiene únicamente reset, base tipográfica, accesibilidad y estilos del documento/backdrop.
* Gracias a `next.config.ts`, las variables y mixins están disponibles automáticamente en cualquier `.scss` sin escribir `@use`.
* Fuentes con `next/font/google`: **Cormorant Garamond** (títulos y precios) e **Inter** (interfaz).

### Iconografía

Todos los iconos de la interfaz son componentes de `lucide-react` con trazo fino. No se usan emojis ni caracteres como iconos; los puntos separadores, líneas y ornamentos son elementos CSS o iconos vectoriales.

La versión instalada de `lucide-react` no incluye glifos de marca de Instagram, TikTok ni WhatsApp. Para respetar la regla de usar exclusivamente Lucide, los enlaces sociales usan `Camera`, `Music2` y `MessageCircle`, cada uno con su etiqueta accesible.

## Cloudflare Pages

El proyecto ya está preparado como sitio estático:

* `next.config.ts` tiene `output: "export"`, `trailingSlash: true` e `images.unoptimized: true`.
* `pnpm build` genera `out/`.
* En Cloudflare Pages crea un proyecto con:
  * **Build command**: `pnpm build`
  * **Build output directory**: `out`
  * **Node.js**: 20.9 o superior (recomendado 22).

Para integrar Server Actions y una sesión real en el futuro será necesario dejar de exportar estáticamente y usar el adaptador de Cloudflare para Next.js (Workers/OpenNext). Los puntos de integración ya están marcados con `TODO` en el código.

## Variables de entorno

* `NEXT_PUBLIC_SITE_URL` — URL pública para metadata/Open Graph (opcional; por defecto se usa el placeholder de `layout.tsx`).

## Créditos de imágenes de demostración

Las marcas, envases y fotografías son propiedad de sus titulares y se usan como referencia visual del prototipo. Sustitúyelos por material propio con derechos de uso antes de publicar.

* Unsplash: [Chanel N°5](https://images.unsplash.com/photo-1541643600914-78b084683601), [Black Opium](https://images.unsplash.com/photo-1600612253971-422e7f7faeb6), [Bleu de Chanel](https://images.unsplash.com/photo-1523293182086-7651a899d37f), [Versace Eros](https://images.unsplash.com/photo-1587017539504-67cfbddac569), [perfume dorado](https://images.unsplash.com/photo-1588405748880-12d1d2a59f75) y [bodegón de perfumes](https://images.unsplash.com/photo-1615634260167-c8cdede054de).
* Pexels: [Honeymoon (Anis Salmani)](https://www.pexels.com/photo/a-bottle-of-perfume-11711807/), [Oud Mood (McFollis)](https://www.pexels.com/photo/38721545/) y [Turath (Nawf Al Maqbali)](https://www.pexels.com/photo/17155333/).
