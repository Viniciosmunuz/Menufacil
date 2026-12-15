import type { Viewport } from "next";

import { SemZoom, viewportSemZoom } from "@/components/sem-zoom";

// A porta de entrada do painel, do garçom e do entregador: é tela de
// dentro, e o campo de senha com letra miúda era o lugar onde o iPhone
// mais aproximava a tela sozinho.

export const viewport: Viewport = viewportSemZoom;

export default function EntrarLayout({ children }: LayoutProps<"/entrar">) {
  return <SemZoom>{children}</SemZoom>;
}
