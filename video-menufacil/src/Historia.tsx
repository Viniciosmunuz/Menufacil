import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { GROTESCA } from "./CarrosselComissao";
import { COR, FONTE, seg } from "./marca";

/**
 * O story de venda, no molde do anúncio que ele mandou.
 *
 * Ele gravou um patrocinado da concorrência no Instagram e pediu "um
 * vídeo desse". O que vale ali é o formato, não o texto: um recado por
 * cartão, letra enorme, uma lista que se monta sozinha e um botão
 * embaixo o tempo todo. É feito para ser visto sem som e em três
 * segundos de atenção.
 *
 * **O que eu não copiei:** o fundo preto do último cartão deles (ele já
 * recusou escuro uma vez), os bonecos 3D (não temos, e tela de verdade
 * convence mais que ilustração) e o texto, que é deles.
 *
 * **Sem "sem taxa".** O pagamento online passa pelo Mercado Pago, que
 * cobra a parte dele. O que o vídeo afirma é o que é verdade: a
 * mensalidade é fixa e não há comissão por pedido.
 *
 * O preço é o publicado no site, plano Delivery. Se ele mudar lá, muda
 * aqui -- e os dois lugares de preço do sistema continuam sendo outra
 * história.
 */

export const DURACAO_HISTORIA = 32;

const SUAVE = Easing.bezier(0.16, 1, 0.3, 1);

/** os três cartões, em segundos */
const CARTAO = {
  capa: [0, 9.0],
  lista: [9.0, 21.0],
  fecho: [21.0, 32.0],
} as const;

/**
 * Uma frase da narração, no tempo dela dentro do cartão.
 *
 * O arquivo veio inteiro do ElevenLabs e saiu daqui em oito pedaços
 * (`scripts/corta-voz.mjs`). Cortado em frases, cada uma entra onde o
 * que ela diz aparece na tela -- com o inteiro seria a voz andando por
 * um lado e a imagem pelo outro.
 *
 * O story continua feito para ser visto no mudo: a voz é por cima, não
 * no lugar do que está escrito.
 */
const Voz: React.FC<{ n: number; em: number }> = ({ n, em }) => (
  <Sequence from={seg(em)}>
    <Audio src={staticFile("voz-historia/" + n + ".wav")} />
  </Sequence>
);

/** o preço publicado no site, plano Delivery */
const PRECO = "R$ 120";

// ─── as peças ─────────────────────────────────────────────────────────

/** o salto curto de quem entra: cresce um tiquinho além e volta */
const salta = (t: number, em: number) =>
  interpolate(t, [em, em + 0.3, em + 0.5], [0, 1.06, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

/** o recado grande, linha por linha */
const Recado: React.FC<{
  linhas: string[];
  em?: number;
  tamanho?: number;
  cor?: string;
  realce?: string;
  centro?: boolean;
}> = ({ linhas, em = 0.25, tamanho = 104, cor = COR.ink, realce, centro = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <div
      style={{
        fontFamily: GROTESCA,
        fontSize: tamanho,
        fontWeight: 800,
        lineHeight: 1.02,
        letterSpacing: -tamanho * 0.045,
        color: cor,
        textAlign: centro ? "center" : "left",
      }}
    >
      {linhas.map((l, i) => {
        const v = interpolate(t, [em + i * 0.14, em + i * 0.14 + 0.45], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: SUAVE,
        });
        return (
          <div
            key={i}
            style={{
              opacity: v,
              translate: `0px ${(1 - v) * 26}px`,
              color: realce && l === realce ? COR.brand : undefined,
            }}
          >
            {l}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Uma chip da lista.
 *
 * Elas entram uma a uma e ficam, alternando o recuo -- é o gesto que
 * segura o olho no anúncio da referência: a lista se monta na frente de
 * quem assiste, em vez de aparecer pronta.
 */
const Chip: React.FC<{ texto: string; em: number; recuo: number }> = ({ texto, em, recuo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = salta(frame / fps, em);
  if (v <= 0.01) return null;

  return (
    <div
      style={{
        alignSelf: "flex-start",
        marginLeft: recuo,
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "20px 32px",
        borderRadius: 20,
        background: COR.brand,
        boxShadow: "0 26px 50px -30px rgba(249,104,11,0.95)",
        opacity: Math.min(1, v * 1.6),
        scale: String(v),
      }}
    >
      <span style={{ width: 40, height: 40, borderRadius: 10, background: COR.brandInk, display: "grid", placeItems: "center", flexShrink: 0 }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M4 12.5 9.5 18 20 7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span style={{ fontFamily: GROTESCA, fontSize: 42, fontWeight: 800, color: "#fff", letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>
        {texto}
      </span>
    </div>
  );
};

/** o botão do pé, só no cartão do fecho */
const Botao: React.FC<{ escuro?: boolean; em?: number }> = ({ escuro = false, em = 0.5 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = salta(frame / fps, em);
  return (
    <div
      style={{
        position: "absolute",
        left: 80,
        right: 80,
        bottom: 320,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 22,
        opacity: Math.min(1, v * 1.6),
        scale: String(v),
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "26px 48px",
          borderRadius: 999,
          background: escuro ? COR.bg : COR.brand,
          color: escuro ? COR.brand : "#fff",
          fontFamily: GROTESCA,
          fontSize: 48,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          boxShadow: "0 34px 60px -32px rgba(29,32,38,0.6)",
        }}
      >
        Quero conhecer o Menu Fácil
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
          <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span
        style={{
          fontFamily: GROTESCA,
          fontSize: 34,
          fontWeight: 700,
          color: escuro ? "rgba(255,255,255,0.85)" : COR.muted,
        }}
      >
        menufacildelivery.com.br
      </span>
    </div>
  );
};

/**
 * A câmera lenta de cada cartão.
 *
 * Com cinco segundos por cartão dava para deixar tudo assentar e parar.
 * Com oito e meio, não: cartão imóvel na tela vira imagem, e story que
 * virou imagem o dedo passa. Uma aproximação de 4% ao longo do cartão
 * resolve -- ninguém vê o movimento, todo mundo sente.
 */
const Vivo: React.FC<{ children: React.ReactNode; dura: number }> = ({ children, dura }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = interpolate(frame / fps, [0, dura], [1, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ scale: String(v) }}>{children}</AbsoluteFill>;
};

/**
 * O celular da capa.
 *
 * A medida é a de um aparelho de verdade -- 1170x2532, a mesma da foto
 * que entra nele --, porque a caixa larga e baixa que estava aqui antes
 * não parecia celular nenhum. Moldura, cantos e a ilha do topo vêm do
 * `Aparelho` do outro vídeo; a foto não traz a ilha, e sem ela a tela
 * vira um retângulo qualquer.
 */
const TELA = { largura: 440, altura: 952 } as const;

/** a foto é 1170 de largura: dentro da tela ela fica nesta altura */
const ALTURA_DA_FOTO = (4500 * TELA.largura) / 1170;

const Celular: React.FC<{ em: number }> = ({ em }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const v = interpolate(t, [em, em + 0.7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // escorre devagar: aparelho parado é print, não anúncio
  const y = interpolate(t, [em, em + 8.0], [0, ALTURA_DA_FOTO - TELA.altura], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "relative",
        width: TELA.largura + 24,
        height: TELA.altura + 24,
        padding: 12,
        borderRadius: 60,
        background: "linear-gradient(160deg, #ffffff, #e6dbca)",
        boxShadow: "0 60px 110px -40px rgba(0,0,0,0.5)",
        opacity: v,
        translate: `0px ${(1 - v) * 90}px`,
      }}
    >
      <div
        style={{
          position: "relative",
          width: TELA.largura,
          height: TELA.altura,
          borderRadius: 48,
          overflow: "hidden",
          background: COR.bg,
        }}
      >
        <Img
          src={staticFile("telas/cardapio-longo.png")}
          style={{ position: "absolute", left: 0, top: 0, width: TELA.largura, display: "block", translate: `0px ${-y}px` }}
        />
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: 14,
            translate: "-50% 0",
            width: 108,
            height: 28,
            borderRadius: 999,
            background: "#000",
          }}
        />
      </div>
    </div>
  );
};

// ─── os cartões ───────────────────────────────────────────────────────

/** 1: a capa, laranja cheia -- o único cartão em que a cor toma a tela */
const Capa: React.FC<{ dura: number }> = ({ dura }) => (
  <AbsoluteFill style={{ background: COR.brand, overflow: "hidden" }}>
    {/* a mancha mais escura do fundo, como no anúncio da referência */}
    <div
      style={{
        position: "absolute",
        left: "-20%",
        top: "42%",
        width: "140%",
        height: "70%",
        borderRadius: "50%",
        background: COR.brandPress,
        opacity: 0.45,
      }}
    />
    <Vivo dura={dura}>
    <AbsoluteFill style={{ padding: "150px 70px 280px", alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("logo-menufacil.svg")} style={{ height: 60, filter: "brightness(0) invert(1)" }} />
      <div style={{ marginTop: 48 }}>
        <Recado linhas={["O DELIVERY", "DO SEU RESTAURANTE,", "DE PONTA A PONTA."]} tamanho={76} cor="#fff" />
      </div>
      <div style={{ marginTop: 52 }}>
        <Celular em={0.6} />
      </div>
    </AbsoluteFill>
    </Vivo>
    <Voz n={1} em={0.5} />
    <Voz n={2} em={3.4} />
  </AbsoluteFill>
);

/** 2: a lista que se monta sozinha */
const Lista: React.FC<{ dura: number }> = ({ dura }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${COR.surface}, ${COR.surface3})` }}>
    <Vivo dura={dura}>
    <AbsoluteFill style={{ padding: "150px 70px 280px", alignItems: "center", justifyContent: "center" }}>
      <Recado linhas={["No seu delivery:"]} tamanho={82} />
      <div style={{ marginTop: 56, display: "flex", flexDirection: "column", gap: 24, width: "100%" }}>
        <Chip texto="CARDÁPIO PELO LINK" em={0.8} recuo={0} />
        <Chip texto="PEDIDO DIRETO NO PAINEL" em={2.15} recuo={52} />
        <Chip texto="PIX PAGO NA HORA" em={4.2} recuo={18} />
        <Chip texto="COMANDA NA COZINHA" em={5.6} recuo={68} />
        <Chip texto="IA QUE ATENDE NO WHATSAPP" em={7.3} recuo={0} />
      </div>
    </AbsoluteFill>
    </Vivo>
    {/* três frases para cinco faixas: duas delas trazem uma pausa por
        dentro, e é nessa pausa que a faixa seguinte entra */}
    <Voz n={3} em={0.8} />
    <Voz n={4} em={4.2} />
    <Voz n={5} em={7.3} />
  </AbsoluteFill>
);

/** o preço, que salta junto com a frase que o diz */
const Preco: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = salta(frame / fps, 3.8);
  return (
    <div style={{ opacity: Math.min(1, v * 1.6), scale: String(v), marginTop: 64, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, fontFamily: GROTESCA }}>
        <span style={{ fontSize: 132, fontWeight: 800, letterSpacing: "-0.05em", color: COR.brand }}>{PRECO}</span>
        <span style={{ fontSize: 52, fontWeight: 800, color: COR.muted }}>/mês</span>
      </div>
      <span style={{ fontFamily: FONTE, fontSize: 34, fontWeight: 700, color: COR.muted, marginTop: 10 }}>
        plano Delivery
      </span>
    </div>
  );
};

/** 3: o preço e o fecho */
const Fecho: React.FC<{ dura: number }> = ({ dura }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${COR.bg}, ${COR.surface2})` }}>
    <Vivo dura={dura}>
    <AbsoluteFill style={{ padding: "150px 70px 560px", alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("logo-menufacil.svg")} style={{ height: 76 }} />
      <div style={{ marginTop: 70 }}>
        <Recado linhas={["Mensalidade fixa.", "Sem comissão", "por pedido."]} tamanho={96} realce="Sem comissão" />
      </div>
      <Preco />
    </AbsoluteFill>
    </Vivo>
    <Botao em={7.0} />
    <Voz n={6} em={0.6} />
    <Voz n={7} em={3.95} />
    <Voz n={8} em={7.2} />
  </AbsoluteFill>
);

// ─── o story ──────────────────────────────────────────────────────────

export const Historia: React.FC = () => (
  <AbsoluteFill style={{ background: COR.bg }}>
    {(
      [
        [Capa, CARTAO.capa],
        [Lista, CARTAO.lista],
        [Fecho, CARTAO.fecho],
      ] as const
    ).map(([Cartao, [de, ate]], i) => (
      <Sequence key={i} from={seg(de)} durationInFrames={seg(ate - de)}>
        <Cartao dura={ate - de} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
