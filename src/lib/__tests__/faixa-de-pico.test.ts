import { describe, expect, it } from "vitest";

import { faixaDePico } from "@/app/painel/[restaurantId]/resumo/grafico-das-horas";
import type { HoraDoRelatorio } from "@/server/relatorio";

/**
 * A faixa de pico das horas.
 *
 * Erra em silêncio: devolve um "19h às 22h" plausível e o dono monta a
 * escala pela faixa errada sem nunca desconfiar. Por isso tem teste, e o
 * gráfico ao lado não -- ali um desenho torto se vê.
 */

/** as 24 horas, com os pedidos que vierem no mapa */
function horas(pedidosPorHora: Record<number, number>): HoraDoRelatorio[] {
  return Array.from({ length: 24 }, (_, hora) => ({
    hora,
    pedidos: pedidosPorHora[hora] ?? 0,
    centavos: (pedidosPorHora[hora] ?? 0) * 5000,
  }));
}

const total = (h: HoraDoRelatorio[]) => h.reduce((s, x) => s + x.pedidos, 0);

describe("faixaDePico", () => {
  it("acha a janela mais curta que junta metade dos pedidos", () => {
    const h = horas({ 11: 2, 12: 3, 19: 10, 20: 14, 21: 9, 22: 2 });
    expect(faixaDePico(h, total(h))).toMatchObject({ de: 19, ate: 20 });
  });

  it("cresce a janela quando o movimento é espalhado", () => {
    const h = horas({ 10: 5, 11: 5, 12: 5, 13: 5, 14: 5, 15: 5 });
    const f = faixaDePico(h, total(h));
    expect(f!.ate - f!.de).toBe(2);
    expect(f!.parte).toBeGreaterThanOrEqual(50);
  });

  it("devolve uma hora só quando ela sozinha passa da metade", () => {
    const h = horas({ 18: 1, 20: 30, 21: 1 });
    expect(faixaDePico(h, total(h))).toMatchObject({ de: 20, ate: 20, parte: 94 });
  });

  it("não inventa faixa em mês sem pedido", () => {
    expect(faixaDePico(horas({}), 0)).toBeNull();
  });

  it("a fatia nunca passa de cem por cento", () => {
    const h = horas({ 8: 1 });
    expect(faixaDePico(h, total(h))!.parte).toBe(100);
  });
});
