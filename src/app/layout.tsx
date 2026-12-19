import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Cinzel, Cormorant_Garamond, Montserrat } from "next/font/google";
import "@/styles/globals.scss";
import { BRAND } from "@/lib/brand";
import { StoreProvider } from "@/context/StoreContext";
import { ToastProvider } from "@/components/ui/Toast";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://parfums.example";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: BRAND.name,
  title: {
    default: `${BRAND.name} - ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Perfumería de alta gama: fragancias de autor, clásicos atemporales y orientales profundos. Atención personalizada y pedidos por WhatsApp.",
  keywords: [
    "perfumería de lujo",
    "perfumes",
    "fragancias de autor",
    "perfumes árabes",
    "oud",
    "perfumes de nicho",
  ],
  openGraph: {
    type: "website",
    locale: "es_VE",
    siteName: BRAND.name,
    title: `${BRAND.name} - ${BRAND.tagline}`,
    description:
      "Descubre una selección editorial de fragancias de alta perfumería. Finaliza tu pedido por WhatsApp.",
    images: [
      {
        url: "/images/banners/banner-gold.jpg",
        width: 2000,
        height: 1125,
        alt: `Fragancia de ${BRAND.name} sobre seda dorada`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} - ${BRAND.tagline}`,
    description:
      "Descubre una selección editorial de fragancias de alta perfumería.",
    images: ["/images/banners/banner-gold.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#050505",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${cinzel.variable} ${cormorant.variable} ${montserrat.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ToastProvider>
          <StoreProvider>{children}</StoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}