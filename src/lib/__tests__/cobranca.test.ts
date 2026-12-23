import { describe, expect, it } from "vitest";

import { PLANOS, competenciasSeguidas, precoDoPlano, receitaPrevista, situacaoDaCobranca } from "@/lib/cobranca";

// A mensalidade dos restaurantes. As datas são montadas ao meio-dia de
// Manaus (16h UTC) para o dia não depender do fuso de quem roda o teste.
const dia = (ano: number, mes: number, d: number) => new Date(Date.UTC(ano, mes - 1, d, 16));

describe("situacaoDaCobranca", () => {
  const restaurante = { plan: "DELIVERY" as const, billingDay: 10 };

  it("sem plano ou sem dia de vencimento, não cobra", () => {
    expect(situacaoDaCobranca({ plan: null, billingDay: 10 }, null).estado).toBe("sem-plano");
    expect(situacaoDaCobranca({ plan: "IA", billingDay: null }, null).estado).toBe("sem-plano");
  });

  it("pago mostra o que foi pago, e não o preço de hoje", () => {
    const s = situacaoDaCobranca(restaurante, { amountCents: 9000, paidAt: dia(2026, 11, 3) }, dia(2026, 11, 20));
    expect(s).toMatchObject({ estado: "pago", centavos: 9000, competencia: "2026-11" });
  });

  it("o dia do vencimento ainda é prazo", () => {
    const s = situacaoDaCobranca(restaurante, null, dia(2026, 11, 10));
    expect(s).toMatchObject({ estado: "a-vencer", faltam: 0, centavos: PLANOS.DELIVERY.centavos });
  });

  it("no dia seguinte já está vencido", () => {
    const s = situacaoDaCobranca(restaurante, null, dia(2026, 11, 11));
    expect(s).toMatchObject({ estado: "vencido", diasEmAtraso: 1 });
  });

  it("quem vence dia 31 vence no último dia de fevereiro", () => {
    const s = situacaoDaCobranca({ plan: "IA", billingDay: 31 }, null, dia(2027, 2, 28));
    expect(s).toMatchObject({ estado: "a-vencer", vence: 28, faltam: 0 });
  });
});

describe("receitaPrevista", () => {
  it("soma só quem tem plano e dia de vencimento", () => {
    const total = receitaPrevista([
      { plan: "DELIVERY", billingDay: 5 },
      { plan: "IA", billingDay: 10 },
      { plan: "IA", billingDay: null },
      { plan: null, billingDay: 10 },
    ]);
    expect(total).toBe(PLANOS.DELIVERY.centavos + PLANOS.IA.centavos);
  });
});

// O valor combinado na conversa, que manda sobre o preço de tabela, e os
// meses pagos de uma vez. Os dois nasceram do mesmo acerto: seis meses
// adiantados do Papaléguas, a R$ 150 em vez do preço do plano.
describe("mensalidade combinada", () => {
  it("o combinado manda sobre o preço do plano", () => {
    const s = situacaoDaCobranca({ plan: "IA", billingDay: 10, mensalidadeCents: 150_00 }, null, dia(2026, 11, 5));
    expect(s.estado).toBe("a-vencer");
    expect(s.estado !== "sem-plano" && s.centavos).toBe(150_00);
  });

  it("sem combinado, continua o preço do plano", () => {
    const s = situacaoDaCobranca({ plan: "IA", billingDay: 10, mensalidadeCents: null }, null, dia(2026, 11, 5));
    expect(s.estado !== "sem-plano" && s.centavos).toBe(PLANOS.IA.centavos);
  });

  it("a receita prevista usa o combinado de quem tem", () => {
    const total = receitaPrevista([
      { plan: "IA", billingDay: 5, mensalidadeCents: 150_00 },
      { plan: "DELIVERY", billingDay: 10 },
    ]);
    expect(total).toBe(150_00 + PLANOS.DELIVERY.centavos);
  });
});

describe("competenciasSeguidas", () => {
  it("um mês é ele mesmo", () => {
    expect(competenciasSeguidas("2026-12", 1)).toEqual(["2026-12"]);
  });

  it("seis meses atravessam o ano", () => {
    expect(competenciasSeguidas("2026-12", 6)).toEqual(["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
  });

  it("menos de um mês não existe: vale um", () => {
    expect(competenciasSeguidas("2026-12", 0)).toEqual(["2026-12"]);
  });
});

// O site mostra o preço que o sistema cobra (23/12/2026): os dois leem PLANOS.
describe("precoDoPlano", () => {
  it("mostra o preço de tabela com espaço comum", () => {
    expect(precoDoPlano("DELIVERY")).toBe("R$ 119,90");
    expect(precoDoPlano("IA")).toBe("R$ 279,90");
  });
});
