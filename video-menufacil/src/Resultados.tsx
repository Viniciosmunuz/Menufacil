import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import { GROTESCA, SERIFA } from "./CarrosselComissao";
import { COR, FPS, seg } from "./marca";

// "Resultados": um mês de um restaurante de verdade, contado em números.
//
// Pedido dele em 15/11/2026, depois de puxar o fechamento de outubro do
// Papaléguas. É a peça de prova: as outras explicam o que o sistema faz,
// esta mostra o que aconteceu quando alguém usou.
//
// **Nenhum valor em dinheiro.** Ele pediu assim, e está certo: faturamento
// é assunto do dono do restaurante, não de propaganda. Os números daqui
// são de movimento -- pedidos, clientes, quem voltou --, que provam o
// mesmo e não expõem ninguém.
//
// **Nenhum nome.** O vídeo diz "um restaurante", não qual. Se o dono do
// Papaléguas autorizar depois, é trocar a linha de abertura e a assinatura
// do fim; sem a palavra dele, o case é anônimo.
//
// Os números saíram do painel em 15/11/2026: 286 pedidos em outubro, 200
// clientes nos últimos 30 dias, 168 deles chegando pela primeira vez, 59
// pedidos de quem já tinha pedido antes e 19 pedidos no melhor dia. Se o
// vídeo for refeito com outro mês, é só trocar o bloco CENAS.
//
// Valem as regras das outras peças: fundo claro, Bricolage pesada no
// título, nenhuma cidade, nada de "sem taxa", e nada de abrir com "sábado
// à noite".

const PRESO = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** as cenas, em segundos: [entra, sai]. Cada uma se cruza um pouco com a seguinte. */
const CENA = {
  abertura: [0, 3.6],
  pedidos: [3.4, 7.8],
  clientes: [7.6, 12.2],
  voltaram: [12.0, 16.2],
  melhorDia: [16.0, 19.6],
  fecho: [19.4, 23.4],
} as const;

export const DURACAO_RESULTADOS = CENA.fecho[1];
export const QUADROS_RESULTADOS = Math.round(DURACAO_RESULTADOS * FPS);

/** o tempo da cena, em segundos, e uma mola que parte de um instante */
const useTempo = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const mola = (em: number, rigidez = 130, amortece = 16) =>
    spring({ frame: frame - em * fps, fps, config: { stiffness: rigidez, damping: amortece, mass: 0.9 } });
  return { t, mola };
};

/** A cena aparece e some com um esmaecer curto e um passo para cima. */
const Cena: React.FC<{ de: readonly [number, number]; children: React.ReactNode }> = ({ de, children }) => {
  const dura = de[1] - de[0];
  const Dentro: React.FC = () => {
    const { t } = useTempo();
    const entra = interpolate(t, [0, 0.34], [0, 1], PRESO);
    const sai = interpolate(t, [dura - 0.3, dura], [1, 0], PRESO);
    return (
      <AbsoluteFill
        style={{
          padding: "0 92px",
          justifyContent: "center",
          opacity: Math.min(entra, sai),
          transform: `translateY(${(1 - entra) * 28 - (1 - sai) * 28}px)`,
        }}
      >
        {children}
      </AbsoluteFill>
    );
  };
  return (
    <Sequence from={seg(de[0])} durationInFrames={seg(dura)}>
      <Dentro />
    </Sequence>
  );
};

/**
 * O número grande, contando de zero até ele.
 *
 * A contagem não é enfeite: ela faz o olho esperar o número terminar, e
 * é esse meio segundo de espera que dá peso ao que está escrito embaixo.
 * Termina cedo, bem antes de a cena sair, para o número ficar parado
 * tempo suficiente de ser lido.
 */
const Numero: React.FC<{ ate: number; em: number; tamanho?: number; cor?: string }> = ({
  ate,
  em,
  tamanho = 300,
  cor = COR.brand,
}) => {
  const { t, mola } = useTempo();
  const andar = interpolate(t, [em, em + 1.1], [0, 1], PRESO);
  // desacelera no fim: os últimos números passam devagar, como um contador
  const suave = 1 - Math.pow(1 - andar, 3);
  const m = mola(em, 150, 18);
  return (
    <div
      style={{
        fontFamily: GROTESCA,
        fontWeight: 800,
        fontSize: tamanho,
        lineHeight: 0.9,
        letterSpacing: "-0.05em",
        color: cor,
        fontVariantNumeric: "tabular-nums",
        transform: `scale(${0.82 + m * 0.18})`,
        transformOrigin: "left center",
      }}
    >
      {Math.round(ate * suave)}
    </div>
  );
};

/** O título que entra palavra por palavra. */
const Titulo: React.FC<{ texto: string; em: number; tamanho?: number; cor?: string; peso?: number }> = ({
  texto,
  em,
  tamanho = 86,
  cor = COR.ink,
  peso = 800,
}) => {
  const { mola } = useTempo();
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        columnGap: tamanho * 0.24,
        fontFamily: GROTESCA,
        fontWeight: peso,
        fontSize: tamanho,
        lineHeight: 1.04,
        letterSpacing: "-0.04em",
        color: cor,
      }}
    >
      {texto.split(" ").map((p, i) => {
        const m = mola(em + i * 0.07, 150, 17);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: Math.min(1, m * 1.5),
              transform: `translateY(${(1 - m) * tamanho * 0.45}px)`,
            }}
          >
            {p}
          </span>
        );
      })}
    </div>
  );
};

/** A linha miúda embaixo do número: o que ele é. */
const Legenda: React.FC<{ texto: string; em: number; tamanho?: number; cor?: string }> = ({
  texto,
  em,
  tamanho = 46,
  cor = COR.muted,
}) => {
  const { mola } = useTempo();
  const m = mola(em, 140, 18);
  return (
    <div
      style={{
        fontFamily: GROTESCA,
        fontWeight: 600,
        fontSize: tamanho,
        lineHeight: 1.25,
        letterSpacing: "-0.02em",
        color: cor,
        opacity: Math.min(1, m * 1.6),
        transform: `translateY(${(1 - m) * 18}px)`,
      }}
    >
      {texto}
    </div>
  );
};

/** A frase em serifada itálica, que marca o que o número quer dizer. */
const Remate: React.FC<{ texto: string; em: number; tamanho?: number }> = ({ texto, em, tamanho = 58 }) => {
  const { mola } = useTempo();
  const m = mola(em, 130, 19);
  return (
    <div
      style={{
        fontFamily: SERIFA,
        fontSize: tamanho,
        lineHeight: 1.2,
        letterSpacing: "-0.01em",
        color: COR.brand,
        opacity: Math.min(1, m * 1.5),
        transform: `translateY(${(1 - m) * 20}px)`,
      }}
    >
      {texto}
    </div>
  );
};

/** O cartão creme, do mesmo feitio dos cartões do painel. */
const Cartao: React.FC<{ em: number; children: React.ReactNode }> = ({ em, children }) => {
  const { mola } = useTempo();
  const m = mola(em, 140, 18);
  return (
    <div
      style={{
        background: COR.surface,
        border: `2px solid ${COR.line}`,
        borderRadius: 40,
        padding: "48px 52px",
        opacity: Math.min(1, m * 1.6),
        transform: `translateY(${(1 - m) * 26}px)`,
      }}
    >
      {children}
    </div>
  );
};

/**
 * O fundo: branco, com um clarão laranja bem diluído que desce devagar.
 *
 * Ele recusou o comercial de fundo preto: o caro, no papel da marca, se
 * faz com espaço e sombra, não com escuro. O clarão é o único movimento
 * que atravessa o vídeo inteiro -- uma esteira lenta, do jeito que ele
 * pediu no site.
 */
const Fundo: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const andar = frame / durationInFrames;
  return (
    <AbsoluteFill style={{ background: COR.bg }}>
      <div
        style={{
          position: "absolute",
          left: "-18%",
          top: `${8 + andar * 26}%`,
          width: "136%",
          height: "58%",
          background: `radial-gradient(60% 50% at 50% 50%, ${COR.brandTint} 0%, rgba(252,228,212,0) 72%)`,
          opacity: 0.85,
        }}
      />
    </AbsoluteFill>
  );
};

/** A assinatura do fim. */
const Marca: React.FC<{ em: number }> = ({ em }) => {
  const { mola } = useTempo();
  const m = mola(em, 140, 18);
  return (
    <div style={{ opacity: Math.min(1, m * 1.6), transform: `translateY(${(1 - m) * 22}px)` }}>
      <div
        style={{
          fontFamily: GROTESCA,
          fontWeight: 800,
          fontSize: 96,
          letterSpacing: "-0.045em",
          color: COR.ink,
        }}
      >
        Menu<span style={{ color: COR.brand }}>Fácil</span>
      </div>
      <div style={{ fontFamily: GROTESCA, fontWeight: 600, fontSize: 42, color: COR.muted, marginTop: 14 }}>
        menufacildelivery.com.br
      </div>
    </div>
  );
};

export const Resultados: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: COR.bg, overflow: "hidden" }}>
      <Fundo />

      {/* Abertura: diz de saída que o que vem é de verdade. Sem isso, os
          números do meio seriam lidos como promessa de propaganda. */}
      <Cena de={CENA.abertura}>
        <Titulo texto="Um restaurante." em={0.15} tamanho={96} />
        <Titulo texto="Um mês." em={0.42} tamanho={96} cor={COR.brand} />
        <div style={{ height: 34 }} />
        <Legenda texto="Os números são do painel dele, sem retoque." em={0.95} />
      </Cena>

      {/* O número que carrega o vídeo. "Nenhum digitado à mão" é o que
          separa isto de um relatório de vendas qualquer: o mérito não é
          vender 286 vezes, é nenhuma delas ter passado por um caderno. */}
      <Cena de={CENA.pedidos}>
        <Numero ate={286} em={0.2} />
        <div style={{ height: 26 }} />
        <Titulo texto="pedidos no mês" em={0.9} tamanho={76} />
        <div style={{ height: 30 }} />
        <Remate texto="Nenhum digitado à mão." em={1.5} />
      </Cena>

      {/* Dois números na mesma cena porque um explica o outro: a maior
          parte do movimento é gente que nunca tinha pedido ali. */}
      <Cena de={CENA.clientes}>
        <Cartao em={0.2}>
          <Numero ate={200} em={0.35} tamanho={190} />
          <div style={{ height: 18 }} />
          <Legenda texto="clientes em 30 dias" em={0.8} tamanho={48} cor={COR.ink} />
        </Cartao>
        <div style={{ height: 36 }} />
        <Cartao em={1.25}>
          <Numero ate={168} em={1.4} tamanho={190} cor={COR.success} />
          <div style={{ height: 18 }} />
          <Legenda texto="pediram ali pela primeira vez" em={1.85} tamanho={48} cor={COR.ink} />
        </Cartao>
      </Cena>

      {/* Quem volta é o número que o dono de restaurante entende na hora:
          não há propaganda que compre cliente repetindo. */}
      <Cena de={CENA.voltaram}>
        <Numero ate={59} em={0.2} />
        <div style={{ height: 26 }} />
        <Titulo texto="pedidos de quem já tinha pedido antes" em={0.85} tamanho={68} />
        <div style={{ height: 30 }} />
        <Remate texto="Voltaram pelo mesmo link." em={1.6} />
      </Cena>

      {/* O pico. Serve para responder a objeção que ninguém fala em voz
          alta: "no corre-corre isso trava". */}
      <Cena de={CENA.melhorDia}>
        <Titulo texto="No dia mais cheio," em={0.15} tamanho={72} cor={COR.muted} peso={600} />
        <div style={{ height: 22 }} />
        <Numero ate={19} em={0.5} />
        <div style={{ height: 26 }} />
        <Titulo texto="pedidos num domingo só" em={1.1} tamanho={72} />
        <div style={{ height: 30 }} />
        <Remate texto="Todos chegaram prontos na cozinha." em={1.7} />
      </Cena>

      <Cena de={CENA.fecho}>
        <Titulo texto="O cliente pede pelo link." em={0.15} tamanho={78} />
        <div style={{ height: 18 }} />
        <Titulo texto="O pedido chega impresso." em={0.5} tamanho={78} cor={COR.brand} />
        <div style={{ height: 70 }} />
        <Marca em={1.3} />
      </Cena>
    </AbsoluteFill>
  );
};
