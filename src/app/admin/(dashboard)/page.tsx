import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminDashboardData } from "@/actions/catalog";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Panel de administración",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();

  if (!session) {
    redirect("/admin/login");
  }

  const data = await getAdminDashboardData();

  return <AdminDashboard data={data} adminEmail={session.email} />;
}
