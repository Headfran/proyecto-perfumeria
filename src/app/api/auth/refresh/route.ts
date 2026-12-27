import { NextResponse } from "next/server";
import {
  createSessionToken,
  getExpiredSessionCookieOptions,
  getSession,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
} from "@/lib/auth";
import { logServerError } from "@/lib/server-log";
import { SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE } from "@/types";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function sessionExpiredResponse(): NextResponse {
  const response = NextResponse.json(
    {
      ok: false,
      code: SESSION_EXPIRED,
      message: SESSION_EXPIRED_MESSAGE,
    },
    { status: 401, headers: NO_STORE_HEADERS },
  );

  response.cookies.set(
    SESSION_COOKIE_NAME,
    "",
    getExpiredSessionCookieOptions(),
  );

  return response;
}

/**
 * Renueva la sesión del panel: valida el JWT actual y, si sigue vigente,
 * emite uno nuevo con 24 horas más y actualiza la cookie HttpOnly.
 */
export async function POST(): Promise<NextResponse> {
  const session = await getSession();

  if (!session) {
    return sessionExpiredResponse();
  }

  try {
    const token = await createSessionToken(session);
    const response = NextResponse.json(
      {
        ok: true,
        data: { expiresInSeconds: SESSION_DURATION_SECONDS },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions(),
    );

    return response;
  } catch (error) {
    logServerError("session_refresh_failed", error, {
      route: "POST /api/auth/refresh",
    });

    return NextResponse.json(
      {
        ok: false,
        code: "REFRESH_FAILED",
        message: "No se pudo renovar la sesión. Inténtalo de nuevo.",
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
