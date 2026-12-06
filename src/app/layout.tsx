import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import BrandProvider from "@/components/BrandProvider";
import {
  obtenerConfigNegocioServidor,
  nombreAppPwa,
  logoHttpValido,
} from "@/lib/configNegocioServer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await obtenerConfigNegocioServidor();
  const nombreApp = nombreAppPwa(cfg);
  const icono = logoHttpValido(cfg.logo_url) || "/icon-192.png";
  const iconoApple = logoHttpValido(cfg.logo_url) || "/icon-512.png";

  return {
    title: `${cfg.nombre_plataforma || "NexoStream"} - ${nombreApp}`,
    description: `Plataforma de gestión de cuentas y clientes ${cfg.nombre_plataforma || "NexoStream"}`,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: icono, type: "image/png" }],
      shortcut: [{ url: icono, type: "image/png" }],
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
    themeColor: cfg.color_principal || "#b9441d",
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BrandProvider />
        {children}
      </body>
    </html>
  );
}
