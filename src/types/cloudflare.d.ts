/**
 * Bindings de Cloudflare usados por la aplicación.
 * Se amplía la interfaz global que declara @opennextjs/cloudflare.
 */
interface CloudflareEnv {
  HYPERDRIVE?: {
    connectionString: string;
  };
}
