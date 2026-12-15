import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { CelularPro } from "./celular-pro";
import { Notebook } from "./cozinha-pecas";
import { COR } from "./marca";

/**
 * Post de feed: o plano que já vem com a impressora.
 *
 * Nasceu de um anúncio do Anota AI que ele mandou. Peguei a **armação**,
 * que é de anúncio e não é de ninguém -- marca no alto, título grande,
 * os aparelhos no meio, uma linha no pé. O traço deles (papel rasgado,
 * letreiro de grafite, campo azul) não veio: o campo é o laranja da casa
 * e a fonte é a Bricolage das outras peças.
 *
 * **Sem preço**, por decisão dele.
 *
 * ## A primeira tentativa, e por que ela ficou feia
 *
 * Eu tinha montado isto com um quadro da impressora tirado do vídeo do
 * balcão e com as capturas de tela coladas em cartões brancos. Ele olhou
 * e disse que estava feio, e estava: foto de vídeo granulada ao lado de
 * print chapado não é anúncio, é colagem. O que faltava era uma coisa
 * só -- **os três aparelhos no mesmo material**.
 *
 * Agora são. O celular é o `CelularPro`, o painel está dentro do
 * `Notebook` em 3D de cozinha-pecas.tsx, e a impressora é desenhada aqui
 * embaixo. Nada de foto.
 */

export const { fontFamily: GROTESCA } = loadBricolage("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"],
});

export type TemaDoPost = "laranja" | "claro";

/**
 * A mini impressora Bluetooth, desenhada.
 *
 * É outro bicho da térmica de balcão que já existe em cozinha-pecas.tsx:
 * aquela é larga e baixa e o papel **desce** pela boca de baixo. Esta é
 * quase um cubo, cabe na mão, e o papel **sobe** pela tampa de cima --
 * que é como a Shamah que ele usa funciona.
 *
 * A plaquinha do painel fica sem nome de propósito. Escrever "Menu
 * Fácil" nela seria dizer que o aparelho é nosso, e não é; escrever
 * "Shamah" seria usar a marca deles numa peça de venda nossa.
 */
const ImpressoraBluetooth: React.FC<{ largura: number }> = ({ largura }) => {
  const u = largura / 240; // tudo abaixo foi desenhado num corpo de 240
  const px = (n: number) => Math.round(n * u);

  return (
    <div style={{ width: largura, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {/* o papel, saindo por cima e caindo para a frente */}
      <div
        style={{
          width: px(150),
          background: "#fcfbf7",
          borderRadius: `${px(4)}px ${px(4)}px 0 0`,
          padding: `${px(14)}px ${px(12)}px ${px(16)}px`,
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          color: "#2a2a2a",
          boxShadow: `0 ${px(16)}px ${px(26)}px -${px(14)}px rgba(26,18,10,0.45), inset 0 -${px(26)}px ${px(22)}px -${px(24)}px rgba(0,0,0,0.22)`,
          transform: `perspective(${px(900)}px) rotateX(16deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <div style={{ fontSize: px(11), fontWeight: 800, textAlign: "center", letterSpacing: px(0.6) }}>GOSTOSO BURGUER</div>
        <div style={{ height: px(7) }} />
        <div style={{ borderTop: "1px dashed #b9b2a6" }} />
        <div style={{ height: px(7) }} />
        <div style={{ fontSize: px(10), fontWeight: 800, display: "flex", justifyContent: "space-between" }}>
          <span>PEDIDO #1</span>
          <span>ENTREGA</span>
        </div>
        <div style={{ height: px(8) }} />
        {[
          ["1x", "Smash Burguer"],
          ["1x", "Coca-Cola lata"],
          ["1x", "Batata frita"],
        ].map(([q, nome]) => (
          <div key={nome} style={{ fontSize: px(9.5), display: "flex", gap: px(7), lineHeight: 1.9 }}>
            <span style={{ fontWeight: 700 }}>{q}</span>
            <span>{nome}</span>
          </div>
        ))}
      </div>

      {/* o corpo: quase um cubo, de plástico escuro */}
      <div
        style={{
          position: "relative",
          width: largura,
          height: px(222),
          borderRadius: `${px(26)}px ${px(26)}px ${px(16)}px ${px(16)}px`,
          background: "linear-gradient(166deg, #5a5f68 0%, #33373d 38%, #1c1f24 100%)",
          boxShadow: `0 0 0 1px rgba(255,255,255,0.1) inset, 0 ${px(44)}px ${px(64)}px -${px(30)}px rgba(26,18,10,0.6)`,
        }}
      >
        {/* a tampa do rolo, que é por onde o papel sai */}
        <div
          style={{
            position: "absolute",
            left: px(16),
            right: px(16),
            top: px(-4),
            height: px(74),
            borderRadius: `${px(20)}px ${px(20)}px ${px(12)}px ${px(12)}px`,
            background: "linear-gradient(180deg, rgba(255,255,255,0.13), rgba(255,255,255,0.02))",
            border: "1px solid rgba(255,255,255,0.09)",
          }}
        />
        {/* a fresta por onde ele sai */}
        <div
          style={{
            position: "absolute",
            left: px(30),
            right: px(30),
            top: px(-2),
            height: px(7),
            borderRadius: px(4),
            background: "#0a0c0f",
            boxShadow: `0 ${px(2)}px ${px(5)}px rgba(0,0,0,0.6) inset`,
          }}
        />

        {/* a plaquinha do painel: liga, bateria, avanço de papel */}
        <div
          style={{
            position: "absolute",
            left: px(30),
            right: px(30),
            bottom: px(40),
            height: px(72),
            borderRadius: px(16),
            border: "1px solid rgba(255,255,255,0.13)",
            background: "linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.015))",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: `0 ${px(14)}px`,
          }}
        >
          <div
            style={{
              width: px(34),
              height: px(34),
              borderRadius: px(10),
              border: "1px solid rgba(255,255,255,0.22)",
              display: "grid",
              placeItems: "center",
              fontSize: px(17),
              color: "rgba(255,255,255,0.65)",
            }}
          >
            ⏻
          </div>
          <div style={{ display: "flex", gap: px(4) }}>
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ width: px(9), height: px(20), borderRadius: px(2), background: COR.success, boxShadow: `0 0 ${px(10)}px ${COR.success}` }} />
            ))}
          </div>
          <div
            style={{
              width: px(34),
              height: px(34),
              borderRadius: px(10),
              border: "1px solid rgba(255,255,255,0.22)",
              display: "grid",
              placeItems: "center",
              fontSize: px(15),
              color: "rgba(255,255,255,0.65)",
            }}
          >
            ⇞
          </div>
        </div>

        {/* o pezinho de borracha, que assenta o aparelho na mesa */}
        <div
          style={{
            position: "absolute",
            left: px(18),
            right: px(18),
            bottom: px(-5),
            height: px(12),
            borderRadius: px(6),
            background: "#14171b",
          }}
        />
      </div>
    </div>
  );
};

const Marca: React.FC<{ claro: boolean }> = ({ claro }) => (
  <div style={{ position: "absolute", left: 84, top: 78, display: "flex", alignItems: "center", gap: 18 }}>
    <Img src={staticFile("logo-menufacil.svg")} style={{ width: 62, filter: claro ? "none" : "brightness(0) invert(1)" }} />
    <span style={{ fontFamily: GROTESCA, fontWeight: 800, fontSize: 42, letterSpacing: -1.2, color: claro ? COR.ink : "#ffffff" }}>
      Menu {claro ? <span style={{ color: COR.brand }}>Fácil</span> : "Fácil"}
    </span>
  </div>
);

export const PostImpressora: React.FC<{ tema?: TemaDoPost }> = ({ tema = "laranja" }) => {
  const claro = tema === "claro";
  const tinta = claro ? COR.ink : "#ffffff";
  const realce = claro ? COR.brand : "#ffd9bf";

  return (
    <AbsoluteFill style={{ background: claro ? COR.bg : COR.brand, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: -200,
          background: claro
            ? "radial-gradient(58% 44% at 50% 64%, rgba(249,104,11,0.15) 0%, rgba(249,104,11,0) 70%)"
            : "radial-gradient(60% 46% at 50% 62%, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 70%)",
        }}
      />

      <Marca claro={claro} />

      <div
        style={{
          position: "absolute",
          left: 84,
          top: 192,
          background: claro ? COR.brand : "#ffffff",
          color: claro ? "#ffffff" : COR.brand,
          fontFamily: GROTESCA,
          fontWeight: 800,
          fontSize: 26,
          letterSpacing: 3,
          padding: "10px 22px",
          borderRadius: 999,
        }}
      >
        NOVO
      </div>

      <div
        style={{
          position: "absolute",
          left: 84,
          top: 258,
          width: 920,
          fontFamily: GROTESCA,
          fontWeight: 800,
          fontSize: 102,
          lineHeight: 0.96,
          letterSpacing: -3.6,
          color: tinta,
        }}
      >
        O plano agora vem
        <br />
        com a <span style={{ color: realce }}>impressora</span>
      </div>

      {/* O painel, no notebook, atrás e à direita: é o aparelho do dono. */}
      <div style={{ position: "absolute", left: 528, top: 664 }}>
        <Notebook largura={468} atrasa={0}>
          <Img src={staticFile("tela-pedidos-corte.png")} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </Notebook>
      </div>

      {/* O celular no meio: é o que o cliente abre. */}
      <div style={{ position: "absolute", left: 356, top: 468 }}>
        <CelularPro arquivo="telas/tela-cardapio-papaleguas.jpg" largura={286} imagem={{ w: 1200, h: 2465 }} montado atrasa={0} />
      </div>

      {/* A impressora na frente: é ela que o título nomeia, e na primeira
          montagem ela tinha ficado escondida atrás do celular. */}
      <div style={{ position: "absolute", left: 92, top: 638, transform: "rotate(-4deg)" }}>
        <ImpressoraBluetooth largura={266} />
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 72,
          textAlign: "center",
          fontFamily: GROTESCA,
          fontWeight: 600,
          fontSize: 34,
          letterSpacing: -0.4,
          color: claro ? COR.muted : "rgba(255,255,255,0.92)",
        }}
      >
        menufacildelivery.com.br
      </div>
    </AbsoluteFill>
  );
};
