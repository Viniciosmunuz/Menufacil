/**
 * O enquadramento da foto de capa, do jeito que o navegador entende.
 *
 * A faixa da capa é muito mais larga que alta, e a foto entra com
 * `object-cover`: ela preenche e o que sobra é cortado em cima e
 * embaixo. O que o dono queria mostrar quase sempre está justo na parte
 * que some, e antes a única saída era recortar a foto por fora.
 *
 * `objectPosition` escolhe que parte fica à mostra; `scale` aproxima,
 * para quando o assunto é pequeno no meio da foto.
 *
 * A origem do `scale` acompanha o foco de propósito: com a origem no
 * centro, aproximar empurraria de volta para o meio o que a pessoa
 * tinha acabado de puxar para o canto, e o controle pareceria quebrado.
 */
export type EnquadramentoDaCapa = {
  capaEscala?: number | null;
  capaFocoX?: number | null;
  capaFocoY?: number | null;
};

export function enquadramentoDaCapa(r: EnquadramentoDaCapa): React.CSSProperties {
  const x = r.capaFocoX ?? 50;
  const y = r.capaFocoY ?? 50;
  const z = (r.capaEscala ?? 100) / 100;
  return {
    objectPosition: `${x}% ${y}%`,
    ...(z === 1 ? {} : { transform: `scale(${z})`, transformOrigin: `${x}% ${y}%` }),
  };
}
