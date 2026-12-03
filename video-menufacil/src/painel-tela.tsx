import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { COR, FONTE } from "./marca";

/**
 * A tela de Pedidos, desenhada.
 *
 * As telas de celular deste vídeo são capturas do sistema no ar, e é
 * assim que tem de ser. Esta é a exceção, por dois motivos: a captura do
 * painel é de uma máquina com login, que eu não tenho aqui, e numa tela
 * de notebook em perspectiva ela chegaria do tamanho de um selo -- os
 * nomes e os valores, que são o assunto da cena, ficariam ilegíveis.
 *
 * Então ela é redesenhada **em tamanho de vídeo**: o mesmo layout, as
 * mesmas cores do sistema, a mesma Nunito, mas com a letra grande o
 * bastante para alguém ler no celular, com o vídeo rodando. É o mesmo
 * critério da comanda, que também é desenhada desde o primeiro filme.
 *
 * Os dados são os de sempre nas peças: nomes inventados, nada de cliente
 * de verdade.
 */

type Pedido = {
  n: string;
  hora: string;
  tipo: string;
  nome: string;
  fone: string;
  valor: string;
  estado: string;
  cor: "pago" | "espera" | "preparo" | "rota";
  acao?: string;
};

const PEDIDOS: Pedido[] = [
  { n: "#1", hora: "19:33", tipo: "Retirada", nome: "Marina Souza", fone: "(92) 99187-4420", valor: "R$ 53,00", estado: "Pago", cor: "pago", acao: "Aceitar pedido" },
  { n: "#4", hora: "19:39", tipo: "Retirada", nome: "Rafael Teixeira", fone: "(92) 99254-1180", valor: "R$ 34,00", estado: "Aguardando pagamento", cor: "espera" },
  { n: "#3", hora: "19:13", tipo: "Entrega", nome: "Júlia Mendes", fone: "(92) 98861-7735", valor: "R$ 62,00", estado: "Em preparo", cor: "preparo", acao: "Saiu para entrega" },
  { n: "#2", hora: "18:42", tipo: "Entrega", nome: "Pedro Lima", fone: "(92) 99410-2268", valor: "R$ 54,00", estado: "Em rota", cor: "rota", acao: "Entregue" },
];

const TOM = {
  pago: { fundo: COR.brandTint, tinta: COR.brandPress },
  espera: { fundo: COR.warningSoft, tinta: COR.warning },
  preparo: { fundo: COR.infoSoft, tinta: COR.infoInk },
  rota: { fundo: COR.successSoft, tinta: COR.successInk },
} as const;

const BARRA = {
  pago: COR.brand,
  espera: COR.brand,
  preparo: COR.info,
  rota: COR.success,
} as const;

/** um botão laranja do painel */
const Botao: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span
    style={{
      padding: "11px 20px",
      borderRadius: 14,
      background: COR.brand,
      color: COR.brandInk,
      fontSize: 19,
      fontWeight: 800,
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </span>
);

export const TelaDoPainel: React.FC<{
  /** segundo em que o pedido novo acende e o aviso sobe */
  chega?: number;
  /**
   * Quando o dono aceita o pedido e quando ele sai para entrega.
   *
   * A narração passou a dizer que o pedido anda pela mão do dono --
   * "em preparo, saiu para entrega, entregue" --, e um painel parado
   * não mostra isso. Com estes dois instantes a linha do pedido #1
   * troca de estado na tela, que é exatamente o que ele descreve.
   */
  aceita?: number;
  rota?: number;
}> = ({ chega = 1.4, aceita, rota }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  /** em que ponto da vida o pedido #1 está, neste quadro */
  const fase = rota !== undefined && t >= rota ? 2 : aceita !== undefined && t >= aceita ? 1 : 0;

  // o pulso da linha que acabou de chegar: vivo, mas sem piscar feito
  // alarme -- no painel de verdade ele é um realce, não uma sirene
  const aceso = t >= chega ? 0.5 + Math.sin((t - chega) * 6) * 0.5 : 0;
  // o cartão de aviso some quando o dono aceita: ele existe para
  // chamar a atenção do pedido que ninguém viu ainda
  const aviso =
    interpolate(t, [chega + 0.25, chega + 0.75], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    (aceita === undefined
      ? 1
      : interpolate(t, [aceita - 0.1, aceita + 0.35], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }));

  return (
    <div
      style={{
        width: 1400,
        height: 900,
        display: "flex",
        background: COR.bg,
        fontFamily: FONTE,
        color: COR.ink,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* a barra lateral, só os ícones -- como no painel */}
      <div
        style={{
          width: 96,
          background: COR.surface,
          borderRight: `1px solid ${COR.line}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 26,
          paddingTop: 28,
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            background: COR.bg,
            border: `1px solid ${COR.line}`,
          }}
        />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: i === 1 ? COR.brandTint : "transparent",
              border: i === 1 ? "none" : `2px solid ${COR.lineForte}`,
              opacity: i === 1 ? 1 : 0.45,
            }}
          />
        ))}
      </div>

      <div style={{ flex: 1, padding: "34px 44px", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 54, fontWeight: 800, letterSpacing: "-0.02em" }}>Pedidos</h2>
          <span
            style={{
              padding: "10px 22px",
              borderRadius: 999,
              background: COR.successSoft,
              color: COR.successInk,
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            ● Aberto
          </span>
        </div>

        {/* as abas */}
        <div style={{ display: "flex", gap: 14, marginTop: 28 }}>
          {[
            ["Em andamento", "4", true],
            ["Concluídos", "0", false],
            ["Cancelados", "0", false],
            ["Todos", "4", false],
          ].map(([nome, n, ativa]) => (
            <span
              key={String(nome)}
              style={{
                padding: "12px 22px",
                borderRadius: 999,
                fontSize: 22,
                fontWeight: 800,
                background: ativa ? COR.brandTint : COR.surface,
                color: ativa ? COR.brandPress : COR.muted,
                border: `1px solid ${ativa ? COR.brandLine : COR.line}`,
              }}
            >
              {nome} <span style={{ opacity: 0.75 }}>{n}</span>
            </span>
          ))}
        </div>

        {/* as linhas de pedido */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 30 }}>
          {PEDIDOS.map((bruto, i) => {
            /* o pedido novo muda de estado na tela conforme o dono o
               empurra; os outros três ficam como estão */
            const p =
              i === 0 && fase > 0
                ? fase === 1
                  ? { ...bruto, estado: "Em preparo", cor: "preparo" as const, acao: "Saiu para entrega" }
                  : { ...bruto, estado: "Em rota", cor: "rota" as const, acao: "Entregue" }
                : bruto;
            return (
            <div
              key={p.n}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 26,
                padding: "20px 24px",
                borderRadius: 20,
                background: COR.bg,
                border: `1px solid ${COR.line}`,
                boxShadow:
                  i === 0
                    ? `0 0 0 ${2 + aceso * 3}px rgba(249,104,11,${0.5 * aviso}), 0 0 ${20 + aceso * 24}px rgba(249,104,11,${0.32 * aviso})`
                    : "0 10px 20px -16px rgba(29,32,38,0.28)",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  left: 0,
                  top: 16,
                  bottom: 16,
                  width: 6,
                  borderRadius: "0 6px 6px 0",
                  background: BARRA[p.cor],
                }}
              />
              <div style={{ width: 128, paddingLeft: 14 }}>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{p.n}</div>
                <div style={{ fontSize: 18, fontWeight: 600, color: COR.faint }}>
                  {p.hora} · {p.tipo}
                </div>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{p.nome}</div>
                <div style={{ fontSize: 19, fontWeight: 600, color: COR.faint }}>{p.fone}</div>
              </div>
              <span
                style={{
                  padding: "8px 16px",
                  borderRadius: 10,
                  background: COR.successSoft,
                  color: COR.successInk,
                  fontSize: 19,
                  fontWeight: 800,
                }}
              >
                Pix
              </span>
              <div style={{ width: 150, textAlign: "right", fontSize: 28, fontWeight: 800 }}>{p.valor}</div>
              <span
                style={{
                  width: 250,
                  textAlign: "center",
                  padding: "9px 14px",
                  borderRadius: 999,
                  background: TOM[p.cor].fundo,
                  color: TOM[p.cor].tinta,
                  fontSize: 19,
                  fontWeight: 800,
                }}
              >
                {p.estado}
              </span>
              <div style={{ width: 210, display: "flex", justifyContent: "flex-end" }}>
                {p.acao ? <Botao>{p.acao}</Botao> : null}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* o aviso que sobe no canto quando entra pedido */}
      <div
        style={{
          position: "absolute",
          right: 36,
          bottom: 34,
          width: 470,
          padding: "22px 26px",
          borderRadius: 22,
          background: COR.bg,
          border: `1px solid ${COR.line}`,
          boxShadow: "0 30px 60px -28px rgba(29,32,38,0.5)",
          opacity: aviso,
          translate: `0px ${(1 - aviso) * 26}px`,
        }}
      >
        <div style={{ fontSize: 25, fontWeight: 800 }}>Pedido #1 chegou agora</div>
        <div style={{ marginTop: 8, fontSize: 20, fontWeight: 600, color: COR.muted, lineHeight: 1.35 }}>
          Confira o pedido e aceite. O cliente vê a mudança no link.
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 18 }}>
          <Botao>Aceitar pedido</Botao>
          <span style={{ fontSize: 20, fontWeight: 700, color: COR.muted }}>Depois</span>
        </div>
      </div>
    </div>
  );
};
