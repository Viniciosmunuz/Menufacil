import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  ESCREVA_A_RESPOSTA,
  ESCREVER,
  FRASES_AO_CHAMAR,
  fraseEscolhida,
  mensagensAoCliente,
  sortearFrase,
  TEXTO_DO_PIX,
  textoQuandoParou,
  vaiEscrever,
} from "@/server/ia/chamado";

// Pedido dele em 22/12/2026: quando a Lia chama alguém do restaurante, o
// cliente não recebe mais "vou chamar alguém". Vai só uma frase curta,
// escolhida por ela dentro da própria chamada da ferramenta.

describe("o que o cliente recebe quando a Lia chama alguém", () => {
  it("a frase que ela escolheu, e só ela", () => {
    const frase = fraseEscolhida({ motivo: "quer falar com o dono", frase: "Um momento, vou confirmar aqui" });
    expect(mensagensAoCliente({ texto: textoQuandoParou(false, frase), imagens: [], anexos: [] })).toEqual([
      "Um momento, vou confirmar aqui",
    ]);
  });

  it("frase fora da lista não vai: o código sorteia uma da lista", () => {
    expect(fraseEscolhida({ frase: "Vou chamar o dono, só um instante!" })).toBeNull();
    expect(fraseEscolhida({ motivo: "x" })).toBeNull();
    expect(fraseEscolhida(null)).toBeNull();
    expect(FRASES_AO_CHAMAR).toContain(textoQuandoParou(false, null));
  });

  it("o sorteio sempre cai numa frase da lista", () => {
    expect(sortearFrase(() => 0)).toBe(FRASES_AO_CHAMAR[0]);
    expect(sortearFrase(() => 0.999999)).toBe(FRASES_AO_CHAMAR.at(-1));
    expect(sortearFrase(() => 1)).toBe(FRASES_AO_CHAMAR.at(-1));
  });

  it("nenhuma frase diz que chamou alguém ou que é IA", () => {
    for (const frase of FRASES_AO_CHAMAR) {
      expect(frase).not.toMatch(/chamar|chamei|atendente|avisei|restaurante|assistente|virtual/i);
      expect(frase.length).toBeLessThanOrEqual(45);
    }
  });

  it("o Pix ainda vai, com a explicação, se ela gerou um antes de chamar", () => {
    const saida = mensagensAoCliente({ texto: textoQuandoParou(true, null), imagens: ["https://qr"], anexos: ["000201..."] });
    expect(saida).toEqual([TEXTO_DO_PIX, { imagem: "https://qr" }, "000201..."]);
  });

  it("resposta normal continua na mesma ordem: texto, QR, código", () => {
    expect(mensagensAoCliente({ texto: "Oi!", imagens: ["q"], anexos: ["c"] })).toEqual(["Oi!", { imagem: "q" }, "c"]);
  });

  it("texto só de espaços não vira mensagem em branco", () => {
    expect(mensagensAoCliente({ texto: "  \n ", imagens: [], anexos: [] })).toEqual([]);
  });
});

describe("na reclamação ela escreve a resposta", () => {
  it("reconhece a escolha de escrever, e só ela", () => {
    expect(vaiEscrever({ motivo: "lanche chegou frio", frase: ESCREVER })).toBe(true);
    expect(vaiEscrever({ frase: FRASES_AO_CHAMAR[1] })).toBe(false);
    expect(vaiEscrever({ motivo: "x" })).toBe(false);
    expect(vaiEscrever(null)).toBe(false);
  });

  it("escrever não é uma frase que vá ao cliente", () => {
    expect(fraseEscolhida({ frase: ESCREVER })).toBeNull();
    expect(FRASES_AO_CHAMAR as readonly string[]).not.toContain(ESCREVER);
  });

  it("a instrução segura a resposta: curta, sem chamar, sem prometer", () => {
    expect(ESCREVA_A_RESPOSTA).toMatch(/curta/);
    expect(ESCREVA_A_RESPOSTA).toMatch(/Não diga que chamou alguém/);
    expect(ESCREVA_A_RESPOSTA).toMatch(/não prometa troca, desconto, reembolso/);
  });
});

describe("nenhuma regra manda a Lia avisar que vai chamar", () => {
  const ler = (arquivo: string) => readFileSync(path.resolve(__dirname, "../../server/ia", arquivo), "utf8");

  for (const arquivo of ["responder.ts", "pedido.ts", "atender.ts"]) {
    it(arquivo, () => {
      const texto = ler(arquivo);
      expect(texto).not.toMatch(/diga que vai chamar|responda que vai chamar|"Vou chamar alguém|Já avisei o restaurante/);
    });
  }
});
