import type { Viewport } from "next";

import { SemZoom, viewportSemZoom } from "@/components/sem-zoom";

// O totem é um tablet preso na parede, e quem toca nele é o cliente da
// fila. Zoom aqui não é ajuda: é a tela ficando torta para a próxima
// pessoa, que chega e não sabe desfazer.

export const viewport: Viewport = viewportSemZoom;

export default function TotemLayout({ children }: LayoutProps<"/totem">) {
  return <SemZoom>{children}</SemZoom>;
}
