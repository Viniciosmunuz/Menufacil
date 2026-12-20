import { describe, expect, it } from "vitest";

import { ESPERA_MS, esperaAntesDeResponder } from "@/server/ia/espera";

// Uns segundos para o cliente terminar de escrever, antes de responder.

describe("esperaAntesDeResponder", () => {
  it("espera quando é pedaço de pedido", () => {
    for (const t of ["um x-tudo", "e uma coca", "pra entrega", "[foto]", "[foto] quero esse"]) {
      expect(esperaAntesDeResponder(t, false), t).toBe(ESPERA_MS);
    }
  });

  it("não espera cumprimento, agradecimento nem mídia", () => {
    expect(esperaAntesDeResponder("Boa noite", false)).toBe(0);
    expect(esperaAntesDeResponder("Obrigado", false)).toBe(0);
    expect(esperaAntesDeResponder("", true)).toBe(0);
  });
});
