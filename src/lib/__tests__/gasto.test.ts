import { describe, expect, it } from "vitest";

import {
  custoEmMicrodolares,
  diaDe,
  emCentavosDeReal,
  inicioDoMes,
  lerTeto,
  passouDoTeto,
  textoDoTeto,
} from "@/server/ia/gasto-regras";

// O teto de gasto da Lia por restaurante e por dia.

describe("custoEmMicrodolares", () => {
  it("conta entrada, saída, cache lido e escrito no preço do Sonnet 5.5", () => {
    // 1.000 de entrada ($2/M), 500 de saída ($10/M), 38.702 do cache ($0,10/M)
    expect(custoEmMicrodolares("claude-sonnet-5-5", { entrada: 1000, saida: 500, cache: 38702, escrito: 0 })).toBe(
      2000 + 5000 + 3870,
    );
  });
  it("escrita no cache de 1 hora custa o dobro da entrada", () => {
    expect(custoEmMicrodolares("claude-sonnet-5-5", { entrada: 0, saida: 0, cache: 0, escrito: 1000 })).toBe(4000);
  });
  it("modelo fora da tabela conta pelo Opus", () => {
    expect(custoEmMicrodolares("claude-novo-9", { entrada: 1000, saida: 0, cache: 0, escrito: 0 })).toBe(4000);
  });
});

describe("dia e mês", () => {
  it("usa o fuso de Manaus", () => {
    // 20/12 às 02:00 UTC ainda é 19/12 em Manaus
    expect(diaDe(new Date("2026-12-20T02:00:00Z"))).toBe("2026-12-19");
    expect(inicioDoMes("2026-12-19")).toBe("2026-12-01");
  });
});

describe("teto", () => {
  it("sem teto nunca passa", () => {
    expect(passouDoTeto(999_000_000, null, 6)).toBe(false);
  });
  it("passa quando o gasto em reais chega no teto", () => {
    // US$ 1,00 a R$ 5,50 = R$ 5,50
    expect(emCentavosDeReal(1_000_000, 5.5)).toBe(550);
    expect(passouDoTeto(1_000_000, 550, 5.5)).toBe(true);
    expect(passouDoTeto(1_000_000, 600, 5.5)).toBe(false);
  });
  it("lê o limite em reais", () => {
    expect(lerTeto("")).toBeNull();
    expect(lerTeto("10")).toBe(1000);
    expect(lerTeto("R$ 12,50")).toBe(1250);
    expect(lerTeto("1.000,00")).toBe(100000);
    expect(lerTeto("abc")).toBeUndefined();
    expect(lerTeto("0")).toBeUndefined();
  });
  it("a mensagem termina no link", () => {
    expect(textoDoTeto("https://x/r/a").split("\n").at(-1)).toBe("https://x/r/a");
  });
});
