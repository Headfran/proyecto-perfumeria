"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Images,
  Loader2,
  LogOut,
  Package,
  Settings2,
  Store,
  type LucideIcon,
} from "lucide-react";
import { BannersPanel } from "@/components/admin/BannersPanel";
import { ProductsPanel } from "@/components/admin/ProductsPanel";
import { SettingsPanel } from "@/components/admin/SettingsPanel";
import adminStyles from "@/components/admin/AdminDashboard.module.scss";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useStore } from "@/context/StoreContext";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

type AdminTab = "settings" | "products" | "banners";

interface TabDefinition {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
}

const TABS: TabDefinition[] = [
  { id: "settings", label: "Configuración", icon: Settings2 },
  { id: "products", label: "Productos", icon: Package },
  { id: "banners", label: "Banners", icon: Images },
];

export function AdminDashboard() {
  const router = useRouter();
  const { banners, isAdmin, isHydrated, logout, products } = useStore();
  const [activeTab, setActiveTab] = useState<AdminTab>("settings");

  useEffect(() => {
    if (isHydrated && !isAdmin) {
      router.replace("/admin/login");
    }
  }, [isAdmin, isHydrated, router]);

  const handleLogout = () => {
    logout();
    router.replace("/admin/login");
  };

  const getTabCount = (tab: AdminTab): number | null => {
    if (tab === "products") {
      return products.length;
    }

    if (tab === "banners") {
      return banners.length;
    }

    return null;
  };

  if (!isHydrated || !isAdmin) {
    return (
      <main className={adminStyles.loading}>
        <div aria-hidden="true" className={adminStyles.loadingAmbient} />
        <BrandLogo size="md" className={adminStyles.loadingBrand} />
        <p className={adminStyles.loadingText}>
          <Loader2
            aria-hidden="true"
            size={16}
            strokeWidth={1.6}
            className={adminStyles.spin}
          />
          Verificando acceso...
        </p>
      </main>
    );
  }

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
              <p className={adminStyles.sessionEmail}>{BRAND.adminEmail}</p>
              <p className={adminStyles.sessionNote}>Modo demo local</p>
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
              className={buttonClasses(
                "ghost",
                "md",
                adminStyles.fullButton,
              )}
            >
              <LogOut aria-hidden="true" size={16} strokeWidth={1.5} />
              Cerrar sesión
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
                <span className={adminStyles.demoChip}>
                  <span aria-hidden="true" className={adminStyles.demoDot} />
                  Modo demo
                </span>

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
                {activeTab === "settings" ? <SettingsPanel /> : null}
                {activeTab === "products" ? <ProductsPanel /> : null}
                {activeTab === "banners" ? <BannersPanel /> : null}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
