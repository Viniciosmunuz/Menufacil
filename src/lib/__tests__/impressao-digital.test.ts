import { describe, expect, it } from "vitest";

import { impressaoDigital } from "@/lib/impressao-digital";

describe("impressaoDigital", () => {
  it("junta a mesma causa com números diferentes", () => {
    const a = impressaoDigital("/api/pagamentos/webhook", "não consegui cobrar o pedido #412");
    const b = impressaoDigital("/api/pagamentos/webhook", "não consegui cobrar o pedido #998");
    expect(a).toBe(b);
  });

  it("junta a mesma causa com identificadores diferentes", () => {
    const a = impressaoDigital("/send/text", "restaurante cm9x8z7q1a2b3c4d sem token");
    const b = impressaoDigital("/send/text", "restaurante cm1a2b3c4d5e6f7g sem token");
    expect(a).toBe(b);
  });

  // Este é o caso que a primeira versão errava: `[0-9a-z]{12,}` sem exigir
  // dígito comia "desconectado", e aí "canal desconectado" e "canal
  // recusado" podiam virar a mesma linha -- um defeito escondendo o outro.
  it("não come palavra comprida que não é identificador", () => {
    expect(impressaoDigital(null, "canal desconectado")).toContain("desconectado");
    expect(impressaoDigital(null, "pagamento indisponivel")).toContain("indisponivel");
  });

  it("separa causas diferentes na mesma rota", () => {
    const a = impressaoDigital("/api/x", "tempo esgotado");
    const b = impressaoDigital("/api/x", "chave inválida");
    expect(a).not.toBe(b);
  });

  it("separa a mesma causa em rotas diferentes", () => {
    expect(impressaoDigital("/api/a", "caiu")).not.toBe(impressaoDigital("/api/b", "caiu"));
  });

  it("não deixa a chave crescer sem limite", () => {
    const chave = impressaoDigital("/api/x", "e".repeat(5000));
    expect(chave.length).toBeLessThanOrEqual(210);
  });
});
