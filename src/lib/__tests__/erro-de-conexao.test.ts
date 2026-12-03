import { describe, expect, it } from "vitest";

import { ehErroDeConexao } from "@/lib/db";

// Os quatro erros abaixo são os que de fato derrubaram a página do cardápio
// entre 27/11 e 03/12/2026, copiados do registro da Vercel. Se um deles
// deixar de ser reconhecido, a repetição para de acontecer e o cliente volta
// a ver erro ao abrir o link -- sem nada quebrar nos outros testes.

describe("ehErroDeConexao", () => {
  it("reconhece pelo código do Prisma", () => {
    for (const code of ["P1001", "P1002", "P1017", "P2024", "P2039"]) {
      expect(ehErroDeConexao({ code, message: "qualquer coisa" }), code).toBe(true);
    }
  });

  it("reconhece os quatro que aconteceram de verdade", () => {
    const reais = [
      { code: "P1017", message: "Invalid `prisma.restaurant.findUnique()` invocation:\n\nServer has closed the connection." },
      { code: "ECONNRESET", message: "Client network socket disconnected before secure TLS connection was established" },
      { code: "P2039", message: "Database error. Code: `08P01`. Message: `Authentication timed out`" },
      { message: "Connection terminated unexpectedly" },
    ];
    for (const erro of reais) {
      expect(ehErroDeConexao(erro), erro.message.slice(0, 40)).toBe(true);
    }
  });

  it("acha o erro embrulhado pelo driver", () => {
    expect(
      ehErroDeConexao({
        code: "P9999",
        message: "Invalid invocation",
        meta: { driverAdapterError: { message: "ConnectionClosed" } },
      }),
    ).toBe(true);
  });

  it("não repete o que é erro da consulta", () => {
    const daConsulta = [
      { code: "P2002", message: "Unique constraint failed on the fields: (`slug`)" },
      { code: "P2025", message: "An operation failed because it depends on one or more records that were required but not found." },
      { code: "P2003", message: "Foreign key constraint failed on the field: `restaurantId`" },
      { message: "Argument `where` is missing." },
    ];
    for (const erro of daConsulta) {
      expect(ehErroDeConexao(erro), erro.message.slice(0, 40)).toBe(false);
    }
  });

  it("aguenta o que não é erro", () => {
    expect(ehErroDeConexao(null)).toBe(false);
    expect(ehErroDeConexao(undefined)).toBe(false);
    expect(ehErroDeConexao("Connection terminated")).toBe(false);
    expect(ehErroDeConexao({})).toBe(false);
  });
});
