import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { CelularPro } from "./celular-pro";
import { Notebook } from "./cozinha-pecas";
import { COR } from "./marca";
import { GROTESCA, type TemaDoPost } from "./PostImpressora";

/**
 * Post de feed: o MenuFácil agora atende o salão.
 *
 * Mesma armação do post da impressora -- marca no alto, selo, título
 * grande, os aparelhos no meio, o endereço no pé -- porque as duas peças
 * saem juntas e é bom que se reconheçam como da mesma casa.
 *
 * O que muda é o par de aparelhos. Aqui são dois, e cada um é de uma
 * pessoa: o **notebook do caixa**, com o mapa das mesas, e o **celular do
 * garçom**, com a mesma casa na mão dele. É o que o módulo é.
 *
 * As duas telas são capturas de verdade do sistema, tiradas do Gostoso
 * Burguer montado para teste -- mesas numeradas, a Mesa 1 aberta em
 * R$ 55,00 e o relógio correndo. Nenhum dado de cliente aparece: o salão
 * não pede nome nem telefone, e é por isso que estas telas podem ir para
 * um anúncio sem retoque.
 */
export const PostSalao: React.FC<{ tema?: TemaDoPost }> = ({ tema = "claro" }) => {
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
            ? "radial-gradient(58% 44% at 52% 66%, rgba(249,104,11,0.15) 0%, rgba(249,104,11,0) 70%)"
            : "radial-gradient(60% 46% at 52% 64%, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 70%)",
        }}
      />

      <div style={{ position: "absolute", left: 84, top: 78, display: "flex", alignItems: "center", gap: 18 }}>
        <Img src={staticFile("logo-menufacil.svg")} style={{ width: 62, filter: claro ? "none" : "brightness(0) invert(1)" }} />
        <span style={{ fontFamily: GROTESCA, fontWeight: 800, fontSize: 42, letterSpacing: -1.2, color: claro ? COR.ink : "#ffffff" }}>
          Menu {claro ? <span style={{ color: COR.brand }}>Fácil</span> : "Fácil"}
        </span>
      </div>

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
        Agora o MenuFácil
        <br />
        atende o <span style={{ color: realce }}>salão</span>
      </div>

      <div
        style={{
          position: "absolute",
          left: 88,
          top: 470,
          fontFamily: GROTESCA,
          fontWeight: 600,
          fontSize: 38,
          letterSpacing: -0.6,
          color: claro ? COR.muted : "rgba(255,255,255,0.92)",
        }}
      >
        Mesa, balcão e o garçom no celular
      </div>

      {/* O notebook do caixa, atrás e à direita: o mapa das mesas. */}
      <div style={{ position: "absolute", left: 500, top: 742 }}>
        <Notebook largura={508} atrasa={0}>
          <Img src={staticFile("tela-salao-painel.png")} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </Notebook>
      </div>

      {/* O celular do garçom, na frente e à esquerda: é a novidade. */}
      <div style={{ position: "absolute", left: 128, top: 596, transform: "rotate(-3deg)" }}>
        <CelularPro arquivo="tela-salao-garcom.jpg" largura={286} imagem={{ w: 488, h: 1055 }} montado atrasa={0} />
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
