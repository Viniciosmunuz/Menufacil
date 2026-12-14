import { describe, expect, it } from "vitest";

import { todosOsDias } from "@/app/painel/[restaurantId]/resumo/grafico-do-mes";
import { mesAntes } from "@/server/relatorio";

/**
 * As duas contas de calendário do relatório.
 *
 * Nenhuma das duas dá erro quando está errada: ela devolve um mês ou um
 * número de dias plausível, e o relatório fica mostrando o mês errado sem
 * ninguém perceber. Em dezembro a primeira é a que vence em duas semanas.
 */

describe("mesAntes", () => {
  it("vira o ano em janeiro", () => {
    expect(mesAntes("2027-01")).toBe("2026-12");
  });

  it("mantém o zero à esquerda", () => {
    expect(mesAntes("2026-10")).toBe("2026-09");
    expect(mesAntes("2026-03")).toBe("2026-02");
  });

  it("anda um mês no meio do ano", () => {
    expect(mesAntes("2026-12")).toBe("2026-11");
  });
});

describe("todosOsDias", () => {
  it("dá 31 dias a dezembro e 30 a novembro", () => {
    expect(todosOsDias("2026-12", []).length).toBe(31);
    expect(todosOsDias("2026-11", []).length).toBe(30);
  });

  it("conhece fevereiro, inclusive o bissexto", () => {
    expect(todosOsDias("2026-02", []).length).toBe(28);
    expect(todosOsDias("2028-02", []).length).toBe(29);
  });

  it("põe o dia sem venda em zero, sem buraco na lista", () => {
    const dias = todosOsDias("2026-11", [{ key: "2026-11-03", pedidos: 2, centavos: 9000 }]);
    expect(dias[0]).toEqual({ key: "2026-11-01", pedidos: 0, centavos: 0 });
    expect(dias[2]).toEqual({ key: "2026-11-03", pedidos: 2, centavos: 9000 });
    expect(dias.at(-1)?.key).toBe("2026-11-30");
  });
});
