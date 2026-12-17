import type { Metadata, Viewport } from "next";
import { Manrope, Inter } from "next/font/google";
import BrandProvider from "@/components/BrandProvider";
import CookieBanner from "@/components/CookieBanner";
import {
  obtenerConfigNegocioServidor,
  nombreAppPwa,
  logoHttpValido,
} from "@/lib/configNegocioServer";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await obtenerConfigNegocioServidor();
  const nombreApp = nombreAppPwa(cfg);
  const icono = logoHttpValido(cfg.logo_url) || "/logo-nexo.svg";
  const iconoApple = logoHttpValido(cfg.logo_url) || "/icon-512.png";

  return {
    title: `${cfg.nombre_plataforma || "NexoStream"} - ${nombreApp}`,
    description: `Plataforma de gestión de cuentas y clientes ${cfg.nombre_plataforma || "NexoStream"}`,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: icono }],
      shortcut: [{ url: icono }],
      apple: [{ url: iconoApple, sizes: "512x512", type: "image/png" }],
    },
    appleWebApp: {
      capable: true,
      title: nombreApp,
      statusBarStyle: "default",
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const cfg = await obtenerConfigNegocioServidor();
  return {
    themeColor: cfg.color_principal || "#C4123D",
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${manrope.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BrandProvider />
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
