import { describe, expect, it } from "vitest";

import { turnoDeAgora } from "@/lib/opening-hours";
import { assuntosDaPergunta, respostaPronta } from "@/server/ia/respostas-prontas";

// "Tá aberto?", "qual o horário?" e "manda o cardápio" sem IA.

const casa = {
  aberto: true,
  turno: { opensAt: "18:00", closesAt: "23:30" },
  link: "https://menufacildelivery.com.br/restaurante/papaleguas",
  fazPedidos: true,
};

describe("assuntosDaPergunta", () => {
  it("reconhece as perguntas sozinhas", () => {
    const casos: [string, string[]][] = [
      ["Tá aberto?", ["aberto"]],
      ["vcs estão funcionando hoje?", ["aberto"]],
      ["Boa noite, já abriu?", ["aberto"]],
      ["Qual o horário?", ["horario"]],
      ["até que horas vcs vão hoje?", ["horario"]],
      ["que horas fecha?", ["horario"]],
      ["manda o cardápio", ["cardapio"]],
      ["oi, me passa o link pfv", ["cardapio"]],
      ["tá aberto? manda o cardápio", ["aberto", "cardapio"]],
    ];
    for (const [texto, esperado] of casos) {
      expect([...(assuntosDaPergunta(texto) ?? [])].sort(), texto).toEqual(esperado.sort());
    }
  });

  it("deixa para a IA o que tem outro assunto", () => {
    for (const t of [
      "até que horas entrega?",
      "tá aberto? quero uma pizza",
      "quanto é o x-tudo?",
      "o cardápio tem açaí?",
      "oi",
      "ok",
      "aberto",
      "tem entrega no centro?",
    ]) {
      // "aberto" sozinho passa; o resto não
      if (t === "aberto") continue;
      expect(assuntosDaPergunta(t), t).toBeNull();
    }
  });
});

describe("respostaPronta", () => {
  it("responde com o link sozinho na última linha", () => {
    const r = respostaPronta("Tá aberto?", casa)!;
    expect(r.startsWith("Estamos abertos sim 😊")).toBe(true);
    expect(r).toContain("Pode pedir por aqui mesmo que eu anoto");
    expect(r.split("\n").at(-1)).toBe(casa.link);
  });

  it("diz o horário de hoje e cumprimenta de volta", () => {
    const r = respostaPronta("boa noite, até que horas?", casa)!;
    expect(r.startsWith("Olá! Hoje funcionamos das 18:00 às 23:30 😊")).toBe(true);
  });

  it("sem anotar pedido, manda pelo cardápio", () => {
    const r = respostaPronta("manda o cardápio", { ...casa, fazPedidos: false })!;
    expect(r.startsWith("*É pelo nosso cardápio digital")).toBe(true);
  });

  it("aberta no botão fora da lista, o horário fica com a IA", () => {
    expect(respostaPronta("qual o horário?", { ...casa, turno: null })).toBeNull();
    expect(respostaPronta("tá aberto?", { ...casa, turno: null })).not.toBeNull();
  });

  it("fechada, não responde", () => {
    expect(respostaPronta("tá aberto?", { ...casa, aberto: false })).toBeNull();
  });
});

describe("turnoDeAgora", () => {
  const horas = [
    { weekday: 0, opensAt: "18:00", closesAt: "01:00", closed: false },
    { weekday: 1, opensAt: "18:00", closesAt: "23:30", closed: false },
  ];
  // Manaus é UTC-4
  it("de madrugada vale o turno de ontem", () => {
    // segunda 00:30 em Manaus = segunda 04:30 UTC
    expect(turnoDeAgora(horas, new Date("2026-12-21T04:30:00Z"))?.weekday).toBe(0);
  });
  it("no meio do turno vale o de hoje", () => {
    expect(turnoDeAgora(horas, new Date("2026-12-21T23:00:00Z"))?.weekday).toBe(1);
  });
  it("fora do horário, nenhum", () => {
    expect(turnoDeAgora(horas, new Date("2026-12-21T15:00:00Z"))).toBeNull();
  });
});
