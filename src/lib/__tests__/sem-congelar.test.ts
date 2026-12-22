import { describe, expect, it } from "vitest";

import { semCongelar } from "@/lib/sem-congelar";

// Fora da Vercel não há `waitUntil`: a consulta tem de seguir igual.

describe("semCongelar", () => {
  it("devolve o mesmo resultado da consulta", async () => {
    const consulta = semCongelar(async (a: number, b: number) => a + b);
    await expect(consulta(2, 3)).resolves.toBe(5);
  });

  it("deixa o erro chegar a quem chamou", async () => {
    const consulta = semCongelar(async () => {
      throw new Error("banco fora");
    });
    await expect(consulta()).rejects.toThrow("banco fora");
  });

  it("segura a consulta quando a Vercel oferece o waitUntil", async () => {
    const segurados: Promise<unknown>[] = [];
    const chave = Symbol.for("@vercel/request-context");
    const g = globalThis as unknown as Record<symbol, unknown>;
    const antes = g[chave];
    g[chave] = { get: () => ({ waitUntil: (p: Promise<unknown>) => segurados.push(p) }) };
    try {
      await semCongelar(async () => "ok")();
      expect(segurados).toHaveLength(1);
    } finally {
      g[chave] = antes;
    }
  });
});
