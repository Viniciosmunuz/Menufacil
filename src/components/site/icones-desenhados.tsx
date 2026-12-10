import type { ComponentPropsWithoutRef } from "react";

/**
 * Os ícones de seção que a biblioteca não tem.
 *
 * O resto da barra do cardápio usa lucide, e estes dois seguem o traço
 * dela de propósito: caixa de 24, traço de 2, pontas e junções
 * arredondadas, nada preenchido. Lado a lado com o hambúrguer ou o copo do
 * lucide ninguém percebe que vieram de outra mão -- que é o ponto.
 *
 * São desenhados aqui porque o que eles nomeiam não existe em biblioteca
 * nenhuma: "combo" é um arranjo de fast-food, não um objeto, e "kikão" é um
 * sanduíche do Norte. Ícone emprestado de significado parecido ficaria
 * errado, e errado é pior do que não ter.
 */

type Props = ComponentPropsWithoutRef<"svg">;

/** o traço comum: é o que faz os dois passarem por lucide */
const BASE = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/**
 * Combo: o copo e a batata, lado a lado.
 *
 * É a imagem que se lê como "vem junto" sem legenda. O copo fica à
 * esquerda porque é a silhueta mais fechada das duas e segura o olho; a
 * batata abre para cima e fecha o desenho. Os palitos saem em alturas
 * diferentes de propósito: alinhados, o desenho vira um pente.
 */
export function IconeCombo(props: Props) {
  return (
    <svg {...BASE} {...props}>
      {/* copo: tampa, corpo que afina e canudo */}
      <path d="M2.8 8.3h8.4" />
      <path d="m3.6 8.3 1.3 11.4a1.6 1.6 0 0 0 1.6 1.4h1.2a1.6 1.6 0 0 0 1.6-1.4l1.3-11.4" />
      <path d="m8.6 8.3.9-4.3h1.6" />
      {/* batata: o saquinho e três palitos */}
      <path d="m13.4 13.2 1.1 7.3a1.3 1.3 0 0 0 1.3 1.1h3.4a1.3 1.3 0 0 0 1.3-1.1l1.1-7.3z" />
      <path d="M15.2 13.2 14.6 9.4" />
      <path d="M17.4 13.2V7.8" />
      <path d="m19.4 13.2.8-4.1" />
    </svg>
  );
}

/**
 * Kikão: o lanche alto.
 *
 * O hambúrguer do lucide é largo e achatado, com uma camada só. Este é
 * mais estreito e tem cinco níveis empilhados -- é daí que vem a leitura
 * de "vem com tudo", que é o que o kikão é. A diferença entre os dois
 * tinha de sobreviver a 16 px, e é por isso que ele é estreito: o ar dos
 * lados é o que deixa as camadas separadas quando o ícone encolhe.
 */
export function IconeKikao(props: Props) {
  return (
    <svg {...BASE} {...props}>
      {/* pão de cima */}
      <path d="M5 8a7 4.5 0 0 1 14 0z" />
      {/* o que vem dentro: carne, alface, carne */}
      <path d="M5.5 11h13" />
      <path d="M5.5 14a3.5 2.5 0 0 1 3.25 0 3.5 2.5 0 0 0 3.25 0 3.5 2.5 0 0 1 3.25 0" />
      <path d="M5.5 17.5h13" />
      {/* pão de baixo */}
      <path d="M5.5 21.5h13a1.5 1.5 0 0 0 0-3h-13a1.5 1.5 0 0 0 0 3z" />
    </svg>
  );
}
