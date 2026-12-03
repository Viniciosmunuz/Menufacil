import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { COR, FONTE } from "./marca";

const SUAVE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * O balcão do restaurante: o notebook com o painel aberto e a impressora
 * ao lado, cuspindo a comanda.
 *
 * As outras cenas são telas chapadas num aparelho. Esta é a única que
 * mostra o lugar onde o pedido chega -- e lugar se mostra com volume:
 * a tampa do notebook inclinada, a base fugindo em perspectiva, a
 * impressora de pé com o papel descendo. Tudo em CSS 3D, no mesmo
 * render dos outros quadros, sem imagem de banco e sem modelo externo.
 *
 * A comanda é desenhada, e de propósito: ela sai em papel térmico, não
 * numa tela. Os dados são os do mesmo pedido que o painel mostra.
 */

/** o notebook aberto, visto de frente e um pouco de cima */
export const Notebook: React.FC<{
  children: React.ReactNode;
  /** largura da tela, em pixels do vídeo */
  largura: number;
  atrasa?: number;
}> = ({ children, largura, atrasa = 0.3 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const d = atrasa * fps;
  const altura = Math.round((largura * 900) / 1400);

  const entra = interpolate(frame, [d, d + 0.9 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
  // a tampa termina de abrir enquanto o conjunto sobe: o movimento é o
  // de alguém levantando a tela do notebook no balcão
  const inclinacao = interpolate(entra, [0, 1], [26, 9]);

  return (
    <div
      style={{
        perspective: 2600,
        opacity: entra,
        translate: `0px ${(1 - entra) * 60}px`,
      }}
    >
      <div style={{ transformStyle: "preserve-3d", transform: `rotateX(${inclinacao}deg)` }}>
        {/* a tampa */}
        <div
          style={{
            width: largura + 34,
            padding: "17px 17px 20px",
            borderRadius: "22px 22px 8px 8px",
            background: "linear-gradient(165deg, #5c6068 0%, #2a2d33 42%, #1b1e23 100%)",
            boxShadow: "0 0 0 1px rgba(255,255,255,0.09) inset",
          }}
        >
          <div
            style={{
              width: largura,
              height: altura,
              borderRadius: 10,
              overflow: "hidden",
              background: COR.bg,
              position: "relative",
            }}
          >
            {/* A tela é desenhada em 1400x900 e encolhida para caber na
                tampa. Sem esta escala ela não diminui, só é cortada: o
                primeiro teste mostrou "Pedidos" do tamanho de um título
                e metade da lista fora da tela. */}
            <div
              style={{
                width: 1400,
                height: 900,
                transformOrigin: "top left",
                transform: `scale(${largura / 1400})`,
              }}
            >
              {children}
            </div>
            {/* o vidro: uma faixa de luz atravessando o canto de cima */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                background:
                  "linear-gradient(112deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.04) 18%, transparent 38%)",
              }}
            />
          </div>
          <div
            style={{
              marginTop: 9,
              textAlign: "center",
              fontFamily: FONTE,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 2,
              color: "rgba(255,255,255,0.34)",
            }}
          >
            ● ● ●
          </div>
        </div>

        {/* A dobradiça: a faixa escura onde a tampa encontra a base.
            Sem ela a tampa parecia apoiada em cima do teclado. */}
        <div
          style={{
            width: largura + 10,
            height: 9,
            margin: "0 auto",
            borderRadius: "0 0 5px 5px",
            background: "linear-gradient(180deg, #191c21, #32363d)",
          }}
        />

        {/*
         * A base, deitada.
         *
         * A primeira versão era um retângulo em rotateX(72°) com quatro
         * fileiras de risquinhos, e o desenho entregava o truque: teclas
         * todas do mesmo tamanho, sem trackpad, sem a espessura do
         * aparelho. Agora são três partes -- a espessura na frente, o
         * tampo com o teclado em perspectiva e o trackpad --, e é essa
         * terceira dimensão que faz o olho aceitar o objeto.
         */}
        <div
          style={{
            width: largura + 60,
            margin: "0 auto",
            transformOrigin: "top center",
            transform: "rotateX(74deg)",
          }}
        >
          {/* o tampo */}
          <div
            style={{
              height: 150,
              background: "linear-gradient(180deg, #44484f 0%, #2d3137 46%, #23262c 100%)",
              borderRadius: "10px 10px 22px 22px",
              boxShadow: "0 0 0 1px rgba(255,255,255,0.08) inset",
              padding: "16px 34px 0",
            }}
          >
            {/* o teclado: as fileiras encurtam para o fundo, e as teclas
                do fim de linha são mais largas, como num teclado de
                verdade */}
            {[0, 1, 2, 3, 4].map((linha) => (
              <div
                key={linha}
                style={{
                  display: "flex",
                  gap: 5,
                  marginBottom: 5,
                  paddingLeft: linha * 5,
                  paddingRight: linha * 5,
                }}
              >
                {Array.from({ length: 15 - linha }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      flex: i === 14 - linha ? 1.8 : 1,
                      height: 12,
                      borderRadius: 3,
                      background: "rgba(255,255,255,0.11)",
                      boxShadow: "0 1px 0 rgba(0,0,0,0.35)",
                    }}
                  />
                ))}
              </div>
            ))}

            {/* o trackpad */}
            <div
              style={{
                width: largura * 0.3,
                height: 38,
                margin: "10px auto 0",
                borderRadius: 7,
                background: "rgba(255,255,255,0.06)",
                boxShadow: "0 0 0 1px rgba(255,255,255,0.08) inset",
              }}
            />
          </div>

          {/* a espessura da base, vista de frente */}
          <div
            style={{
              height: 15,
              borderRadius: "0 0 10px 10px",
              background: "linear-gradient(180deg, #1d2025, #0f1115)",
            }}
          />
        </div>
      </div>

      {/* a sombra no balcão */}
      <div
        style={{
          margin: "-30px auto 0",
          width: largura * 1.02,
          height: 52,
          borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(29,32,38,0.34), transparent 74%)",
          filter: "blur(8px)",
        }}
      />
    </div>
  );
};

/** o que sai impresso: o mesmo pedido que acabou de entrar no painel */
export const COMANDA: [string, string][] = [
  ["PAPALEGUAS", ""],
  ["----------------------", ""],
  ["PEDIDO #1", "19:33"],
  ["Marina Souza", ""],
  ["RETIRADA", ""],
  ["----------------------", ""],
  ["1x Picanha", "38,00"],
  ["1x Refri 2L", "15,00"],
  ["----------------------", ""],
  ["TOTAL", "R$ 53,00"],
  ["PIX", "PAGO"],
];

/**
 * A impressora térmica, com a comanda descendo.
 *
 * O papel **sai aos trancos, linha por linha**, e não deslizando: é
 * assim que uma térmica anda, e subir liso faz o papel parecer puxado
 * por alguém. O tranco é o mesmo que o som da impressora acompanha.
 */
export const Impressora: React.FC<{
  /** segundo em que começa a imprimir */
  comeca: number;
  /** quanto tempo leva para sair a comanda inteira */
  dura: number;
  largura?: number;
  atrasa?: number;
}> = ({ comeca, dura, largura = 300, atrasa = 0.6 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const d = atrasa * fps;

  const entra = interpolate(frame, [d, d + 0.8 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  const LINHAS = COMANDA.length + 2;
  const ALTURA = 30;
  const saiu = Math.max(
    0,
    Math.floor(interpolate(t, [comeca, comeca + dura], [0, LINHAS], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })),
  );
  const papel = saiu * ALTURA;
  const imprimindo = t >= comeca && t <= comeca + dura;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: entra,
        translate: `0px ${(1 - entra) * 40}px`,
      }}
    >
      {/* o corpo: um bloco de plástico escuro, com o topo abaulado */}
      <div
        style={{
          position: "relative",
          width: largura,
          height: 168,
          borderRadius: "30px 30px 14px 14px",
          background: "linear-gradient(168deg, #4b4f57 0%, #2b2e34 46%, #191c21 100%)",
          boxShadow:
            "0 0 0 1px rgba(255,255,255,0.08) inset, 0 40px 60px -32px rgba(29,32,38,0.55)",
        }}
      >
        {/* a tampa do rolo */}
        <div
          style={{
            position: "absolute",
            left: 18,
            right: 18,
            top: 22,
            height: 72,
            borderRadius: 18,
            background: "linear-gradient(180deg, rgba(255,255,255,0.09), rgba(255,255,255,0.02))",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        />
        {/* a luz de pronto, que pisca enquanto imprime */}
        <span
          style={{
            position: "absolute",
            left: 26,
            bottom: 22,
            width: 13,
            height: 13,
            borderRadius: 13,
            background: imprimindo && saiu % 2 === 0 ? "#0f5a2a" : COR.success,
            boxShadow: `0 0 14px ${COR.success}`,
          }}
        />
        <span
          style={{
            position: "absolute",
            right: 26,
            bottom: 20,
            fontFamily: FONTE,
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 2,
            color: "rgba(255,255,255,0.4)",
          }}
        >
          COZINHA
        </span>
        {/* a boca: a fresta por onde o papel sai */}
        <div
          style={{
            position: "absolute",
            left: 26,
            right: 26,
            bottom: 0,
            height: 9,
            borderRadius: 4,
            background: "#0b0d10",
            boxShadow: "0 2px 6px rgba(0,0,0,0.5) inset",
          }}
        />
      </div>

      {/* o papel, saindo pela boca */}
      <div style={{ width: largura - 44, height: papel, overflow: "hidden", marginTop: -2 }}>
        <div
          style={{
            height: LINHAS * ALTURA,
            marginTop: papel - LINHAS * ALTURA,
            background: "#fbfaf6",
            borderLeft: `1px solid ${COR.line}`,
            borderRight: `1px solid ${COR.line}`,
            borderBottom: `1px solid ${COR.line}`,
            boxShadow: "0 18px 30px -22px rgba(29,32,38,0.55)",
            padding: `${ALTURA * 0.55}px 16px`,
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            color: "#1c1c1c",
          }}
        >
          {COMANDA.map(([a, b], i) => {
            const forte = a === "PEDIDO #1" || a === "TOTAL" || a === "PAPALEGUAS";
            return (
              <div
                key={i}
                style={{
                  height: ALTURA,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  fontSize: forte ? 17 : 15,
                  fontWeight: forte ? 800 : 600,
                }}
              >
                <span>{a}</span>
                <span>{b}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
