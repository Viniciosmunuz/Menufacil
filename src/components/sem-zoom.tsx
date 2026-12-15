import type { Viewport } from "next";
import type { ReactNode } from "react";

import { SemGesto } from "./sem-gesto";

// As telas de dentro se comportam como aplicativo, não como site.
//
// Quem usa está trabalhando: de pé no salão, atrás do balcão, com uma mão
// no aparelho. Dois toques seguidos davam zoom, e a pessoa tinha de
// afastar com os dedos antes de continuar -- no meio do movimento, isso é
// pedido que atrasa.
//
// Quatro coisas, porque nenhuma sozinha resolve:
//
//   1. o viewport com `user-scalable=no`, que o Android respeita;
//   2. o `touch-action: manipulation` no `html` e no `body`, porque o
//      Safari do iPhone ignora o viewport desde o iOS 10 e é o
//      `touch-action` que de fato desliga o toque duplo. Posto só no
//      container, o toque que cai no fundo da página ainda dava zoom;
//   3. campo com letra de 16px, porque abaixo disso o iPhone aproxima a
//      tela sozinho quando o campo ganha o foco -- e aí a página fica
//      torta, sem ninguém ter pedido zoom nenhum;
//   4. o `gesturestart` barrado, que é o que desliga a pinça no iPhone --
//      ver [SemGesto].
//
// Nasceu no app do garçom e no do entregador. Em 15/12/2026 ele pediu em
// todo o sistema, e isto virou peça única para não haver três cópias
// discordando.
//
// Fica de fora de propósito: o cardápio que o cliente abre pelo link e a
// página de venda. São de quem está do lado de fora, lendo preço de longe
// ou com a vista cansada, e ampliar é o que essa pessoa precisa.

export const viewportSemZoom: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

const REGRA = "html,body{touch-action:manipulation;-webkit-text-size-adjust:100%}";

export function SemZoom({ children }: { children: ReactNode }) {
  return (
    <div className="touch-manipulation [&_input]:text-base [&_select]:text-base [&_textarea]:text-base">
      <style dangerouslySetInnerHTML={{ __html: REGRA }} />
      <SemGesto />
      {children}
    </div>
  );
}
