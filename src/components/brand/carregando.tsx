import { cn } from "@/lib/cn";

import { LogoMark } from "./logo";

// o quadro do símbolo da marca (ver SIMBOLO_VIEWBOX em logo.tsx)
const X0 = 148.36;
const Y0 = 213.68;
const LARGURA = 314.78;
const ALTURA = 321.38;
const FAIXA = 170;

// A marca enquanto o sistema carrega: o símbolo com uma luz da cor da marca
// atravessando por dentro, da esquerda para a direita -- o sentido para
// onde as linhas de velocidade já apontam.
//
// Era um rascunho de faixas e cartões cinzas, e ele pediu a marca no
// lugar em 07/12/2026. Nada de roda girando: a marca já é a forma da
// casa, e esperar olhando para ela é melhor que esperar olhando para um
// esqueleto de tela que não vai ser aquela.
//
// A luz é feita em SVG (`animate`), e não em classe de animação: o
// recorte tem de ser o desenho da cúpula, e isso só o `clipPath` faz.
//
// O `id` vem de fora porque duas destas podem existir na mesma página --
// a da entrada e a do miolo, durante a troca -- e `id` repetido faz o
// navegador usar o primeiro recorte nas duas.

/** quanto tempo a luz leva para atravessar a marca */
const VOLTA = "1.6s";

export function MarcaCarregando({ id = "marca-carregando", className }: { id?: string; className?: string }) {
  const recorte = `${id}-recorte`;
  const luz = `${id}-luz`;
  return (
    <svg viewBox={`${X0} ${Y0} ${LARGURA} ${ALTURA}`} className={cn("w-auto text-brand", className ?? "h-16 sm:h-20")} aria-hidden="true">
      <defs>
        {/* o recorte é a própria marca; `clipRule` é herdado daqui */}
        <clipPath id={recorte} clipRule="evenodd">
          <LogoMark />
        </clipPath>
        {/* a luz: laranja cheio no meio, sumindo nas duas pontas */}
        <linearGradient id={luz} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="0.5" stopColor="currentColor" stopOpacity="1" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${recorte})`}>
        {/* a marca parada, no laranja fraco de fundo */}
        <rect x={X0} y={Y0} width={LARGURA} height={ALTURA} fill="currentColor" opacity="0.22" />
        {/* e a luz atravessando */}
        <rect y={Y0} width={FAIXA} height={ALTURA} fill={`url(#${luz})`}>
          <animate attributeName="x" from={X0 - FAIXA} to={X0 + LARGURA} dur={VOLTA} repeatCount="indefinite" />
        </rect>
      </g>
    </svg>
  );
}
