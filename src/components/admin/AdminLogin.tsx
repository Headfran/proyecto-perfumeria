"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { loginAction } from "@/actions/auth";
import loginStyles from "@/components/admin/AdminLogin.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { formLabelClasses } from "@/components/ui/formStyles";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";
import type { AdminLoginState } from "@/types";

const INITIAL_LOGIN_STATE: AdminLoginState = { error: null };

export function AdminLogin() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_LOGIN_STATE,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const error = state.error;

  const inputClassName = (extra?: string) =>
    cn(
      loginStyles.input,
      loginStyles.inputWithIcon,
      extra,
      error && loginStyles.inputError,
    );

  return (
    <main className={loginStyles.main}>
      <Image
        src="/images/banners/banner-gold.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className={loginStyles.backgroundImage}
      />
      <div aria-hidden="true" className={loginStyles.overlay} />
      <div aria-hidden="true" className={loginStyles.glow} />

      <div className={loginStyles.layout}>
        <section className={loginStyles.editorial}>
          <Link
            href="/"
            aria-label="AURUM, ir a la tienda"
            className={loginStyles.brandLink}
          >
            <BrandLogo size="md" />
          </Link>

          <div className={loginStyles.statementWrap}>
            <div className={loginStyles.eyebrowRow}>
              <span aria-hidden="true" className={loginStyles.eyebrowLine} />
              <span className={loginStyles.eyebrowText}>Acceso privado</span>
            </div>
            <p className={loginStyles.statement}>
              El arte de dirigir tu{" "}
              <em className={loginStyles.statementEm}>maison</em>.
            </p>
            <p className={loginStyles.statementCopy}>
              Gestiona la tasa del día, la colección de fragancias y los
              banners que reciben a tus clientes. Todo desde un mismo lugar,
              con la estética de la casa.
            </p>
          </div>

          <Link href="/" className={loginStyles.backLink}>
            <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.6} />
            Volver a la tienda
          </Link>
        </section>

        <section className={loginStyles.formSection}>
          <div className={loginStyles.formWrap}>
            <div className={loginStyles.mobileBrandRow}>
              <Link
                href="/"
                aria-label="AURUM, ir a la tienda"
                className={loginStyles.mobileBrandLink}
              >
                <BrandLogo size="sm" />
              </Link>
              <Link href="/" className={loginStyles.mobileBackLink}>
                <ArrowLeft aria-hidden="true" size={14} strokeWidth={1.6} />
                Tienda
              </Link>
            </div>

            <div className={loginStyles.card}>
              <div className={loginStyles.cardIconWrap}>
                <LockKeyhole
                  aria-hidden="true"
                  size={20}
                  strokeWidth={1.5}
                />
              </div>

              <p className={loginStyles.cardEyebrow}>
                Panel de administración
              </p>
              <h1 className={loginStyles.cardTitle}>Hola de nuevo</h1>
              <p className={loginStyles.cardDescription}>
                Ingresa con tus credenciales para gestionar la tienda.
              </p>

              <form action={formAction} noValidate className={loginStyles.form}>
                <div>
                  <label htmlFor="login-email" className={formLabelClasses}>
                    Correo electrónico
                  </label>
                  <div className={loginStyles.inputWrap}>
                    <Mail
                      aria-hidden="true"
                      size={16}
                      strokeWidth={1.5}
                      className={loginStyles.inputIcon}
                    />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="tu@correo.com"
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "login-error" : undefined}
                      className={inputClassName()}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className={formLabelClasses}>
                    Contraseña
                  </label>
                  <div className={loginStyles.inputWrap}>
                    <LockKeyhole
                      aria-hidden="true"
                      size={16}
                      strokeWidth={1.5}
                      className={loginStyles.inputIcon}
                    />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Tu contraseña"
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "login-error" : undefined}
                      className={inputClassName(loginStyles.inputPassword)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      className={loginStyles.passwordToggle}
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" size={16} strokeWidth={1.5} />
                      ) : (
                        <Eye aria-hidden="true" size={16} strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>

                {error ? (
                  <div
                    id="login-error"
                    role="alert"
                    className={loginStyles.errorBox}
                  >
                    <CircleAlert
                      aria-hidden="true"
                      size={16}
                      strokeWidth={1.5}
                      className={loginStyles.errorIcon}
                    />
                    <span>{error}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isPending}
                  className={buttonClasses(
                    "gold",
                    "lg",
                    loginStyles.submitButton,
                  )}
                >
                  {isPending ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        size={16}
                        strokeWidth={1.6}
                        className={loginStyles.spin}
                      />
                      Verificando...
                    </>
                  ) : (
                    <>
                      Ingresar al panel
                      <ArrowRight
                        aria-hidden="true"
                        size={16}
                        strokeWidth={1.7}
                      />
                    </>
                  )}
                </button>
              </form>

              <p className={loginStyles.restrictedNote}>
                Acceso restringido. Solo para el equipo de {BRAND.name}.
              </p>
            </div>

            <p className={loginStyles.legalNote}>{BRAND.legalName}</p>
          </div>
        </section>
      </div>
    </main>
  );
}
