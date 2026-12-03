import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { COR, FONTE } from "./marca";

const SUAVE = Easing.bezier(0.22, 1, 0.36, 1);
const SAIDA = Easing.bezier(0.55, 0, 0.9, 0.3);

/**
 * As peças de movimento do vídeo de demonstração.
 *
 * A primeira versão era uma sequência de lâminas: cada cena entrava, os
 * elementos subiam uma vez e tudo ficava parado até o corte seco. Lido
 * quadro a quadro estava certo; rodando, parecia apresentação de slides.
 *
 * O que separa aquilo de um vídeo de produto é isto, e tudo aqui é sobre
 * o claro da marca -- ele pediu a pegada da referência, não o fundo
 * escuro dela:
 *
 * - **nada fica parado**: uma deriva lenta e contínua segura a atenção;
 * - **as cenas se encadeiam**: a que sai empurra a que entra, em vez de
 *   sumir;
 * - **o texto chega em pedaços**, no ritmo de quem fala;
 * - **há profundidade**: o fundo anda mais devagar que a frente.
 */

/** O fundo: papel branco com duas luzes de marca que derivam devagar. */
export const FundoVivo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill style={{ background: COR.bg, overflow: "hidden" }}>
      {/* a luz quente, embaixo: é ela que dá o creme da marca ao papel */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "64%",
          width: 1500,
          height: 1500,
          marginLeft: -750,
          marginTop: -750,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${COR.brandTint}, transparent 70%)`,
          opacity: 0.85,
          translate: `${Math.sin(t * 0.21) * 70}px ${Math.cos(t * 0.17) * 50}px`,
        }}
      />
      {/* a segunda luz, mais fria e bem fraca: tira o ar de papel chapado */}
      <div
        style={{
          position: "absolute",
          left: "22%",
          top: "18%",
          width: 1100,
          height: 1100,
          marginLeft: -550,
          marginTop: -550,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${COR.surface2}, transparent 72%)`,
          opacity: 0.7,
          translate: `${Math.cos(t * 0.15) * 60}px ${Math.sin(t * 0.19) * 44}px`,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * A cena, com entrada e saída encadeadas.
 *
 * Recebe a própria duração porque precisa saber quando está acabando:
 * a saída começa antes do último quadro, de modo que a cena seguinte
 * entra enquanto esta ainda está indo embora. É o que troca o corte seco
 * por uma passagem.
 */
export const CenaMotion: React.FC<{
  children: React.ReactNode;
  /** duração desta cena, em segundos */
  dura: number;
  /** o quanto a cena desliza ao entrar e sair */
  desliza?: number;
  /** a primeira cena já começa montada: o quadro zero é a capa */
  semEntrada?: boolean;
}> = ({ children, dura, desliza = 70, semEntrada = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // entrada curta: nas viradas a faixa laranja cobre o corte, e quando
  // ela sai a cena nova já tem de estar inteira na tela
  const entra = semEntrada
    ? 1
    : interpolate(t, [0, 0.28], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: SUAVE,
      });
  const sai = interpolate(t, [dura - 0.42, dura], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SAIDA,
  });

  // Sem deriva própria. Cada peça tinha a sua, com frequência e fase
  // diferentes, e o resultado era um monte de elemento flutuando por
  // conta -- ele viu na hora: "cada elemento às vezes ficava com um
  // movimento estranho". Agora quem move a cena é a câmera, uma só, e
  // tudo anda junto.

  return (
    <AbsoluteFill
      style={{
        opacity: entra * (1 - sai),
        translate: `0px ${(1 - entra) * desliza - sai * desliza}px`,
        scale: String(0.985 + entra * 0.015 - sai * 0.02),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Uma camada que anda mais devagar que o resto: profundidade barata e honesta. */
export const Camada: React.FC<{
  children: React.ReactNode;
  /** 0 = parada com o fundo, 1 = anda com a frente */
  profundidade?: number;
  style?: React.CSSProperties;
}> = ({ children, profundidade = 0.5, style }) => {
  // Sem balanço: o parallax aqui era mais uma senoide fora de fase com
  // as outras. A profundidade quem faz agora é a câmera, que aproxima
  // de um ponto e leva o fundo junto, mais devagar.
  return <div style={{ ...style, opacity: 1 - (1 - profundidade) * 0 }}>{children}</div>;
};

/**
 * O título, chegando palavra por palavra.
 *
 * A linha inteira aparecendo de uma vez é o gesto de um slide. Palavra a
 * palavra é o gesto de alguém falando -- e como há narração por cima, o
 * texto acompanha a voz em vez de competir com ela.
 */
export const TituloMotion: React.FC<{
  linhas: [string, string];
  atrasa?: number;
  tamanho?: number;
}> = ({ linhas, atrasa = 0.2, tamanho = 92 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const palavras = [
    ...linhas[0].split(" ").map((p) => ({ p, laranja: false })),
    { p: "\n", laranja: false },
    ...linhas[1].split(" ").map((p) => ({ p, laranja: true })),
  ];

  let i = -1;
  return (
    <h1
      style={{
        margin: "26px 0 0",
        fontFamily: FONTE,
        fontSize: tamanho,
        lineHeight: 1.0,
        letterSpacing: "-0.035em",
        fontWeight: 800,
        color: COR.ink,
      }}
    >
      {palavras.map((x, k) => {
        if (x.p === "\n") return <br key={k} />;
        i++;
        const d = atrasa + i * 0.075;
        const v = interpolate(t, [d, d + 0.42], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: SUAVE,
        });
        return (
          <span
            key={k}
            style={{
              display: "inline-block",
              marginRight: "0.26em",
              color: x.laranja ? COR.brand : COR.ink,
              opacity: v,
              translate: `0px ${(1 - v) * 26}px`,
              filter: `blur(${(1 - v) * 6}px)`,
            }}
          >
            {x.p}
          </span>
        );
      })}
    </h1>
  );
};

/**
 * O selo de vidro que flutua ao lado do aparelho.
 *
 * É o recurso que a referência usa o tempo todo: um pedaço de informação
 * solto no ar, com o fundo aparecendo por trás. Sobre papel claro ele
 * vira vidro leitoso com uma borda clara -- o mesmo efeito, no material
 * da marca.
 */
export const SeloVidro: React.FC<{
  children: React.ReactNode;
  atrasa: number;
  /** quando ele sai de cena, para não ficar dois selos se contradizendo */
  some?: number;
  /** de que lado ele entra */
  lado?: "esquerda" | "direita";
  style?: React.CSSProperties;
}> = ({ children, atrasa, some, lado = "direita", style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entra = interpolate(t, [atrasa, atrasa + 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const sai = some === undefined ? 1 : interpolate(t, [some, some + 0.35], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const v = entra * sai;
  // sem flutuação própria: o selo entra, assenta e fica -- quem anda é
  // a câmera

  return (
    <div
      style={{
        ...style,
        position: "absolute",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "16px 24px",
        borderRadius: 22,
        background: "rgba(255,255,255,0.72)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: `1px solid ${COR.line}`,
        boxShadow: "0 26px 50px -30px rgba(29,32,38,0.42)",
        fontFamily: FONTE,
        fontSize: 30,
        fontWeight: 800,
        color: COR.ink,
        whiteSpace: "nowrap",
        opacity: v,
        translate: `${(1 - v) * (lado === "direita" ? 44 : -44)}px 0px`,
        scale: String(0.92 + v * 0.08),
      }}
    >
      {children}
    </div>
  );
};

/** o ponto laranja que acompanha os selos */
export const Ponto: React.FC = () => (
  <span
    style={{
      width: 12,
      height: 12,
      borderRadius: 12,
      background: COR.brand,
      flexShrink: 0,
    }}
  />
);

/**
 * A régua de etapas no topo.
 *
 * Cinco traços, o da vez aceso. Custa 60 pixels de altura e resolve a
 * pergunta que todo vídeo de produto deixa no ar -- "quanto falta?" --,
 * que é o que faz a pessoa deslizar para o próximo story.
 */
export const Regua: React.FC<{ etapa: number; de?: number }> = ({ etapa, de = 5 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = interpolate(frame / fps, [0.15, 0.7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <div style={{ display: "flex", gap: 10, opacity: v }}>
      {Array.from({ length: de }).map((_, i) => (
        <span
          key={i}
          style={{
            height: 6,
            width: i + 1 === etapa ? 64 : 26,
            borderRadius: 6,
            background: i + 1 === etapa ? COR.brand : COR.line,
          }}
        />
      ))}
    </div>
  );
};

/**
 * A câmera: aproxima, afasta e passeia pela cena.
 *
 * Esta é a peça que faltava. Com os elementos entrando e parando, cada
 * cena virava uma lâmina -- bonita e imóvel. Vídeo de produto se faz
 * com a câmera andando o tempo todo: ela entra num detalhe, segura, e
 * sai dele para o seguinte. O espectador não vê o movimento; sente que
 * alguém está mostrando a tela para ele.
 *
 * `de` e `para` são {escala, x, y}. A escala cresce a partir do ponto
 * que interessa, e não do centro do quadro: por isso `origem`.
 */
export const Camera: React.FC<{
  children: React.ReactNode;
  de: { escala: number; x?: number; y?: number };
  para: { escala: number; x?: number; y?: number };
  /** quando o movimento começa e quanto dura, em segundos */
  comeca?: number;
  dura?: number;
  /** o ponto de onde a escala cresce, em porcentagem do quadro */
  origem?: string;
}> = ({ children, de, para, comeca = 0, dura = 4, origem = "50% 50%" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const v = interpolate(t, [comeca, comeca + dura], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const escala = de.escala + (para.escala - de.escala) * v;
  const x = (de.x ?? 0) + ((para.x ?? 0) - (de.x ?? 0)) * v;
  const y = (de.y ?? 0) + ((para.y ?? 0) - (de.y ?? 0)) * v;

  return (
    <AbsoluteFill
      style={{
        transformOrigin: origem,
        transform: `scale(${escala}) translate(${x}px, ${y}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * O foco: o anel que acende em cima de um pedaço da tela.
 *
 * É o gesto de apontar o dedo e dizer "olha aqui". Sem ele, mostrar uma
 * tela cheia de coisas e falar de uma delas deixa o espectador
 * procurando. A posição vem em fração da tela do aparelho, porque é
 * assim que ela não se perde quando o celular muda de tamanho.
 */
export const Foco: React.FC<{
  /** posição e tamanho dentro do aparelho, de 0 a 1 */
  x: number;
  y: number;
  largura: number;
  altura: number;
  /** o tamanho do aparelho na cena, para converter a fração em pixels */
  telaLargura: number;
  telaAltura: number;
  atrasa: number;
  rotulo?: string;
}> = ({ x, y, largura, altura, telaLargura, telaAltura, atrasa, rotulo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const v = interpolate(t, [atrasa, atrasa + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // o anel respira: um pulso lento que não vira alarme
  const pulso = 0.5 + Math.sin((t - atrasa) * 3.4) * 0.5;

  return (
    <div
      style={{
        position: "absolute",
        left: x * telaLargura,
        top: y * telaAltura,
        width: largura * telaLargura,
        height: altura * telaAltura,
        borderRadius: 22,
        border: `3px solid ${COR.brand}`,
        boxShadow: `0 0 0 ${6 + pulso * 6}px rgba(249,104,11,${0.18 * v}), 0 0 ${24 + pulso * 20}px rgba(249,104,11,${0.35 * v})`,
        opacity: v,
        scale: String(1.06 - v * 0.06),
        pointerEvents: "none",
      }}
    >
      {rotulo && (
        <span
          style={{
            position: "absolute",
            right: 0,
            top: -62,
            padding: "9px 18px",
            borderRadius: 14,
            background: COR.brand,
            color: COR.brandInk,
            fontFamily: FONTE,
            fontSize: 26,
            fontWeight: 800,
            whiteSpace: "nowrap",
            boxShadow: "0 16px 30px -18px rgba(249,104,11,0.9)",
          }}
        >
          {rotulo}
        </span>
      )}
    </div>
  );
};

/**
 * A varredura laranja das viradas.
 *
 * Entre um assunto e outro -- o link, a cozinha, a Lia -- uma faixa da
 * cor da marca atravessa o quadro na diagonal e leva a cena junto. É o
 * corte que o olho registra como "mudou de capítulo", e a única hora em
 * que o laranja ocupa a tela inteira.
 *
 * Dura meio segundo: mais que isso vira protagonista, e o assunto do
 * vídeo não é a transição.
 */
export const Varredura: React.FC<{ texto?: string }> = ({ texto }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const DURA = 0.62;

  // a faixa entra inclinada por baixo e sai por cima, sempre no mesmo
  // sentido: o vídeo inteiro anda para a mesma direção
  const p = interpolate(t, [0, DURA], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  const y = interpolate(p, [0, 1], [130, -130]);
  const texto1 = interpolate(t, [0.1, 0.26, 0.4, 0.52], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: -200,
          right: -200,
          top: `${y}%`,
          height: "130%",
          background: COR.brand,
          transform: "rotate(-7deg)",
          display: "grid",
          placeItems: "center",
        }}
      >
        {texto && (
          <span
            style={{
              fontFamily: FONTE,
              fontSize: 76,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: COR.brandInk,
              opacity: texto1,
              transform: "rotate(7deg)",
            }}
          >
            {texto}
          </span>
        )}
      </div>
    </AbsoluteFill>
  );
};
