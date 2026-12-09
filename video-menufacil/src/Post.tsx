import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { CelularPro } from "./celular-pro";
import { GROTESCA } from "./CarrosselComissao";
import { COR } from "./marca";

/**
 * O post de feed da oferta: "me manda o seu cardápio, te devolvo no ar".
 *
 * As outras peças explicam o sistema -- o que ele faz, quanto custa a
 * comissão do aplicativo, por que o WhatsApp cansa. Esta não explica
 * nada: é um convite, e existe para o direct chegar morno. Quem viu o
 * post já sabe o que vai ser oferecido quando a mensagem cair.
 *
 * **Uma ideia só, e muito branco.** Foi o que ele pediu: "um simples,
 * não muito cheio de coisa". Então são quatro coisas na tela -- a marca,
 * a frase, o telefone e o endereço. Nenhum ícone, nenhuma lista de
 * itens, nenhuma seta mandando arrastar: não há para onde arrastar.
 *
 * **A tela do telefone é de verdade**, capturada do cardápio do
 * Papaléguas no ar em `public/telas/cardapio-longo.png`. Mockup
 * desenhado à mão numa peça que promete montar o cardápio de alguém
 * seria prometer com uma foto do que não existe.
 *
 * **O aparelho é o personagem.** Na primeira versão ele era um detalhe
 * no canto, com o texto ocupando a peça; o cardápio é a prova, e prova
 * pequena não prova nada. Agora ele é largo, centrado e cortado pela
 * borda de baixo -- o que fica de fora é rodapé de cardápio, e o que
 * entra é comida com preço do lado.
 *
 * Regras das peças de divulgação, todas valendo aqui: fundo claro, uma
 * fonte só (Bricolage, a Nunito é a fonte do sistema), destaque pela
 * cor e não por trocar de letra, e nada de abrir com dia e hora.
 */

/**
 * A escrita entra por fora (`--props`) porque ela é o que muda.
 *
 * O layout está resolvido e o texto não: a cada rodada são três ou
 * quatro versões da mesma frase para ele escolher pelo olho. Com as
 * linhas aqui dentro, escolher custava um arquivo editado por versão.
 */
export type EscritaDoPost = {
  /** a primeira linha, na tinta */
  linhaA: string;
  /** a segunda, no laranja: é ela que carrega a ideia */
  linhaB: string;
  /** a única linha de explicação, embaixo */
  apoio: string;
};

export const ESCRITA_PADRAO: EscritaDoPost = {
  linhaA: "Seu cardápio",
  linhaB: "vira um link.",
  apoio: "Eu monto com as suas fotos e os seus preços. Você só confere.",
};

/** 1080x1350: o retrato do feed, que é o que mais ocupa a tela de quem rola */
export const PostCardapio: React.FC<Partial<EscritaDoPost>> = ({
  linhaA = ESCRITA_PADRAO.linhaA,
  linhaB = ESCRITA_PADRAO.linhaB,
  apoio = ESCRITA_PADRAO.apoio,
}) => (
  <AbsoluteFill
    style={{
      fontFamily: GROTESCA,
      color: COR.ink,
      // o laranja mora num sopro atrás do telefone, e o creme num fio no
      // pé: branco predomina, como na hierarquia do tema
      background: [
        "radial-gradient(60% 40% at 78% 62%, rgba(249,104,11,0.13), transparent 70%)",
        "radial-gradient(90% 30% at 50% 100%, rgba(230,219,202,0.55), transparent 75%)",
        COR.bg,
      ].join(","),
      overflow: "hidden",
    }}
  >
    {/* a faixa do alto: a marca de um lado, o endereço do outro. O
        endereço sobe para cá porque o pé agora é do telefone */}
    <div
      style={{
        position: "absolute",
        top: 62,
        left: 72,
        right: 72,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Img src={staticFile("logo-menufacil.svg")} style={{ width: 66 }} />
        <div style={{ fontSize: 31, fontWeight: 800, letterSpacing: -1 }}>
          <span>Menu </span>
          <span style={{ color: COR.brand }}>Fácil</span>
        </div>
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: COR.brand, letterSpacing: -0.8 }}>
        menufacildelivery.com.br
      </div>
    </div>

    {/* a frase, em duas linhas: a segunda é a oferta, e é só ela que
        muda de cor. Duas e não três para sobrar altura ao telefone */}
    <div
      style={{
        position: "absolute",
        top: 178,
        left: 72,
        right: 72,
        fontSize: 96,
        fontWeight: 800,
        letterSpacing: -4.2,
        lineHeight: 0.99,
      }}
    >
      <div>{linhaA}</div>
      <div style={{ color: COR.brand }}>{linhaB}</div>
    </div>

    {/* a única linha de explicação que a peça tem */}
    <div style={{ position: "absolute", top: 384, left: 74, right: 72, fontSize: 34, fontWeight: 600, color: COR.muted }}>
      {apoio}
    </div>

    {/* o telefone: largo, centrado e cortado pela borda de baixo */}
    <div style={{ position: "absolute", top: 462, left: 259 }}>
      <CelularPro arquivo="telas/cardapio-longo.png" largura={540} imagem={{ w: 1170, h: 4500 }} montado />
    </div>

    {/* o plano, em voz baixa, na folga que sobra ao lado do aparelho */}
    <div style={{ position: "absolute", bottom: 86, left: 74, fontSize: 26, fontWeight: 700, color: COR.faint, lineHeight: 1.3 }}>
      <div>Plano Delivery</div>
      <div>R$ 120/mês</div>
    </div>
  </AbsoluteFill>
);
