"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Images,
  LogOut,
  Package,
  Settings2,
  Store,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { BannersPanel } from "@/components/admin/BannersPanel";
import { CategoriesPanel } from "@/components/admin/CategoriesPanel";
import { ProductsPanel } from "@/components/admin/ProductsPanel";
import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { useAdminSessionKeepAlive } from "@/components/admin/useAdminSessionKeepAlive";
import adminStyles from "@/components/admin/AdminDashboard.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { cn } from "@/lib/utils";
import type { AdminDashboardData } from "@/types";

type AdminTab = "settings" | "products" | "categories" | "banners";

interface TabDefinition {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
}

const TABS: TabDefinition[] = [
  { id: "settings", label: "Configuración", icon: Settings2 },
  { id: "products", label: "Productos", icon: Package },
  { id: "categories", label: "Categorías", icon: Tags },
  { id: "banners", label: "Banners", icon: Images },
];

interface AdminDashboardProps {
  data: AdminDashboardData;
  adminEmail: string;
}

export function AdminDashboard({ data, adminEmail }: AdminDashboardProps) {
  const {
    productsPage,
    productOptions,
    banners,
    categories,
    subcategories,
    settings,
  } = data;
  const [activeTab, setActiveTab] = useState<AdminTab>("settings");
  const [isLoggingOut, startLogout] = useTransition();

  useAdminSessionKeepAlive();

  const handleLogout = () => {
    startLogout(() => {
      void logoutAction();
    });
  };

  const getTabCount = (tab: AdminTab): number | null => {
    if (tab === "products") {
      return productsPage.totalCatalog;
    }

    if (tab === "banners") {
      return banners.length;
    }

    if (tab === "categories") {
      return categories.length;
    }

    return null;
  };

  const activeTabDefinition =
    TABS.find((tab) => tab.id === activeTab) ?? TABS[0];

  return (
    <div className={adminStyles.page}>
      <div aria-hidden="true" className={adminStyles.ambient} />

      <div className={adminStyles.shell}>
        <aside className={adminStyles.sidebar}>
          <Link
            href="/"
            aria-label="AURUM, ir a la tienda"
            className={adminStyles.brandLink}
          >
            <BrandLogo size="md" />
          </Link>
          <p className={adminStyles.privateLabel}>Panel privado</p>

          <nav
            aria-label="Secciones del panel"
            className={adminStyles.sideNav}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              const count = getTabCount(tab.id);

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    adminStyles.sideTab,
                    isActive && adminStyles.sideTabActive,
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.5}
                    className={adminStyles.sideTabIcon}
                  />
                  <span className={adminStyles.sideTabLabel}>
                    {tab.label}
                  </span>
                  {count !== null ? (
                    <span
                      className={cn(
                        adminStyles.sideTabCount,
                        isActive && adminStyles.sideTabCountActive,
                      )}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className={adminStyles.sidebarFooter}>
            <div className={adminStyles.sessionBox}>
              <p className={adminStyles.sessionLabel}>Sesión</p>
              <p className={adminStyles.sessionEmail}>{adminEmail}</p>
              <p className={adminStyles.sessionNote}>Sesión segura</p>
            </div>

            <Link
              href="/"
              className={buttonClasses(
                "quiet",
                "md",
                adminStyles.fullButton,
              )}
            >
              <Store aria-hidden="true" size={16} strokeWidth={1.5} />
              Ver tienda
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={buttonClasses(
                "ghost",
                "md",
                adminStyles.fullButton,
              )}
            >
              <LogOut aria-hidden="true" size={16} strokeWidth={1.5} />
              {isLoggingOut ? "Cerrando sesión..." : "Cerrar sesión"}
            </button>
          </div>
        </aside>

        <div className={adminStyles.content}>
          <header className={adminStyles.topbar}>
            <div className={adminStyles.topbarInner}>
              <Link
                href="/"
                aria-label="AURUM, ir a la tienda"
                className={adminStyles.mobileBrandLink}
              >
                <BrandLogo size="sm" showTagline={false} />
              </Link>

              <div className={adminStyles.topbarTitle}>
                <p className={adminStyles.topbarEyebrow}>
                  Panel de administración
                </p>
                <p className={adminStyles.topbarTitleText}>
                  {activeTabDefinition.label}
                </p>
              </div>

              <div className={adminStyles.topbarActions}>
                <div className={adminStyles.mobileActions}>
                  <Link
                    href="/"
                    aria-label="Ver tienda"
                    title="Ver tienda"
                    className={buttonClasses("ghost", "iconSm")}
                  >
                    <Store aria-hidden="true" size={16} strokeWidth={1.5} />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    aria-label="Cerrar sesión"
                    title="Cerrar sesión"
                    className={buttonClasses("ghost", "iconSm")}
                  >
                    <LogOut aria-hidden="true" size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>

            <nav
              aria-label="Secciones del panel"
              className={adminStyles.mobileNav}
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.id === activeTab;
                const count = getTabCount(tab.id);

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      adminStyles.mobileTab,
                      isActive && adminStyles.mobileTabActive,
                    )}
                  >
                    <Icon aria-hidden="true" size={14} strokeWidth={1.5} />
                    {tab.label}
                    {count !== null ? (
                      <span className={adminStyles.mobileTabCount}>
                        {count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </header>

          <main className={adminStyles.main}>
            <div className={adminStyles.mainInner}>
              <div key={activeTab} className={adminStyles.panel}>
                {activeTab === "settings" ? (
                  <SettingsPanel
                    settings={settings}
                    products={productsPage.products.slice(0, 1)}
                  />
                ) : null}
                {activeTab === "products" ? (
                  <ProductsPanel
                    initialPage={productsPage}
                    categories={categories}
                    subcategories={subcategories}
                    settings={settings}
                  />
                ) : null}
                {activeTab === "categories" ? (
                  <CategoriesPanel
                    categories={categories}
                    subcategories={subcategories}
                  />
                ) : null}
                {activeTab === "banners" ? (
                  <BannersPanel
                    banners={banners}
                    categories={categories}
                    subcategories={subcategories}
                    productOptions={productOptions}
                    settings={settings}
                  />
                ) : null}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
