import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { withDb } from "@/lib/db";

export const SESSION_COOKIE_NAME = "parfums_session";
/** 24 horas en segundos. El keep-alive renueva el JWT y la cookie. */
export const SESSION_DURATION_SECONDS = 86400;

const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "parfums";
const JWT_AUDIENCE = "parfums-admin";

export interface AdminSession {
  userId: string;
  email: string;
}

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();

  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET no está configurado o es demasiado corto (mínimo 32 caracteres).",
    );
  }

  return new TextEncoder().encode(secret);
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}

/** Comprueba email + contraseña contra admin_users. */
export async function authenticateAdmin(
  email: string,
  password: string,
): Promise<AdminSession | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !password) {
    return null;
  }

  const row = await withDb(async (client) => {
    const result = await client.query<{
      id: string;
      email: string;
      password_hash: string;
    }>(
      `SELECT id, email, password_hash
       FROM admin_users
       WHERE email = $1
       LIMIT 1`,
      [normalizedEmail],
    );

    return result.rows[0] ?? null;
  }, "authenticateAdmin");

  if (!row) {
    return null;
  }

  const isValid = await verifyPassword(password, row.password_hash);

  return isValid ? { userId: row.id, email: row.email } : null;
}

export async function createSessionToken(
  session: AdminSession,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({ email: session.email })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setSubject(session.userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_DURATION_SECONDS)
    .sign(getAuthSecret());
}

export async function verifySessionToken(
  token: string,
): Promise<AdminSession | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret(), {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      !payload.sub ||
      !payload.email
    ) {
      return null;
    }

    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

/** Lee y verifica la cookie de sesión. Devuelve null si no es válida. */
export async function getSession(): Promise<AdminSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!token) {
      return null;
    }

    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    // Las cookies Secure son obligatorias en producción; en local se omiten
    // para que el panel funcione también por HTTP fuera de localhost.
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}

export function getExpiredSessionCookieOptions() {
  return {
    ...getSessionCookieOptions(),
    maxAge: 0,
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(
    SESSION_COOKIE_NAME,
    token,
    getSessionCookieOptions(),
  );
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set(
    SESSION_COOKIE_NAME,
    "",
    getExpiredSessionCookieOptions(),
  );
}
