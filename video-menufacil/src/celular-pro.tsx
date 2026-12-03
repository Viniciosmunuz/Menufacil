import React from "react";
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { COR } from "./marca";

const SUAVE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * O aparelho da demonstração: um telefone de topo de linha, de titânio.
 *
 * O `Celular` de pecas.tsx tem moldura clara e grossa, do jeito que os
 * primeiros vídeos pediam. Este é outro bicho: borda escura e fina,
 * cantos quase redondos e a ilha no lugar certo -- o celular que a
 * pessoa que vai comprar o sistema tem no bolso.
 *
 * **A proporção é a da captura, e isso não é detalhe.** As telas saem de
 * um viewport 390x844, que é 0,4621. A tela daqui tem a mesma conta, e
 * por isso a captura entra inteira: antes o botão "Adicionar" ficava
 * cortado pela borda de baixo, e cortar o botão de comprar num vídeo que
 * explica como se compra é o pior lugar possível para faltar espaço.
 */

const PROPORCAO = 390 / 844;

export const CelularPro: React.FC<{
  arquivo: string;
  /** largura da tela, em pixels do vídeo */
  largura?: number;
  atrasa?: number;
  /** quanto a tela escorre por dentro, de cima para baixo */
  escorre?: number;
  /** o tamanho da captura, em pixels: sem ele não dá para saber até
      onde a tela pode escorrer sem mostrar o fundo do aparelho */
  imagem?: { w: number; h: number };
  /** já entra montado: serve para o primeiro quadro, que é a capa */
  montado?: boolean;
  /** em quantos segundos a tela escorre */
  duracaoDoEscorre?: number;
}> = ({ arquivo, largura = 486, atrasa = 0.35, escorre = 0, duracaoDoEscorre = 4.5, imagem, montado = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const d = atrasa * fps;
  const altura = Math.round(largura / PROPORCAO);

  /**
   * Até onde a tela pode escorrer.
   *
   * Duas vezes apareceu uma faixa vazia no pé do aparelho, e as duas
   * vezes a conta foi feita no olho: a captura rolava mais do que
   * tinha. Agora o limite sai do tamanho real da imagem -- quanto ela
   * mede depois de encolhida para a largura da tela, menos a altura da
   * tela. Sobram oito pixels de margem, porque arredondamento de
   * `scale` no render consegue comer alguns.
   */
  const limite = imagem ? Math.max(0, (largura * imagem.h) / imagem.w - altura - 8) : Infinity;
  const escorreDeVerdade = Math.min(escorre, limite);

  const entra = montado
    ? 1
    : interpolate(frame, [d, d + 0.7 * fps], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: SUAVE,
      });

  // A moldura é fina de propósito: 11px de titânio, como nos aparelhos
  // novos. Grossa demais, o telefone envelhece dez anos na tela.
  const borda = 11;

  return (
    <div
      style={{
        position: "relative",
        width: largura + borda * 2,
        height: altura + borda * 2,
        borderRadius: 62,
        padding: borda,
        // o titânio: um grafite com um fio de luz nas quinas
        background:
          "linear-gradient(145deg, #8b8d93 0%, #3c3f46 18%, #23262c 50%, #3f434a 82%, #9a9ca2 100%)",
        boxShadow:
          "0 60px 100px -45px rgba(16,18,22,0.55), 0 0 0 1px rgba(255,255,255,0.08) inset",
        opacity: entra,
        translate: `0px ${(1 - entra) * 64}px`,
        scale: String(0.965 + entra * 0.035),
      }}
    >
      {/* os botões laterais, que é o que faz a silhueta parecer um
          telefone e não um retângulo com foto dentro */}
      <div
        style={{
          position: "absolute",
          left: -3,
          top: altura * 0.17,
          width: 4,
          height: 46,
          borderRadius: 3,
          background: "linear-gradient(90deg, #55585f, #2b2e34)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -3,
          top: altura * 0.25,
          width: 4,
          height: 88,
          borderRadius: 3,
          background: "linear-gradient(90deg, #55585f, #2b2e34)",
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -3,
          top: altura * 0.27,
          width: 4,
          height: 118,
          borderRadius: 3,
          background: "linear-gradient(270deg, #55585f, #2b2e34)",
        }}
      />

      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: 52,
          overflow: "hidden",
          background: COR.surface,
        }}
      >
        <Img
          src={staticFile(arquivo)}
          style={{
            display: "block",
            width: "100%",
            translate: interpolate(
              frame,
              [d + 1.1 * fps, d + (1.1 + duracaoDoEscorre) * fps],
              ["0px 0px", `0px ${-escorreDeVerdade}px`],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.linear },
            ),
          }}
        />

        {/* a ilha, que a captura não traz */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 13,
            translate: "-50% 0",
            width: Math.round(largura * 0.245),
            height: Math.round(largura * 0.072),
            borderRadius: 999,
            background: "#07080a",
          }}
        />

        {/* o brilho do vidro: uma faixa clara atravessando o canto de
            cima, bem fraca. É o que tira o ar de print colado */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "linear-gradient(118deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.05) 16%, transparent 34%)",
          }}
        />
      </div>
    </div>
  );
};
