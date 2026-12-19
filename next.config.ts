import type { NextConfig } from "next";
import path from "path";

/**
 * Build estático listo para Cloudflare Pages.
 *
 * `output: "export"` genera la carpeta `out/` con HTML, CSS y JS.
 * Como todo el estado vive en el cliente (modo demo), no necesitamos servidor.
 *
 * TODO: Cuando se integren Server Actions / R2 en Cloudflare, retirar
 * `output: "export"` y desplegar con el adaptador de Cloudflare para Next.js.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    // Requerido por el build estático: no hay optimizador de imágenes en el edge.
    unoptimized: true,
  },
  sassOptions: {
    loadPaths: [path.join(__dirname, "src/styles")],
    // Variables y mixins disponibles en todos los .scss / .module.scss.
    additionalData: `@use "variables" as *; @use "mixins" as *;`,
  },
};

export default nextConfig;
