import { describe, expect, it } from "vitest";

import { canoDoBanco } from "@/lib/db";

// O `sslmode` sai da URL para calar o aviso do pg 8.23, que enchia o
// registro da Vercel com milhares de linhas por dia. O risco de mexer
// nisso é tirar o TLS sem querer na produção, ou exigir TLS do banco
// local, que não fala TLS -- aí nada roda nesta máquina.

describe("canoDoBanco", () => {
  it("tira o sslmode e exige certificado conferido", () => {
    const { connectionString, ssl } = canoDoBanco(
      "postgres://u:s@ep-abc-pooler.sa-east-1.aws.neon.tech/db?sslmode=require&channel_binding=require",
    );
    expect(connectionString).not.toContain("sslmode");
    expect(connectionString).toContain("channel_binding=require");
    expect(ssl).toEqual({ rejectUnauthorized: true });
  });

  it("deixa o banco local em paz, que não fala TLS", () => {
    const { ssl } = canoDoBanco("postgres://postgres:postgres@localhost:51221/template1?sslmode=disable");
    expect(ssl).toBe(false);
  });

  it("exige TLS mesmo quando a URL não diz nada", () => {
    expect(canoDoBanco("postgres://u:s@host/db").ssl).toEqual({ rejectUnauthorized: true });
  });

  it("não inventa nada com URL vazia ou torta", () => {
    expect(canoDoBanco(undefined).connectionString).toBeUndefined();
    expect(canoDoBanco("isto não é uma URL").connectionString).toBe("isto não é uma URL");
  });
});

// O prazo de 10 s para abrir um cano, posto em 14/12/2026, inventa um erro
// que não existia antes. Sem esta linha na lista, a leitura que esbarra no
// prazo não é repetida -- e o prazo, que entrou para proteger, passaria a
// derrubar a página sozinho.
describe("o erro que o prazo de espera cria", () => {
  it("conta como erro de cano, e portanto é repetido", async () => {
    const { ehErroDeConexao } = await import("@/lib/db");
    expect(ehErroDeConexao(new Error("timeout exceeded when trying to connect"))).toBe(true);
  });
});
