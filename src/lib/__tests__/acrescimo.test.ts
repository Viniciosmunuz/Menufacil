import { describe, expect, it } from "vitest";

import { MARCA_ACRESCIMO, observacoesComAcrescimo } from "@/server/ia/acrescimo";
import { divisaoNasObservacoes } from "@/server/ia/pagamento-dividido";

// O que a Lia acrescentou depois do pedido, nas observações dele.

describe("observacoesComAcrescimo", () => {
  it("sem observação, fica só o acréscimo", () => {
    expect(observacoesComAcrescimo(null, ["1x Refrigerante lata"])).toBe(`${MARCA_ACRESCIMO} 1x Refrigerante lata.`);
  });

  it("vai no fim, e a divisão do pagamento continua sendo achada", () => {
    const notas = "PAGAMENTO DIVIDIDO: R$ 30,00 no dinheiro e o resto no cartão. sem cebola";
    const novas = observacoesComAcrescimo(notas, ["1x Batata frita", "2x Coca lata"]);
    expect(novas).toBe(`${notas} | ${MARCA_ACRESCIMO} 1x Batata frita, 2x Coca lata.`);
    expect(divisaoNasObservacoes(novas)).toBe("R$ 30,00 no dinheiro e o resto no cartão");
  });

  it("um segundo acréscimo soma ao primeiro", () => {
    const uma = observacoesComAcrescimo(null, ["1x Coca lata"]);
    expect(observacoesComAcrescimo(uma, ["1x Batata"])).toBe(`${uma} | ${MARCA_ACRESCIMO} 1x Batata.`);
  });
});
