#!/usr/bin/env node
/**
 * Crea (o actualiza la contraseña de) el usuario dueño del panel.
 *
 * Uso:
 *   pnpm create-admin -- --email dueno@mitienda.com --password "MiClaveSegura123"
 *   pnpm create-admin                      # pide email y contraseña por consola
 *
 * También acepta las variables ADMIN_EMAIL y ADMIN_PASSWORD.
 * Usa DATABASE_URL (conexión directa a PostgreSQL; no el binding de Hyperdrive).
 * En desarrollo local carga .env.local si existe.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import process from "node:process";
import bcrypt from "bcryptjs";
import pg from "pg";

const { Client } = pg;
const BCRYPT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 12;

function loadLocalEnv() {
  const envPath = resolve(process.cwd(), ".env.local");

  if (!existsSync(envPath)) {
    return;
  }

  if (typeof process.loadEnvFile === "function") {
    try {
      process.loadEnvFile(envPath);
      return;
    } catch {
      // Se intenta el parser mínimo de abajo.
    }
  }

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);

    if (!match) {
      continue;
    }

    const key = match[1];
    let value = match[2];

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv) {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--") {
      continue;
    } else if (arg === "--email") {
      args.email = argv[++index];
    } else if (arg === "--password") {
      args.password = argv[++index];
    } else if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (!args.email) {
      args.email = arg;
    } else if (!args.password) {
      args.password = arg;
    }
  }

  return args;
}

function printHelp() {
  console.log(
    [
      "Uso: pnpm create-admin -- --email dueno@mitienda.com --password \"MiClaveSegura123\"",
      "",
      "Sin argumentos pide los datos por consola. También se pueden usar",
      "las variables ADMIN_EMAIL y ADMIN_PASSWORD.",
      "Requiere DATABASE_URL apuntando directamente a PostgreSQL.",
    ].join("\n"),
  );
}

async function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

function askHidden(question) {
  return new Promise((resolvePromise, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          "No hay terminal interactiva. Pasa --password o define ADMIN_PASSWORD.",
        ),
      );
      return;
    }

    process.stdout.write(question);
    const wasRaw = process.stdin.isRaw;
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    let value = "";

    const cleanup = () => {
      process.stdin.off("data", onData);
      process.stdin.setRawMode(Boolean(wasRaw));
      process.stdin.pause();
    };

    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n" || char === "\u0004") {
          cleanup();
          process.stdout.write("\n");
          resolvePromise(value);
          return;
        }

        if (char === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Cancelado."));
          return;
        }

        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }

        value += char;
      }
    };

    process.stdin.on("data", onData);
  });
}

async function main() {
  loadLocalEnv();

  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    return;
  }

  let email = args.email ?? process.env.ADMIN_EMAIL ?? "";

  if (!email) {
    email = await ask("Correo del dueño: ");
  }

  email = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("El correo no tiene un formato válido.");
  }

  let password = args.password ?? process.env.ADMIN_PASSWORD ?? "";

  if (!password) {
    password = await askHidden("Contraseña (no se muestra al escribir): ");
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    );
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error(
      "Falta DATABASE_URL. En Cloudflare usa la cadena directa de conexión a PostgreSQL (no el binding HYPERDRIVE).",
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const client = new Client({ connectionString: databaseUrl });

  await client.connect();

  try {
    const result = await client.query(
      `INSERT INTO admin_users (email, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash
       RETURNING id, email`,
      [email, passwordHash],
    );

    console.log(
      `Usuario administrador listo: ${result.rows[0].email} (id ${result.rows[0].id}).`,
    );
  } catch (error) {
    if (error && typeof error === "object" && error.code === "42P01") {
      throw new Error(
        "No existe la tabla admin_users. Aplica database/schema.sql (o las migraciones) antes de crear el dueño.",
      );
    }

    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(`\nError: ${error instanceof Error ? error.message : error}\n`);
  process.exitCode = 1;
});
