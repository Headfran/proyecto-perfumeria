import type { NextConfig } from "next";
import path from "path";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/**
 * App Router con backend real en Cloudflare Workers mediante
 * @opennextjs/cloudflare. Ya no es un export estático.
 */
const nextConfig: NextConfig = {
  trailingSlash: true,
  experimental: {
    serverActions: {
      // El archivo optimizado puede pesar casi 1 MB; se deja margen para el
      // resto de campos y el overhead del payload. La Server Action valida
      // igualmente que el archivo no supere 1024 * 1024 bytes.
      bodySizeLimit: "2mb",
    },
  },
  images: {
    // Las imágenes se optimizan en el cliente y se sirven desde Cloudflare R2.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.aaparfums.com",
        pathname: "/**",
      },
    ],
  },
  sassOptions: {
    loadPaths: [path.join(__dirname, "src/styles")],
    // Variables y mixins disponibles en todos los .scss / .module.scss.
    additionalData: `@use "variables" as *; @use "mixins" as *;`,
  },
};

// Habilita los bindings de Cloudflare (Hyperdrive, etc.) durante `next dev`.
// En build/producción el worker de OpenNext inyecta el contexto real; sin este
// guardia el inicializador de desarrollo arranca wrangler/workerd también en
// `next build`, donde es innecesario.
if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev();
}

export default nextConfig;
