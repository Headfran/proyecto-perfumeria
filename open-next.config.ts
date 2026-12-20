import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Configuración de OpenNext Cloudflare.
 *
 * Las páginas que leen PostgreSQL son dinámicas (se renderizan por petición) y
 * las mutaciones llaman a revalidatePath, por lo que no se necesita una caché
 * incremental persistente para este proyecto.
 */
export default defineCloudflareConfig();
