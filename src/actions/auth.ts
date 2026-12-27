"use server";

import { redirect } from "next/navigation";
import {
  authenticateAdmin,
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { logServerError } from "@/lib/server-log";
import type { AdminLoginState } from "@/types";

/** Inicio de sesión del dueño. No existe registro público. */
export async function loginAction(
  _previousState: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof email !== "string" || typeof password !== "string") {
    return { error: "Ingresa tu correo y contraseña para continuar." };
  }

  if (!email.trim() || !password) {
    return { error: "Ingresa tu correo y contraseña para continuar." };
  }

  try {
    const session = await authenticateAdmin(email, password);

    if (!session) {
      return {
        error:
          "Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.",
      };
    }

    const token = await createSessionToken(session);
    await setSessionCookie(token);
  } catch (error) {
    logServerError("login_action_failed", error, { action: "loginAction" });
    return {
      error:
        "No se pudo iniciar sesión en este momento. Inténtalo de nuevo más tarde.",
    };
  }

  redirect("/admin");
}

/** Cierra la sesión actual eliminando la cookie. */
export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/admin/login");
}
