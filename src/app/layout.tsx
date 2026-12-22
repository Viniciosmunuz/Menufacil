import type { Metadata, Viewport } from "next";
import { Caveat, Nunito } from "next/font/google";
import localFont from "next/font/local";

import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// A fonte da identidade de 22/12/2026, a Petrov Sans, que veio com o
// material do designer. Vale no tema padrão, no admin e na página de
// venda; o tema Brasa continua na Nunito (ver .tema-brasa em globals.css).
// A família não tem o peso 500: quem pede "medium" cai no 400 ou no 600.
const petrov = localFont({
  variable: "--font-petrov",
  display: "swap",
  src: [
    { path: "./fontes/PetrovSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fontes/PetrovSans-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "./fontes/PetrovSans-Bold.woff2", weight: "700", style: "normal" },
    { path: "./fontes/PetrovSans-ExtraBold.woff2", weight: "800", style: "normal" },
  ],
});

// só a frase manuscrita da home usa; o navegador baixa quando precisa
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Menu Fácil · Gestão para Restaurantes",
    template: "%s · Menu Fácil",
  },
  description:
    "Cardápio digital e pedidos para restaurantes, lanchonetes e pizzarias. Peça direto do restaurante, sem complicação.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${nunito.variable} ${petrov.variable} ${caveat.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
