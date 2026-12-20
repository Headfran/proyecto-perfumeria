import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Client } from "pg";

/**
 * Capa de conexión a PostgreSQL.
 *
 * · Desarrollo local (`next dev`): usa `DATABASE_URL` de `.env.local`.
 * · Cloudflare Workers (producción y preview): usa el binding `HYPERDRIVE`
 *   cuyo `connectionString` apunta al pool de Hyperdrive. El trait dinámico
 *   de Hyperdrive y `nodejs_compat` están configurados en `wrangler.jsonc`.
 *
 * Se crea un Client nuevo por operación y se cierra al terminar. Hyperdrive
 * mantiene el pool real de conexiones a la base de datos, por lo que crear el
 * cliente es barato y evita reutilizar sockets entre peticiones del Worker.
 */
export async function getConnectionString(): Promise<string> {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const isLocalDev = process.env.NODE_ENV === "development";

  // En `next dev` se prioriza la conexión directa de desarrollo.
  if (isLocalDev && databaseUrl) {
    return databaseUrl;
  }

  try {
    const { env } = await getCloudflareContext({ async: true });
    const hyperdriveConnection = env.HYPERDRIVE?.connectionString?.trim();

    if (hyperdriveConnection) {
      return hyperdriveConnection;
    }
  } catch {
    // Sin contexto de Cloudflare (por ejemplo `next start` local): se intenta
    // la variable DATABASE_URL antes de fallar.
  }

  if (databaseUrl) {
    return databaseUrl;
  }

  throw new Error(
    "No hay conexión a PostgreSQL configurada: define DATABASE_URL en desarrollo local o el binding HYPERDRIVE en Cloudflare.",
  );
}

/**
 * Ejecuta una operación con un Client de `pg` conectado y lo cierra siempre.
 * Para transacciones, usa BEGIN / COMMIT / ROLLBACK dentro del callback.
 */
export async function withDb<T>(
  callback: (client: Client) => Promise<T>,
): Promise<T> {
  const connectionString = await getConnectionString();
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
  });

  await client.connect();

  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

/** Envuelve un bloque BEGIN / COMMIT / ROLLBACK sobre un Client ya conectado. */
export async function withTransaction<T>(
  client: Client,
  callback: (client: Client) => Promise<T>,
): Promise<T> {
  await client.query("BEGIN");

  try {
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("No se pudo hacer ROLLBACK:", rollbackError);
    }

    throw error;
  }
}
