import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import { GROTESCA } from "./CarrosselComissao";
import { COR, FONTE, seg } from "./marca";
import { FundoVivo, Varredura } from "./motion";
import { QrPix } from "./qr-pix";

/**
 * Reel do pedido perdido no WhatsApp.
 *
 * O roteiro dele, em cinco tempos: a conversa enchendo, as três
 * mensagens que formam o pedido acendendo uma a uma, o cliente montando
 * o mesmo pedido no cardápio, a comanda inteira no painel e o fecho.
 *
 * **A primeira versão tinha 15 segundos e ele achou curta.** Agora são
 * trinta, com locução -- e o tempo a mais não foi diluído no que já
 * havia: entrou a cena do cardápio, que é o outro lado do argumento. Sem
 * ela o vídeo só reclama do WhatsApp; com ela ele mostra de onde vem o
 * pedido inteiro.
 *
 * **A tela é a do dono, e por isso os lados são estes.** Nos vídeos da
 * Lia quem segura o telefone é o cliente, e o verde fica com ele. Aqui
 * quem assiste é o dono do restaurante vendo a própria caixa de
 * entrada: o cliente chega branco à esquerda, a loja responde verde à
 * direita. Trocar isso faria a cena contar outra história.
 *
 * **O realce vive na própria bolha.** A primeira ideia era um anel solto
 * por cima, posicionado em fração de tela como o `Foco` do vídeo de
 * demonstração. Mas aqui a pilha é ancorada no fundo da janela e a
 * altura de cada bolha depende de onde o texto quebra: qualquer
 * coordenada escrita à mão sai do lugar. Então quem acende é a bolha, e
 * não há posição nenhuma para errar.
 *
 * **O pé do quadro é do Instagram.** Legenda, botões e barra de
 * progresso ficam por cima do vídeo: conteúdo nosso nessa faixa chega
 * cortado ao telefone de quem assiste. Daí os 250 de margem embaixo.
 *
 * **Nada é medido.** O pedido, o nome e a rua são cena, como em todas as
 * peças. A taxa de R$ 3,00 é a que o Papaléguas cobra de verdade nos
 * bairros dele; o resto é inventado.
 */

export const DURACAO_PERDIDO = 38.5;

const SUAVE = Easing.bezier(0.16, 1, 0.3, 1);

/** a margem do quadro; os 250 de baixo são a faixa da interface do Instagram */
const PADDING = "90px 70px 250px";

/** os instantes do roteiro, em segundos */
const T = {
  /** a janela do WhatsApp entra */
  janela: 0.5,
  /** o resto da conversa apaga e as três bolhas do pedido acendem */
  destaque: 6.4,
  /** o cliente montando o pedido no cardápio */
  cardapio: 15.2,
  /** a comanda no painel */
  painel: 26.2,
  /** o fecho com o endereço do site */
  cta: 33.6,
} as const;

/**
 * A narração.
 *
 * Mesmo caminho da `Chamada`: a locução sai do ElevenLabs, na mesma voz
 * das outras peças, e é cortada em uma faixa por frase em
 * `public/voz-perdido/1..7.wav`. Uma faixa por frase, e não um arquivo
 * só, porque assim o respiro fica entre as frases e a cena pode andar no
 * passo dela sem esticar a voz.
 *
 * Enquanto as faixas não chegam, `TEM_VOZ` fica falso e o vídeo roda
 * mudo -- os tempos abaixo são a estimativa da fala, e viram a medida
 * real quando o áudio existir.
 */
const TEM_VOZ = true;

/** o texto da locução, frase por frase, e quando cada uma entra */
export const NARRACAO: { t: number; texto: string }[] = [
  { t: 0.4, texto: "O pedido chega assim: no meio da conversa." },
  { t: 3.6, texto: "Um pedaço aqui, outro lá embaixo." },
  { t: 6.8, texto: "O item numa mensagem. A observação em outra. O endereço em outra." },
  { t: 11.9, texto: "E é você quem junta tudo, com a cozinha cheia." },
  { t: 15.6, texto: "No Menu Fácil, quem monta o pedido é o cliente." },
  { t: 19.0, texto: "Ele escolhe o prato, escreve a observação e põe o endereço." },
  { t: 23.0, texto: "E paga no Pix ali mesmo, sem sair do cardápio." },
  { t: 26.6, texto: "O pedido chega inteiro, num lugar só." },
  { t: 29.4, texto: "Item, observação, endereço e a taxa do bairro já somada." },
  { t: 34.0, texto: "Quer ver funcionando? menufacildelivery ponto com ponto br." },
];

/**
 * As cores do WhatsApp.
 *
 * Mesma razão de `lia-pecas.tsx`: ficam fora de `marca.ts`, que é a
 * paleta do MenuFácil e não leva verde nenhum. São citação de uma
 * interface que o espectador reconhece sem precisar de legenda.
 */
const ZAP = {
  barra: "#008069",
  parede: "#ECE5DD",
  recebida: "#ffffff",
  enviada: "#D9FDD3",
  tinta: "#111b21",
  hora: "rgba(17,27,33,0.45)",
  visto: "#53BDEB",
} as const;

// ─── a conversa ───────────────────────────────────────────────────────

type Fala = {
  de: "cliente" | "loja";
  /** quando a bolha entra, em segundos */
  t: number;
  hora: string;
  texto: string;
  /** o rótulo do realce, nas bolhas que compõem o pedido */
  realce?: string;
  /** quando esta bolha acende: cada uma na palavra dela, na locução */
  acendeEm?: number;
};

const FALAS: Fala[] = [
  { de: "cliente", t: 1.1, hora: "19:38", texto: "boa noite, tão entregando?" },
  { de: "loja", t: 1.7, hora: "19:38", texto: "Boa noite! Tamo sim 😊" },
  { de: "cliente", t: 2.3, hora: "19:39", texto: "manda o cardápio?" },
  { de: "loja", t: 2.9, hora: "19:39", texto: "Já te mando!" },
  { de: "cliente", t: 3.7, hora: "19:40", texto: "quero um contra filé", realce: "o item", acendeEm: 7.0 },
  { de: "cliente", t: 4.4, hora: "19:40", texto: "sem cebola, por favor", realce: "a observação", acendeEm: 8.5 },
  { de: "cliente", t: 5.1, hora: "19:41", texto: "rua das Flores, 128 — perto da praça", realce: "o endereço", acendeEm: 10.2 },
  { de: "cliente", t: 5.8, hora: "19:41", texto: "quanto deu?" },
];

/** o rótulo laranja que diz o que aquela bolha é */
const Rotulo: React.FC<{ texto: string; atrasa: number }> = ({ texto, atrasa }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = interpolate(frame / fps, [atrasa, atrasa + 0.4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  return (
    <span
      style={{
        marginLeft: "auto",
        alignSelf: "center",
        padding: "10px 20px",
        borderRadius: 999,
        background: COR.brand,
        color: "#fff",
        fontFamily: GROTESCA,
        fontSize: 28,
        fontWeight: 700,
        whiteSpace: "nowrap",
        boxShadow: "0 16px 30px -18px rgba(249,104,11,0.9)",
        opacity: v,
        translate: `${(1 - v) * 24}px 0px`,
      }}
    >
      {texto}
    </span>
  );
};

/** uma bolha da conversa, no padrão do WhatsApp */
const Bolha: React.FC<{ fala: Fala; apaga: number }> = ({ fala, apaga }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const daLoja = fala.de === "loja";

  const entra = interpolate(t, [fala.t, fala.t + 0.34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // cada bolha acende na palavra dela, e não as três de uma vez: é o que
  // faz a locução e a tela andarem juntas
  const anel =
    fala.acendeEm === undefined
      ? 0
      : interpolate(t, [fala.acendeEm, fala.acendeEm + 0.45], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: SUAVE,
        });
  // o anel respira sem virar alarme, como no painel
  const pulso = 0.5 + Math.sin((t - (fala.acendeEm ?? 0)) * 5) * 0.5;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: daLoja ? "flex-end" : "flex-start",
        opacity: entra * (fala.realce ? 1 : 1 - apaga * 0.5),
        translate: `0px ${(1 - entra) * 24}px`,
      }}
    >
      <div
        style={{
          maxWidth: "70%",
          padding: "20px 26px 12px",
          borderRadius: 24,
          borderTopRightRadius: daLoja ? 6 : 24,
          borderTopLeftRadius: daLoja ? 24 : 6,
          background: daLoja ? ZAP.enviada : ZAP.recebida,
          color: ZAP.tinta,
          fontFamily: FONTE,
          fontSize: 40,
          fontWeight: 600,
          lineHeight: 1.3,
          scale: String(0.97 + entra * 0.03 + anel * 0.02),
          boxShadow: fala.realce
            ? `0 2px 3px rgba(11,20,26,0.13), 0 0 0 ${anel * (3 + pulso * 2)}px ${COR.brand}, 0 0 ${anel * (22 + pulso * 14)}px rgba(249,104,11,${0.45 * anel})`
            : "0 2px 3px rgba(11,20,26,0.13)",
        }}
      >
        {fala.texto}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 8,
            marginTop: 4,
            fontSize: 24,
            fontWeight: 600,
            color: ZAP.hora,
          }}
        >
          {fala.hora}
          {daLoja && (
            <svg width="30" height="18" viewBox="0 0 20 12" fill="none">
              <path
                d="M1 6.4 4.1 9.6 10.6 2.4M8.4 6.4l3.1 3.2L18 2.4"
                stroke={ZAP.visto}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      </div>
      {fala.realce && anel > 0.01 && <Rotulo texto={fala.realce} atrasa={fala.acendeEm ?? 0} />}
    </div>
  );
};

/**
 * A janela: barra verde, papel de parede e a pilha ancorada no fundo.
 *
 * Só as bolhas que já chegaram entram no layout. Bolha futura invisível
 * continuaria ocupando o lugar dela, e a pilha ancorada embaixo subiria
 * antes da hora -- a conversa começaria pelo meio.
 */
const JanelaDoDono: React.FC<{ apaga: number }> = ({ apaga }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entra = interpolate(t, [T.janela, T.janela + 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const chegaram = FALAS.filter((f) => t >= f.t);

  return (
    <div
      style={{
        borderRadius: 46,
        overflow: "hidden",
        background: ZAP.parede,
        boxShadow: "0 40px 90px -40px rgba(29,32,38,0.45)",
        opacity: entra,
        translate: `0px ${(1 - entra) * 34}px`,
        scale: String(0.97 + entra * 0.03),
      }}
    >
      {/* a barra de cima: a conversa é com o cliente, vista do balcão */}
      <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "24px 32px", background: ZAP.barra }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)">
          <path d="M15.4 4.6 8 12l7.4 7.4 1.4-1.4L10.8 12l6-6z" />
        </svg>
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: 999,
            background: "rgba(255,255,255,0.22)",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="rgba(255,255,255,0.9)">
            <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5 0-9 2.7-9 6v2h18v-2c0-3.3-4-6-9-6z" />
          </svg>
        </div>
        <div style={{ fontFamily: FONTE, minWidth: 0 }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#fff" }}>Cliente</div>
          <div style={{ fontSize: 28, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>online</div>
        </div>
      </div>

      {/* o papel de parede, com a textura discreta de sempre */}
      <div style={{ position: "relative", padding: "30px 0 34px" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.5,
            backgroundImage:
              "radial-gradient(rgba(17,27,33,0.05) 2px, transparent 2px), radial-gradient(rgba(17,27,33,0.04) 2px, transparent 2px)",
            backgroundSize: "70px 70px, 70px 70px",
            backgroundPosition: "0 0, 35px 35px",
          }}
        />
        <div
          style={{
            position: "relative",
            height: 1020,
            overflow: "hidden",
            padding: "0 38px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            gap: 24,
          }}
        >
          {chegaram.map((f) => (
            <Bolha key={f.t} fala={f} apaga={apaga} />
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── o pedido no painel ───────────────────────────────────────────────

/**
 * Uma linha da comanda.
 *
 * O realce chega e vai embora: ele serve para o olho reencontrar o que
 * estava espalhado na conversa, e depois sai da frente do conteúdo.
 */
const Linha: React.FC<{
  children: React.ReactNode;
  atrasa: number;
  acende?: number;
  style?: React.CSSProperties;
}> = ({ children, atrasa, acende, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entra = interpolate(t, [atrasa, atrasa + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const brilho =
    acende === undefined
      ? 0
      : interpolate(t, [acende, acende + 0.22, acende + 1.1, acende + 1.5], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  return (
    <div
      style={{
        padding: "18px 26px",
        borderRadius: 20,
        background: brilho > 0 ? COR.brandTint : COR.surface,
        border: `2px solid ${brilho > 0 ? COR.brandLine : COR.line}`,
        ...style,
        opacity: entra,
        translate: `0px ${(1 - entra) * 26}px`,
      }}
    >
      {children}
    </div>
  );
};

/**
 * A comanda do painel, desenhada em tamanho de vídeo.
 *
 * Mesmo critério da `TelaDoPainel`: captura do painel exigiria uma
 * máquina com login, e reduzida ao tamanho do quadro os nomes e os
 * valores -- que são o assunto da cena -- ficariam ilegíveis. Então é o
 * layout do sistema, nas cores do sistema e na Nunito do sistema, com a
 * letra grande o bastante para alguém ler no celular.
 */
const Comanda: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const P = T.painel;
  const entra = interpolate(t, [P, P + 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // no fecho a comanda sobe e encolhe um fio, abrindo lugar para o
  // endereço do site sem sair de cena
  const recua = interpolate(t, [T.cta, T.cta + 0.6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <div
      style={{
        background: COR.bg,
        borderRadius: 40,
        border: `2px solid ${COR.line}`,
        boxShadow: "0 50px 100px -50px rgba(29,32,38,0.5)",
        padding: "36px 38px 38px",
        fontFamily: FONTE,
        color: COR.ink,
        opacity: entra,
        translate: `0px ${(1 - entra) * 40 - recua * 70}px`,
        scale: String(0.96 + entra * 0.04 - recua * 0.06),
      }}
    >
      {/* o topo da comanda: número, hora e o tipo do pedido */}
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <span style={{ fontSize: 56, fontWeight: 800, letterSpacing: "-0.02em" }}>Pedido #12</span>
        <span style={{ fontSize: 32, fontWeight: 700, color: COR.muted }}>19:41</span>
        <span
          style={{
            marginLeft: "auto",
            padding: "12px 24px",
            borderRadius: 999,
            background: COR.brandTint,
            color: COR.brandPress,
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          Entrega
        </span>
        <span
          style={{
            padding: "12px 24px",
            borderRadius: 999,
            background: COR.successSoft,
            color: COR.successInk,
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          Pago · Pix
        </span>
      </div>
      <div style={{ fontSize: 32, fontWeight: 700, color: COR.muted, marginTop: 8 }}>
        Marina Souza · (92) 99187-4420
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 28 }}>
        <Linha atrasa={P + 0.35} acende={32.4}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontSize: 40, fontWeight: 800, color: COR.brandPress }}>1×</span>
            <span style={{ fontSize: 40, fontWeight: 800 }}>Contra filé</span>
            <span style={{ marginLeft: "auto", fontSize: 38, fontWeight: 800 }}>R$ 34,00</span>
          </div>
        </Linha>

        <Linha atrasa={P + 0.6} acende={30.6}>
          <div style={{ fontSize: 28, fontWeight: 800, color: COR.muted, letterSpacing: "0.04em" }}>OBSERVAÇÃO</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 4 }}>sem cebola</div>
        </Linha>

        <Linha atrasa={P + 0.85} acende={31.5}>
          <div style={{ fontSize: 28, fontWeight: 800, color: COR.muted, letterSpacing: "0.04em" }}>ENDEREÇO</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 4 }}>Rua das Flores, 128 — Centro</div>
          <div style={{ fontSize: 30, fontWeight: 700, color: COR.muted, marginTop: 2 }}>perto da praça</div>
        </Linha>
      </div>

      {/* o pé: a taxa do bairro e o total, que o sistema soma sozinho */}
      <Linha atrasa={P + 1.1} acende={29.7} style={{ marginTop: 20, background: "transparent", border: "none", padding: 0 }}>
        <div style={{ paddingTop: 22, borderTop: `2px dashed ${COR.lineForte}` }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: COR.muted }}>
            <span>Taxa de entrega · Centro</span>
            <span style={{ marginLeft: "auto" }}>R$ 3,00</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", marginTop: 12 }}>
            <span style={{ fontSize: 44, fontWeight: 800 }}>Total</span>
            <span style={{ marginLeft: "auto", fontSize: 60, fontWeight: 800, letterSpacing: "-0.03em" }}>R$ 37,00</span>
          </div>
        </div>
      </Linha>
    </div>
  );
};

// ─── o texto de tela ──────────────────────────────────────────────────

/**
 * O texto grande.
 *
 * Bricolage pesada, uma fonte só, destaque pela cor: é a letra das peças
 * de divulgação. A Nunito fica onde ela mora, dentro das telas do
 * sistema.
 *
 * **Com locução, o texto não repete a fala.** Só o gancho dele e o fecho
 * aparecem escritos; no meio quem conta são a conversa, o cardápio e a
 * comanda, para quem assiste sem som acompanhar sem ler legenda do que
 * já está sendo dito.
 */
const Frase: React.FC<{
  /** uma linha por item; a última sai em laranja */
  linhas: string[];
  de: number;
  ate?: number;
  tamanho?: number;
}> = ({ linhas, de, ate, tamanho = 76 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entra = interpolate(t, [de, de + 0.42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const sai =
    ate === undefined
      ? 1
      : interpolate(t, [ate, ate + 0.3], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const v = entra * sai;
  if (v <= 0.01) return null;

  return (
    <div
      style={{
        fontFamily: GROTESCA,
        fontSize: tamanho,
        fontWeight: 800,
        lineHeight: 1.04,
        letterSpacing: -tamanho * 0.042,
        color: COR.ink,
        opacity: v,
        translate: `0px ${(1 - entra) * 22}px`,
      }}
    >
      {linhas.map((l, i) => (
        <div key={i} style={i === linhas.length - 1 ? { color: COR.brand } : undefined}>
          {l}
        </div>
      ))}
    </div>
  );
};

/** o fecho: a marca, a pergunta e o endereço do site */
const Fecho: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const v = interpolate(frame / fps, [T.cta, T.cta + 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  if (v <= 0.01) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 70,
        right: 70,
        bottom: 36,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 22,
        opacity: v,
        translate: `0px ${(1 - v) * 30}px`,
      }}
    >
      <Img src={staticFile("logo-menufacil.svg")} style={{ height: 68 }} />
      <span style={{ fontFamily: GROTESCA, fontSize: 44, fontWeight: 700, color: COR.ink }}>
        Quer ver uma demonstração?
      </span>
      <span
        style={{
          padding: "22px 44px",
          borderRadius: 999,
          background: COR.brand,
          color: "#fff",
          fontFamily: GROTESCA,
          fontSize: 46,
          fontWeight: 800,
          letterSpacing: "-0.01em",
          boxShadow: "0 30px 60px -30px rgba(249,104,11,0.9)",
        }}
      >
        menufacildelivery.com.br
      </span>
    </div>
  );
};

// ─── as cenas ─────────────────────────────────────────────────────────

/** 1 e 2: a conversa enchendo, e depois as três mensagens acendendo */
const CenaDaConversa: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const apaga = interpolate(t, [T.destaque, T.destaque + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // a câmera aproxima devagar: nada fica parado
  const zoom = interpolate(t, [T.janela, T.destaque, T.cardapio], [1, 1.03, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <AbsoluteFill style={{ padding: PADDING, transformOrigin: "50% 66%", scale: String(zoom) }}>
      <div style={{ height: 300, display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: 30 }}>
        <Frase linhas={["Quando o pedido", "fica perdido", "no meio da conversa…"]} de={0.15} ate={T.cardapio - 0.4} />
      </div>
      <JanelaDoDono apaga={apaga} />
    </AbsoluteFill>
  );
};

/**
 * 3: o pedido sendo feito, do cardápio ao Pix.
 *
 * Ele pediu para esta parte "simular como se fosse alguém fazendo
 * pedido", e é o que ela faz: o cardápio rola, o prato abre, a
 * observação tem campo próprio, o carrinho confere, o endereço entra com
 * ponto de referência e o Pix é pago ali mesmo.
 *
 * **As telas são as capturas do sistema no ar**, na ordem em que o
 * cliente as vê. Daí o pedido do vídeo inteiro ter virado o que está
 * nelas: contra filé de R$ 34,00, rua das Flores 128, perto da praça.
 * Antes a conversa pedia lasanha e a tela mostrava outra coisa -- o
 * vídeo contava dois pedidos diferentes.
 *
 * **Os dois realces repetem os da conversa.** A observação e o endereço
 * acenderam espalhados no WhatsApp; aqui cada um tem o campo dele. É o
 * mesmo rótulo, de propósito: é o que liga as duas metades do vídeo.
 *
 * A última tela é desenhada, e não capturada: a do Pix de verdade traz
 * um código que paga uma conta de verdade, e isso não vai para vídeo
 * nenhum. O valor e o nome são os da cena.
 *
 * As posições vão em fração da tela, e não em pixel: a captura tem 1170
 * de largura e o aparelho em cena tem 520, então pixel escrito à mão
 * sairia do lugar na primeira vez que o aparelho mudasse de tamanho.
 */

/** a tela do aparelho, na proporção das capturas (1170 x 2532) */
const TELA = { largura: 520, altura: 1125 } as const;

/** o aparelho: moldura, tela recortada e a ilha do topo */
const Aparelho: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      position: "relative",
      width: TELA.largura + 26,
      height: TELA.altura + 26,
      padding: 13,
      borderRadius: 66,
      background: "linear-gradient(160deg, #e9e0d2, #c3b7a4)",
      boxShadow: "0 60px 110px -50px rgba(29,32,38,0.5)",
    }}
  >
    <div
      style={{
        position: "relative",
        width: TELA.largura,
        height: TELA.altura,
        borderRadius: 54,
        overflow: "hidden",
        background: COR.bg,
      }}
    >
      {children}
      {/* a ilha do topo: a captura vem sem ela, e sem ela o aparelho
          vira um retângulo qualquer */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 16,
          translate: "-50% 0",
          width: 124,
          height: 32,
          borderRadius: 999,
          background: "#000",
        }}
      />
    </div>
  </div>
);

/** uma captura dentro do aparelho, entrando e saindo na sua vez */
const Tela: React.FC<{
  arquivo?: string;
  children?: React.ReactNode;
  de: number;
  ate: number;
  rola?: [number, number];
}> = ({ arquivo, children, de, ate, rola }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < de - 0.3 || t > ate + 0.3) return null;

  const v = interpolate(t, [de - 0.25, de, ate, ate + 0.25], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = rola
    ? interpolate(t, [de, ate], rola, {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.quad),
      })
    : 0;

  return (
    <div style={{ position: "absolute", inset: 0, opacity: v }}>
      {arquivo ? (
        <Img
          src={staticFile(arquivo)}
          style={{ position: "absolute", left: 0, top: 0, width: TELA.largura, display: "block", translate: `0px ${-y}px` }}
        />
      ) : (
        children
      )}
    </div>
  );
};

/** o toque: a onda que sai de onde o dedo encostou */
const Toque: React.FC<{ x: number; y: number; em: number }> = ({ x, y, em }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < em) return null;
  const onda = interpolate(t, [em, em + 0.55], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <span
      style={{
        position: "absolute",
        left: x * TELA.largura - 60,
        top: y * TELA.altura - 60,
        width: 120,
        height: 120,
        borderRadius: 999,
        background: "rgba(249,104,11,0.32)",
        border: "3px solid rgba(249,104,11,0.9)",
        opacity: 1 - onda,
        scale: String(0.3 + onda * 1.1),
      }}
    />
  );
};

/** o anel sobre um campo da tela, com o mesmo rótulo da conversa */
const Campo: React.FC<{
  x: number;
  y: number;
  largura: number;
  altura: number;
  em: number;
  /** quando a tela dele sai de cena */
  ate: number;
  rotulo: string;
}> = ({ x, y, largura, altura, em, ate, rotulo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const v =
    interpolate(t, [em, em + 0.45], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: SUAVE,
    }) * interpolate(t, [ate, ate + 0.25], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (v <= 0.01) return null;
  const pulso = 0.5 + Math.sin((t - em) * 5) * 0.5;

  return (
    <div
      style={{
        position: "absolute",
        left: x * TELA.largura,
        top: y * TELA.altura,
        width: largura * TELA.largura,
        height: altura * TELA.altura,
        borderRadius: 18,
        border: `3px solid ${COR.brand}`,
        boxShadow: `0 0 ${(16 + pulso * 14) * v}px rgba(249,104,11,0.55)`,
        opacity: v,
        scale: String(1.05 - v * 0.05),
      }}
    >
      <span
        style={{
          position: "absolute",
          right: -8,
          top: -54,
          padding: "8px 18px",
          borderRadius: 999,
          background: COR.brand,
          color: "#fff",
          fontFamily: GROTESCA,
          fontSize: 24,
          fontWeight: 700,
          whiteSpace: "nowrap",
          boxShadow: "0 16px 30px -18px rgba(249,104,11,0.9)",
        }}
      >
        {rotulo}
      </span>
    </div>
  );
};

/**
 * A tela do Pix, desenhada.
 *
 * O QR vira "Pago" sozinho: é o que acontece de verdade, porque o
 * cardápio escuta o Mercado Pago e troca a tela quando o pagamento cai.
 * Sem esse instante o vídeo pararia no código, que é meio caminho.
 */
const TelaDoPix: React.FC<{ paga: number }> = ({ paga }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pago = interpolate(t, [paga, paga + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  // duas telas inteiras, uma trocando pela outra. A primeira versão
  // sobrepunha só o miolo, e o título do Pix ficava atrás da confirmação.
  const folha: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    background: COR.bg,
    fontFamily: FONTE,
    color: COR.ink,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    gap: 20,
    padding: 44,
  };

  return (
    <>
      <div style={{ ...folha, opacity: 1 - pago }}>
        <div style={{ fontSize: 36, fontWeight: 800 }}>Pague com Pix</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: COR.muted, marginTop: -12 }}>
          Papaléguas · Pedido #12
        </div>
        <QrPix tamanho={280} valor="R$ 37,00" />
        <div style={{ fontSize: 28, fontWeight: 700, color: COR.muted }}>
          Escaneie no aplicativo do banco
        </div>
      </div>

      <div style={{ ...folha, opacity: pago, scale: String(0.94 + pago * 0.06) }}>
        <span
          style={{
            width: 148,
            height: 148,
            borderRadius: 999,
            background: COR.successSoft,
            display: "grid",
            placeItems: "center",
          }}
        >
          <svg width="84" height="84" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 12.5 9.5 18 20 7"
              stroke={COR.successInk}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <div style={{ fontSize: 46, fontWeight: 800, color: COR.successInk, lineHeight: 1.1 }}>
          Pagamento
          <br />
          confirmado
        </div>
        <div style={{ fontSize: 34, fontWeight: 800 }}>R$ 37,00</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: COR.muted, marginTop: -10 }}>
          O restaurante já recebeu.
        </div>
      </div>
    </>
  );
};

/**
 * Os tempos desta cena são contados do começo dela, porque ela vive
 * dentro de uma Sequence.
 */
const CenaDoCardapio: React.FC = () => (
  <AbsoluteFill style={{ padding: PADDING, alignItems: "center", justifyContent: "center" }}>
    <div style={{ scale: "1.36" }}>
      <Aparelho>
        {/* procurando no cardápio */}
        <Tela arquivo="telas/cardapio-longo.png" de={0.2} ate={2.1} rola={[0, 560]} />
        {/* o prato aberto: a observação tem campo próprio, e o botão de adicionar */}
        <Tela arquivo="telas/04-produto.png" de={2.35} ate={5.0} />
        {/* o carrinho confere antes de finalizar */}
        <Tela arquivo="telas/05-carrinho.png" de={5.25} ate={6.5} />
        {/* o endereço, com o ponto de referência que o entregador usa */}
        <Tela arquivo="telas/07-checkout-endereco.png" de={6.75} ate={8.5} />
        {/* e o Pix, pago sem sair do cardápio */}
        <Tela de={8.75} ate={10.2}>
          <TelaDoPix paga={9.6} />
        </Tela>

        <Campo x={0.05} y={0.795} largura={0.9} altura={0.088} em={3.0} ate={5.0} rotulo="a observação" />
        <Toque x={0.69} y={0.947} em={4.5} />
        <Toque x={0.5} y={0.425} em={5.9} />
        <Campo x={0.095} y={0.472} largura={0.815} altura={0.057} em={7.1} ate={8.5} rotulo="o endereço" />
        <Toque x={0.5} y={0.75} em={8.1} />
      </Aparelho>
    </div>

    {/* o toque e o acorde do pagamento, baixos como em todas as peças */}
    {[4.5, 5.9, 8.1].map((em) => (
      <Sequence key={`toque-${em}`} from={seg(em)} durationInFrames={seg(0.5)}>
        <Audio src={staticFile("sons/toque.wav")} volume={0.14} />
      </Sequence>
    ))}
    <Sequence from={seg(9.6)} durationInFrames={seg(1.2)}>
      <Audio src={staticFile("sons/fecho.wav")} volume={0.3} />
    </Sequence>
  </AbsoluteFill>
);

/** 4 e 5: a comanda inteira, e o fecho */
const CenaDoPainel: React.FC = () => (
  <AbsoluteFill style={{ padding: PADDING }}>
    <div style={{ flex: 1, display: "grid", placeItems: "center stretch", paddingBottom: 150 }}>
      <Comanda />
    </div>
    <Fecho />
  </AbsoluteFill>
);

// ─── o vídeo ──────────────────────────────────────────────────────────

export const PedidoPerdido: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill>
      <FundoVivo />

      {t < T.cardapio ? <CenaDaConversa /> : t < T.painel ? null : <CenaDoPainel />}

      {/* a cena do cardápio tem relógio próprio: o celular conta o
          escorrer da tela a partir do quadro em que ele entra */}
      <Sequence from={seg(T.cardapio)} durationInFrames={seg(T.painel - T.cardapio)}>
        <CenaDoCardapio />
      </Sequence>

      {/* as viradas: a faixa laranja atravessa e cobre o corte */}
      <Sequence from={seg(T.cardapio)} durationInFrames={seg(0.7)}>
        <Varredura />
      </Sequence>
      <Sequence from={seg(T.painel)} durationInFrames={seg(0.7)}>
        <Varredura />
      </Sequence>

      {/* o som de cada bolha, no quadro em que ela entra. A tela é a do
          dono: o cliente chega como mensagem recebida e a loja soa como
          enviada. O contrário soa errado mesmo sem a pessoa saber dizer
          por quê. */}
      {FALAS.map((f) => (
        <Sequence key={`som-${f.t}`} from={seg(f.t)} durationInFrames={seg(0.5)}>
          <Audio src={staticFile(f.de === "loja" ? "sons/sai.wav" : "sons/chega.wav")} volume={0.26} />
        </Sequence>
      ))}

      {/* a locução, uma faixa por frase */}
      {TEM_VOZ &&
        NARRACAO.map((n, i) => (
          <Sequence key={`voz-${i}`} from={seg(n.t)}>
            <Audio src={staticFile(`voz-perdido/${i + 1}.wav`)} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
