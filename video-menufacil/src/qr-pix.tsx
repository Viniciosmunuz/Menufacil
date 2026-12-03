import React from "react";

import { COR, FONTE } from "./marca";

/**
 * O QR do Pix dentro da conversa.
 *
 * A Lia dizia "mandei o Pix aqui embaixo" e embaixo não vinha nada --
 * ele viu na hora. No atendimento de verdade ela manda a imagem do QR e
 * o código copia-e-cola logo atrás, então a conversa do vídeo precisa
 * mostrar isso, senão promete uma coisa e entrega outra.
 *
 * **O código é desenhado, não é um Pix que funciona.** Um QR legível
 * num vídeo que vai para o Instagram seria um convite a pagar um
 * boleto que não existe. Este tem a cara de um QR -- os três alvos nos
 * cantos, a mancha de módulos no meio -- e não decodifica em nada.
 */

const LADO = 21;

/** a mancha de módulos: pseudoaleatória, mas sempre a mesma */
function modulos(): boolean[][] {
  let semente = 1234567;
  const sorteia = () => {
    semente = (semente * 1103515245 + 12345) % 2147483648;
    return semente / 2147483648;
  };
  const alvo = (lin: number, col: number) =>
    (lin < 7 && col < 7) || (lin < 7 && col >= LADO - 7) || (lin >= LADO - 7 && col < 7);

  const grade: boolean[][] = [];
  for (let l = 0; l < LADO; l++) {
    const linha: boolean[] = [];
    for (let c = 0; c < LADO; c++) linha.push(alvo(l, c) ? false : sorteia() > 0.52);
    grade.push(linha);
  }
  return grade;
}

const GRADE = modulos();

/** um dos três alvos de canto */
const Alvo: React.FC<{ x: number; y: number; passo: number }> = ({ x, y, passo }) => (
  <>
    <rect x={x} y={y} width={passo * 7} height={passo * 7} fill="#111" rx={passo * 0.9} />
    <rect
      x={x + passo}
      y={y + passo}
      width={passo * 5}
      height={passo * 5}
      fill="#fff"
      rx={passo * 0.6}
    />
    <rect
      x={x + passo * 2}
      y={y + passo * 2}
      width={passo * 3}
      height={passo * 3}
      fill="#111"
      rx={passo * 0.4}
    />
  </>
);

export const QrPix: React.FC<{ tamanho?: number; valor: string }> = ({ tamanho = 300, valor }) => {
  const passo = tamanho / LADO;

  return (
    <div
      style={{
        width: tamanho,
        background: "#fff",
        borderRadius: 18,
        padding: 18,
        boxShadow: "0 10px 20px -14px rgba(11,20,26,0.35)",
        fontFamily: FONTE,
      }}
    >
      <svg width={tamanho - 36} height={tamanho - 36} viewBox={`0 0 ${tamanho} ${tamanho}`}>
        <rect width={tamanho} height={tamanho} fill="#fff" />
        {GRADE.map((linha, l) =>
          linha.map((aceso, c) =>
            aceso ? (
              <rect
                key={`${l}-${c}`}
                x={c * passo}
                y={l * passo}
                width={passo * 0.92}
                height={passo * 0.92}
                rx={passo * 0.22}
                fill="#111"
              />
            ) : null,
          ),
        )}
        <Alvo x={0} y={0} passo={passo} />
        <Alvo x={tamanho - passo * 7} y={0} passo={passo} />
        <Alvo x={0} y={tamanho - passo * 7} passo={passo} />
        {/* o logo do Pix no miolo, como no QR de verdade */}
        <rect
          x={tamanho / 2 - passo * 2.6}
          y={tamanho / 2 - passo * 2.6}
          width={passo * 5.2}
          height={passo * 5.2}
          rx={passo}
          fill="#fff"
        />
        <text
          x={tamanho / 2}
          y={tamanho / 2 + passo * 1.1}
          textAnchor="middle"
          fontFamily={FONTE}
          fontWeight="800"
          fontSize={passo * 2.6}
          fill={COR.success}
        >
          pix
        </text>
      </svg>
      <div
        style={{
          marginTop: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 22,
          fontWeight: 800,
          color: "#111b21",
          whiteSpace: "nowrap",
          gap: 16,
        }}
      >
        <span>Pix · Papaléguas</span>
        <span>{valor}</span>
      </div>
    </div>
  );
};
