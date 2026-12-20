import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Acceso privado",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();

  if (session) {
    redirect("/admin");
  }

  return <AdminLogin />;
}
