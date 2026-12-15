import type { Viewport } from "next";

import { SemZoom, viewportSemZoom } from "@/components/sem-zoom";

// Trocar a senha é tela de dentro, pelo mesmo motivo de /entrar.

export const viewport: Viewport = viewportSemZoom;

export default function ContaLayout({ children }: LayoutProps<"/conta">) {
  return <SemZoom>{children}</SemZoom>;
}
