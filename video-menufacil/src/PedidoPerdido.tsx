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

/**
 * Reel de 15 segundos: o pedido perdido no meio da conversa.
 *
 * O roteiro dele, em três tempos: a conversa enchendo, o pedido
 * destacado espalhado entre os textos, e o mesmo pedido inteiro no
 * painel.
 *
 * **A tela é a do dono, e por isso os lados são estes.** Nos vídeos da
 * Lia quem segura o telefone é o cliente, e o verde fica com ele. Aqui
 * quem assiste é o dono do restaurante vendo a própria caixa de
 * entrada: o cliente chega branco à esquerda, a loja responde verde à
 * direita. Trocar isso faria a cena contar outra história.
 *
 * **O argumento é novo, e é só este.** Não é o sistema parte por parte
 * nem a conta da comissão -- é uma coisa só: o pedido chega partido em
 * quatro mensagens e alguém tem de juntar. Ver as outras peças em
 * `CarrosselWhatsapp.tsx` e `CarrosselComissao.tsx`.
 *
 * **O realce vive na própria bolha.** A primeira ideia era um anel
 * solto por cima, posicionado em fração de tela como o `Foco` do vídeo
 * de demonstração. Mas aqui a pilha é ancorada no fundo da janela e a
 * altura de cada bolha depende de onde o texto quebra: qualquer
 * coordenada escrita à mão sai do lugar. Então quem acende é a bolha, e
 * não há posição nenhuma para errar.
 *
 * **Nada é medido.** O pedido, o nome e a rua são cena, como em todas
 * as peças. A taxa de R$ 3,00 é a que o Papaléguas cobra de verdade nos
 * bairros dele; o resto é inventado.
 */

export const DURACAO_PERDIDO = 15;

const SUAVE = Easing.bezier(0.16, 1, 0.3, 1);

/** os instantes do roteiro, em segundos */
const T = {
  /** a janela do WhatsApp entra */
  janela: 0.5,
  /** a conversa congela, o resto apaga e os realces acendem */
  destaque: 6.1,
  /** a varredura laranja que troca de assunto */
  virada: 9.7,
  /** o pedido no painel */
  painel: 10.3,
  /** o fecho com o endereço do site */
  cta: 13.1,
} as const;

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
};

const FALAS: Fala[] = [
  { de: "cliente", t: 1.05, hora: "19:38", texto: "boa noite, tão entregando?" },
  { de: "loja", t: 1.55, hora: "19:38", texto: "Boa noite! Tamo sim 😊" },
  { de: "cliente", t: 2.05, hora: "19:39", texto: "manda o cardápio?" },
  { de: "loja", t: 2.55, hora: "19:39", texto: "Já te mando!" },
  { de: "cliente", t: 3.1, hora: "19:40", texto: "quero 2 lasanha de frango", realce: "o item" },
  { de: "cliente", t: 3.8, hora: "19:40", texto: "sem cebola na minha", realce: "a observação" },
  { de: "cliente", t: 4.5, hora: "19:41", texto: "rua das Flores, 212 — do lado da igreja", realce: "o endereço" },
  { de: "cliente", t: 5.2, hora: "19:41", texto: "quanto deu?" },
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
const Bolha: React.FC<{ fala: Fala; apaga: number; acende: number }> = ({ fala, apaga, acende }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const daLoja = fala.de === "loja";

  const entra = interpolate(frame / fps, [fala.t, fala.t + 0.34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // o anel respira sem virar alarme, como no painel
  const pulso = 0.5 + Math.sin((frame / fps - T.destaque) * 5) * 0.5;
  const anel = fala.realce ? acende : 0;

  return (
    <div
      style={{
        display: "flex",
        justifyContent: daLoja ? "flex-end" : "flex-start",
        opacity: entra * (fala.realce ? 1 : 1 - apaga * 0.74),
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
            ? `0 2px 3px rgba(11,20,26,0.13), 0 0 0 ${anel * (3 + pulso * 2)}px ${COR.brand}, 0 0 ${anel * (30 + pulso * 22)}px rgba(249,104,11,${0.45 * anel})`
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
      {fala.realce && anel > 0.01 && <Rotulo texto={fala.realce} atrasa={0} />}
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
const JanelaDoDono: React.FC<{ apaga: number; acende: number }> = ({ apaga, acende }) => {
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
          <div style={{ fontSize: 28, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>digitando…</div>
        </div>
      </div>

      {/* o papel de parede, com a textura discreta de sempre */}
      <div style={{ position: "relative", padding: "30px 30px 34px" }}>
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
            height: 1200,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            gap: 18,
          }}
        >
          {chegaram.map((f) => (
            <Bolha key={f.t} fala={f} apaga={apaga} acende={acende} />
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── o pedido no painel ───────────────────────────────────────────────

/**
 * A comanda do painel, desenhada em tamanho de vídeo.
 *
 * Mesmo critério da `TelaDoPainel`: captura do painel exigiria uma
 * máquina com login, e reduzida ao tamanho do quadro os nomes e os
 * valores -- que são o assunto da cena -- ficariam ilegíveis. Então é o
 * layout do sistema, nas cores do sistema e na Nunito do sistema, com a
 * letra grande o bastante para alguém ler no celular.
 */
const Linha: React.FC<{
  children: React.ReactNode;
  atrasa: number;
  /** quando esta linha acende em laranja, ligando-a à bolha de onde veio */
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
  // o realce chega e vai embora: ele serve para o olho reencontrar o que
  // estava espalhado, e depois sai da frente do conteúdo
  const brilho =
    acende === undefined
      ? 0
      : interpolate(t, [acende, acende + 0.22, acende + 0.9, acende + 1.3], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  return (
    <div
      style={{
        ...style,
        padding: "18px 26px",
        borderRadius: 20,
        background: brilho > 0 ? COR.brandTint : COR.surface,
        border: `2px solid ${brilho > 0 ? COR.brandLine : COR.line}`,
        opacity: entra,
        translate: `0px ${(1 - entra) * 26}px`,
      }}
    >
      {children}
    </div>
  );
};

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
        translate: `0px ${(1 - entra) * 40 - recua * 58}px`,
        scale: String(0.96 + entra * 0.04 - recua * 0.05),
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
      </div>
      <div style={{ fontSize: 32, fontWeight: 700, color: COR.muted, marginTop: 8 }}>
        Marina Souza · (92) 99187-4420
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 28 }}>
        <Linha atrasa={P + 0.35} acende={11.55}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontSize: 40, fontWeight: 800, color: COR.brandPress }}>2×</span>
            <span style={{ fontSize: 40, fontWeight: 800 }}>Lasanha de frango</span>
            <span style={{ marginLeft: "auto", fontSize: 38, fontWeight: 800 }}>R$ 62,00</span>
          </div>
        </Linha>

        <Linha atrasa={P + 0.6} acende={11.95}>
          <div style={{ fontSize: 28, fontWeight: 800, color: COR.muted, letterSpacing: "0.04em" }}>OBSERVAÇÃO</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 4 }}>sem cebola na dela</div>
        </Linha>

        <Linha atrasa={P + 0.85} acende={12.35}>
          <div style={{ fontSize: 28, fontWeight: 800, color: COR.muted, letterSpacing: "0.04em" }}>ENDEREÇO</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 4 }}>Rua das Flores, 212 — Centro</div>
          <div style={{ fontSize: 30, fontWeight: 700, color: COR.muted, marginTop: 2 }}>do lado da igreja</div>
        </Linha>
      </div>

      {/* o pé: a taxa do bairro e o total, que o sistema soma sozinho */}
      <div style={{ marginTop: 26, paddingTop: 22, borderTop: `2px dashed ${COR.lineForte}` }}>
        <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: COR.muted }}>
          <span>Taxa de entrega · Centro</span>
          <span style={{ marginLeft: "auto" }}>R$ 3,00</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", marginTop: 12 }}>
          <span style={{ fontSize: 44, fontWeight: 800 }}>Total</span>
          <span style={{ marginLeft: "auto", fontSize: 60, fontWeight: 800, letterSpacing: "-0.03em" }}>R$ 65,00</span>
        </div>
      </div>
    </div>
  );
};

// ─── o texto de tela ──────────────────────────────────────────────────

/**
 * As três frases, uma por tempo do roteiro.
 *
 * Bricolage pesada, uma fonte só, destaque pela cor: é a letra das
 * peças de divulgação. A Nunito fica onde ela mora, dentro das telas do
 * sistema.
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

/** o fecho: a marca e o endereço do site */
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
        bottom: 96,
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

// ─── o vídeo ──────────────────────────────────────────────────────────

export const PedidoPerdido: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // o resto da conversa apaga e as três bolhas do pedido acendem
  const apaga = interpolate(t, [T.destaque, T.destaque + 0.45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  const acende = interpolate(t, [T.destaque + 0.15, T.destaque + 0.6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // a câmera aproxima devagar enquanto a conversa enche, e fecha mais um
  // pouco no destaque: nada fica parado
  const zoom = interpolate(t, [T.janela, T.destaque, T.virada], [1, 1.03, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  const naConversa = t < T.virada;

  return (
    <AbsoluteFill>
      <FundoVivo />

      {naConversa ? (
        <AbsoluteFill style={{ padding: "90px 70px 70px", transformOrigin: "50% 70%", scale: String(zoom) }}>
          <div style={{ height: 300 }}>
            <Frase
              linhas={["Quando o pedido", "fica perdido", "no meio da conversa…"]}
              de={0.15}
              ate={T.destaque - 0.1}
            />
            <Frase linhas={["Está tudo aí.", "Em três mensagens."]} de={T.destaque + 0.2} ate={T.virada} />
          </div>
          <JanelaDoDono apaga={apaga} acende={acende} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ padding: "90px 70px 70px" }}>
          <div style={{ height: 230 }}>
            <Frase linhas={["No Menu Fácil, o pedido", "chega pronto."]} de={T.painel + 0.1} tamanho={80} />
          </div>
          <div style={{ flex: 1, display: "grid", placeItems: "center stretch", paddingBottom: 260 }}>
            <Comanda />
          </div>
          <Fecho />
        </AbsoluteFill>
      )}

      {/* a virada: a faixa laranja atravessa e cobre o corte */}
      <Sequence from={seg(T.virada)} durationInFrames={seg(0.7)}>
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
    </AbsoluteFill>
  );
};
