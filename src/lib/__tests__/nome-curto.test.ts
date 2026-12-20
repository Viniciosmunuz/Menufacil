import { describe, expect, it } from "vitest";

import { doisPrimeirosNomes } from "@/lib/nome-curto";

describe("doisPrimeirosNomes", () => {
  it("nome com três ou mais partes: fica com as duas primeiras", () => {
    expect(doisPrimeirosNomes("Ana Paula Ribeiro")).toBe("Ana Paula");
    expect(doisPrimeirosNomes("Josemar Siqueira Lopes Neto")).toBe("Josemar Siqueira");
  });
  it("um ou dois nomes: fica como está", () => {
    expect(doisPrimeirosNomes("Marcos Lima")).toBe("Marcos Lima");
    expect(doisPrimeirosNomes("Bruna")).toBe("Bruna");
  });
  it("pula da, de, do, das, dos e e", () => {
    expect(doisPrimeirosNomes("Maria da Silva")).toBe("Maria Silva");
    expect(doisPrimeirosNomes("João dos Santos Oliveira")).toBe("João Santos");
    expect(doisPrimeirosNomes("Pedro De Souza")).toBe("Pedro Souza");
  });
  it("espaços sobrando não atrapalham", () => {
    expect(doisPrimeirosNomes("  Carlos   Mendes  Filho ")).toBe("Carlos Mendes");
    expect(doisPrimeirosNomes("")).toBe("");
  });
});
