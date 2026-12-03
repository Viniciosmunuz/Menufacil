import { describe, expect, it } from "vitest";

import { diasAte, estadoDa, porMes, proximoVencimento } from "@/server/assinaturas";

const dia = (iso: string) => new Date(`${iso}T12:00:00`);

describe("diasAte", () => {
  it("conta por dia do calendário, não por hora", () => {
    // vence hoje, mas a hora de hoje já passou: ainda é hoje, não venceu
    expect(diasAte(new Date("2026-12-12T09:00:00"), new Date("2026-12-12T23:00:00"))).toBe(0);
    // faltam 30 horas, mas é amanhã
    expect(diasAte(new Date("2026-12-13T05:00:00"), new Date("2026-12-11T23:00:00"))).toBe(2);
  });

  it("fica negativo depois de vencer", () => {
    expect(diasAte(dia("2026-12-10"), dia("2026-12-12"))).toBe(-2);
  });
});

describe("estadoDa", () => {
  it("desligada ganha de qualquer data", () => {
    expect(estadoDa({ venceEm: dia("2020-01-01"), ativa: false }, dia("2026-12-12"))).toBe("desligada");
  });

  it("avisa com uma semana e não antes", () => {
    expect(estadoDa({ venceEm: dia("2026-12-19"), ativa: true }, dia("2026-12-12"))).toBe("vence-logo");
    expect(estadoDa({ venceEm: dia("2026-12-20"), ativa: true }, dia("2026-12-12"))).toBe("em-dia");
    expect(estadoDa({ venceEm: dia("2026-12-11"), ativa: true }, dia("2026-12-12"))).toBe("vencida");
  });
});

describe("proximoVencimento", () => {
  it("soma ao vencimento, não ao dia em que se pagou", () => {
    // pagou com 3 dias de atraso: a data seguinte continua no dia 12
    const proximo = proximoVencimento(dia("2026-12-12"), 30, dia("2026-12-15"));
    expect(diasAte(proximo, dia("2027-01-11"))).toBe(0);
  });

  it("anda de ciclo em ciclo até passar de hoje", () => {
    // esquecida há meio ano: um ciclo só devolveria outra data vencida
    const proximo = proximoVencimento(dia("2026-06-12"), 30, dia("2026-12-12"));
    expect(proximo.getTime()).toBeGreaterThan(dia("2026-12-12").getTime());
  });
});

describe("porMes", () => {
  it("põe tudo na mesma régua de 30 dias e ignora o que está desligado", () => {
    expect(
      porMes([
        { valorCents: 2000, cicloDias: 30, ativa: true },
        { valorCents: 36500, cicloDias: 365, ativa: true },
        { valorCents: 99900, cicloDias: 30, ativa: false },
      ]),
    ).toBe(5000);
  });
});
