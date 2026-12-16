# Proyecto Perfumería

Aplicación web desarrollada con **Next.js (App Router)**, **TypeScript** y **Sass (SCSS Modules)**.

---

## Requisitos previos

* **Node.js** (v20 o superior)
* **pnpm** (gestor de paquetes del proyecto — **no usar `npm` ni `yarn`** para evitar conflictos con `pnpm-lock.yaml`).

Si no tienes `pnpm` instalado, actívalo en tu terminal con:

```bash
corepack enable pnpm
```

---

## Primeros pasos

1. **Clonar el repositorio e instalar dependencias:**

```bash
git clone git@github.com:Headfran/proyecto-perfumeria.git
cd proyecto-perfumeria
pnpm install
```

*(Si aún no tienes configurada una llave SSH en tu PC con GitHub, puedes clonarlo temporalmente por HTTPS con `git clone [https://github.com/Headfran/proyecto-perfumeria.git](https://github.com/Headfran/proyecto-perfumeria.git)`).*

1. **Configurar variables de entorno (si aplica):**
   Crea un archivo `.env.local` en la raíz del proyecto con las claves necesarias. Este archivo está ignorado por Git.

2. **Levantar el servidor de desarrollo:**

```bash
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador. Los cambios se reflejan automáticamente al guardar.

---

## Estructura de carpetas

```text
proyecto-perfumeria/
├── public/                 # Archivos estáticos servidos desde la raíz "/" (logos, favicons, imágenes públicas)
├── src/
│   ├── actions/            # Server Actions ("use server") para formularios, mutaciones y lógica de servidor
│   ├── app/                # Rutas, layouts y páginas (Next.js App Router)
│   ├── assets/             # Imágenes importadas directamente en código (import img from "@/assets/...")
│   ├── components/
│   │   ├── ui/             # Componentes base reutilizables (botones, inputs, tarjetas, modales)
│   │   └── features/       # Componentes complejos o interactivos ("use client") por funcionalidad
│   ├── lib/                # Funciones auxiliares, clientes externos y utilidades
│   ├── schemas/            # Esquemas de validación (Zod) compartidos entre cliente y servidor
│   ├── styles/             # Configuración global de Sass
│   │   ├── _variables.scss # Variables globales ($font-sans, breakpoints, radios, etc.)
│   │   ├── _mixins.scss    # Mixins reutilizables (@include mobile, @include flex-center, etc.)
│   │   └── globals.scss    # Reset y estilos base globales
│   └── types/              # Interfaces y tipos globales de TypeScript
└── next.config.ts          # Configuración de Next.js y Sass
```

---

## Convenciones de desarrollo

### 1. Cómo crear nuevas páginas (App Router)

Las rutas se definen por carpetas dentro de `src/app/`. Cada ruta pública requiere un archivo `page.tsx`:

* **Ruta simple (`/catalogo`):** crea `src/app/catalogo/page.tsx`.
* **Ruta dinámica (`/catalogo/[slug]`):** crea `src/app/catalogo/[slug]/page.tsx`.
* **Agrupación sin afectar la URL:** usa paréntesis, por ejemplo `src/app/(tienda)/ofertas/page.tsx` responde en `/ofertas`.

> **Importante:** Por defecto, todos los archivos `page.tsx` son **Server Components** (se ejecutan en el servidor). Mantén la obtención de datos ahí siempre que sea posible.

---

### 2. Cómo crear componentes (`ui/` vs `features/`)

* **Componentes base (`src/components/ui/`):** Elementos visuales genéricos y reutilizables (ej. `Button.tsx`, `ProductCard.tsx`).
* **Componentes por módulo o interactivos (`src/components/features/`):** Componentes ligados a una sección específica (ej. `CartDrawer.tsx`, `PerfumeFilter.tsx`).
* **Interactividad en el navegador:** Si el componente usa hooks de React (`useState`, `useEffect`) o eventos (`onClick`, `onChange`), agrega la directiva `"use client";` en la **primera línea** del archivo.

---

### 3. Cómo trabajar los estilos (Sass / SCSS Modules)

No usamos Tailwind ni archivos `.css` sueltos. Todo componente o página lleva su propio módulo de estilos encapsulado con extensión `.module.scss`:

1. Crea el archivo junto al componente o página:
   * `src/components/ui/Button.tsx`
   * `src/components/ui/Button.module.scss`
2. Impórtalo en el `.tsx`:

   ```tsx
   import styles from "./Button.module.scss";

   export function Button() {
     return <button className={styles.button}>Comprar</button>;
   }
   ```

3. **Variables y mixins automáticos:** Gracias a `next.config.ts`, todo lo definido en `src/styles/_variables.scss` y `src/styles/_mixins.scss` está disponible automáticamente en cualquier archivo `.module.scss` **sin necesidad de escribir `@use` arriba**:

```scss
.card {
  @include flex-center(column, 12px);
  font-family: $font-sans;
  border-radius: $radius-md;

  @include mobile {
    padding: 16px;
  }
}
```

---

### 4. Server Actions (`src/actions/`)

Para procesar formularios o ejecutar lógica segura en el servidor sin crear endpoints REST manuales:

1. Crea un archivo en `src/actions/` (ej. `src/actions/pedido.actions.ts`) con `"use server";` al inicio.
2. Exporta funciones `async` tipadas con TypeScript y valídalas con los esquemas de `src/schemas/`.
3. Invócalas desde un formulario o componente `"use client"`.

---

## Flujo de trabajo con Git

Para evitar conflictos al trabajar en equipo, sigue siempre este orden:

### Antes de empezar a programar (traer últimos cambios)

```bash
git checkout main
git pull origin main
```

### Crear una rama para tu tarea o vista

No trabajes directamente sobre `main`. Crea una rama descriptiva:

```bash
git checkout -b feat/nombre-de-la-tarea
# Ejemplo: git checkout -b feat/catalogo-perfumes
```

### Guardar y subir tus avances

1. Revisa qué archivos modificaste:

   ```bash
   git status
   ```

2. Agrega los cambios y crea un commit claro:

   ```bash
   git add .
   git commit -m "feat: agrega vista inicial del catálogo"
   ```

   *(Prefijos recomendados: `feat:` nueva funcionalidad, `fix:` corrección de error, `style:` cambios visuales/Sass, `refactor:` mejora interna de código).*
3. Sube tu rama a GitHub:

   ```bash
   git push -u origin feat/nombre-de-la-tarea
   ```

4. Entra al repositorio en GitHub y abre un **Pull Request** hacia `main` para revisar e integrar los cambios.

---

## Comandos útiles

| Comando | Descripción |
| :--- | :--- |
| `pnpm dev` | Inicia el entorno de desarrollo local |
| `pnpm build` | Compila la aplicación para producción |
| `pnpm start` | Ejecuta la versión compilada de producción |
| `pnpm lint` | Revisa errores de código y estilo con ESLint |
| `pnpm add <paquete>` | Instala una nueva dependencia |
