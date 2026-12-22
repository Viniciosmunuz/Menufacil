import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { mensagensAoCliente, TEXTO_DO_PIX, textoQuandoParou } from "@/server/ia/chamado";

// Pedido dele em 22/12/2026: quando a Lia chama alguém do restaurante, o
// cliente não recebe mais "vou chamar alguém, só um instante". O chamado
// vai para o painel e quem assumir fala com ele.

describe("o que o cliente recebe quando a Lia chama alguém", () => {
  it("nada, quando ela só chamou", () => {
    expect(mensagensAoCliente({ texto: textoQuandoParou(false), imagens: [], anexos: [] })).toEqual([]);
  });

  it("nada, quando ela quebrou no meio e passou a conversa", () => {
    expect(textoQuandoParou(false)).toBe("");
  });

  it("o Pix ainda vai, com a explicação, se ela gerou um antes de chamar", () => {
    const saida = mensagensAoCliente({ texto: textoQuandoParou(true), imagens: ["https://qr"], anexos: ["000201..."] });
    expect(saida).toEqual([TEXTO_DO_PIX, { imagem: "https://qr" }, "000201..."]);
  });

  it("resposta normal continua na mesma ordem: texto, QR, código", () => {
    expect(mensagensAoCliente({ texto: "Oi!", imagens: ["q"], anexos: ["c"] })).toEqual(["Oi!", { imagem: "q" }, "c"]);
  });

  it("texto só de espaços não vira mensagem em branco", () => {
    expect(mensagensAoCliente({ texto: "  \n ", imagens: [], anexos: [] })).toEqual([]);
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
