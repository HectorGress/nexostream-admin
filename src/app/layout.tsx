import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import BrandProvider from "@/components/BrandProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NexoStream - Panel de Administración",
  description: "Plataforma de gestión de cuentas y clientes NexoStream",
};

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
