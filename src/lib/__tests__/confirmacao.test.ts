import { describe, expect, it } from "vitest";

import { comoMostrarResumo, RESUMO_RESPONDIDO_H, RESUMO_SEM_RESPOSTA_MIN, resumoAindaVale } from "@/server/ia/confirmacao";

// Pedido dele em 20/12/2026: a Lia nunca pede a confirmação duas vezes.

const MIN = 60_000;

describe("resumoAindaVale", () => {
  it("sem resposta do cliente, o resumo vence em meia hora", () => {
    expect(resumoAindaVale({ idadeMs: 10 * MIN, clienteRespondeu: false })).toBe(true);
    expect(resumoAindaVale({ idadeMs: (RESUMO_SEM_RESPOSTA_MIN + 1) * MIN, clienteRespondeu: false })).toBe(false);
  });

  it("depois que o cliente respondeu, não vence em meia hora (pedido #8 da Ana)", () => {
    expect(resumoAindaVale({ idadeMs: 53 * MIN, clienteRespondeu: true })).toBe(true);
  });

  it("mas não vale para sempre", () => {
    expect(resumoAindaVale({ idadeMs: (RESUMO_RESPONDIDO_H * 60 + 1) * MIN, clienteRespondeu: true })).toBe(false);
  });

  it("respeita uma validade maior pedida por quem chama", () => {
    expect(resumoAindaVale({ idadeMs: 90 * MIN, clienteRespondeu: false, validadeMin: 120 })).toBe(true);
  });
});

describe("comoMostrarResumo", () => {
  it("mostra o resumo e pergunta só na primeira vez", () => {
    expect(comoMostrarResumo({ temAnterior: false, mesmoPedido: false, clienteJaRespondeu: false })).toBe("resumo");
  });

  it("não repete o resumo nem a pergunta do mesmo pedido já respondido", () => {
    expect(comoMostrarResumo({ temAnterior: true, mesmoPedido: true, clienteJaRespondeu: true })).toBe("nao-repetir");
  });

  it("quando algo muda depois do sim (um hambúrguer acabou), fala só da mudança", () => {
    expect(comoMostrarResumo({ temAnterior: true, mesmoPedido: false, clienteJaRespondeu: true })).toBe("so-a-mudanca");
  });

  it("a conversa inteira não pede o resumo inteiro duas vezes", () => {
    // 1ª conferida: resumo; o cliente responde; o item acaba e ela confere de
    // novo: só a mudança; o cliente responde; ela confere de novo: nada novo
    const passos = [
      comoMostrarResumo({ temAnterior: false, mesmoPedido: false, clienteJaRespondeu: false }),
      comoMostrarResumo({ temAnterior: true, mesmoPedido: false, clienteJaRespondeu: true }),
      comoMostrarResumo({ temAnterior: true, mesmoPedido: true, clienteJaRespondeu: true }),
    ];
    expect(passos.filter((p) => p === "resumo")).toHaveLength(1);
  });
});
