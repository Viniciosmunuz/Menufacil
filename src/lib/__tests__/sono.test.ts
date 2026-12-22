import { describe, expect, it } from "vitest";

import { queMudou } from "@/lib/fila-mudou";
import type { OpeningHourData } from "@/lib/opening-hours";
import { minutosDesdeQueFechou, podeDormir } from "@/lib/sono";

// Quando o banco pode dormir com a loja fechada, e o que derruba a fila
// de impressão guardada. Horas em Manaus (UTC-4): 14:00 lá é 18:00Z.

const todoDia = (opensAt: string, closesAt: string): OpeningHourData[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt, closesAt, closed: false }));

/** segunda, 21/12/2026, no relógio de Manaus */
const manaus = (hhmm: string, dia = 21) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(2026, 11, dia, h + 4, m));
};

describe("podeDormir", () => {
  const noite = todoDia("18:00", "23:30");

  it("dorme de tarde, longe de abrir e longe de fechar", () => {
    // 14:00, abre às 18:00: dorme até 17:30
    expect(podeDormir("AUTO", noite, manaus("14:00"))).toBe(210);
  });

  it("acorda meia hora antes de abrir", () => {
    expect(podeDormir("AUTO", noite, manaus("17:29"))).not.toBeNull();
    expect(podeDormir("AUTO", noite, manaus("17:30"))).toBeNull();
    expect(podeDormir("AUTO", noite, manaus("17:45"))).toBeNull();
  });

  it("não dorme com a loja aberta", () => {
    expect(podeDormir("AUTO", noite, manaus("20:00"))).toBeNull();
  });

  it("fica acordado uma hora depois de fechar", () => {
    // fechou às 23:30
    expect(podeDormir("AUTO", noite, manaus("00:00", 22))).toBeNull();
    expect(podeDormir("AUTO", noite, manaus("00:29", 22))).toBeNull();
    expect(podeDormir("AUTO", noite, manaus("00:30", 22))).not.toBeNull();
  });

  it("entende turno que passa da meia-noite", () => {
    const madrugada = todoDia("18:00", "02:00");
    expect(podeDormir("AUTO", madrugada, manaus("01:00", 22))).toBeNull(); // aberto
    expect(podeDormir("AUTO", madrugada, manaus("02:30", 22))).toBeNull(); // fechou há meia hora
    expect(podeDormir("AUTO", madrugada, manaus("04:00", 22))).toBe(13 * 60 + 30); // até 17:30
  });

  it("aberto no botão nunca dorme", () => {
    expect(podeDormir("OPEN", noite, manaus("14:00"))).toBeNull();
    expect(podeDormir("OPEN", noite, manaus("03:00", 22))).toBeNull();
  });

  it("fechado no botão dorme fora do horário, com as mesmas margens", () => {
    expect(podeDormir("CLOSED", noite, manaus("14:00"))).toBe(210);
    expect(podeDormir("CLOSED", noite, manaus("17:30"))).toBeNull();
    expect(podeDormir("CLOSED", noite, manaus("00:29", 22))).toBeNull();
    expect(podeDormir("CLOSED", noite, manaus("00:30", 22))).not.toBeNull();
  });

  it("fechado no botão dentro do horário é pausa: não dorme", () => {
    expect(podeDormir("CLOSED", noite, manaus("20:00"))).toBeNull();
  });

  it("o Papaléguas: fecha no botão às 23h e dorme da meia-noite às 17h30", () => {
    const papaleguas = todoDia("18:00", "23:00");
    expect(podeDormir("CLOSED", papaleguas, manaus("23:15"))).toBeNull();
    expect(podeDormir("CLOSED", papaleguas, manaus("00:00", 22))).toBe(17 * 60 + 30);
    expect(podeDormir("CLOSED", papaleguas, manaus("02:00", 22))).toBe(15 * 60 + 30);
  });

  it("fechado no botão sem horário cadastrado não dorme", () => {
    expect(podeDormir("CLOSED", [], manaus("14:00"))).toBeNull();
  });

  it("sem horário cadastrado nunca dorme", () => {
    expect(podeDormir("AUTO", [], manaus("14:00"))).toBeNull();
    const tudoFechado = todoDia("18:00", "23:30").map((h) => ({ ...h, closed: true }));
    expect(podeDormir("AUTO", tudoFechado, manaus("14:00"))).toBeNull();
  });

  it("dia de folga conta o fechamento do último dia aberto", () => {
    // fecha segunda (1): na segunda às 20:00 fechou no domingo às 23:30
    const semSegunda = noite.map((h) => (h.weekday === 1 ? { ...h, closed: true } : h));
    expect(podeDormir("AUTO", semSegunda, manaus("20:00"))).toBe(21 * 60 + 30);
  });
});

describe("minutosDesdeQueFechou", () => {
  it("conta desde o fechamento de ontem", () => {
    expect(minutosDesdeQueFechou(todoDia("18:00", "23:30"), manaus("14:00"))).toBe(14 * 60 + 30);
  });

  it("sem turno nenhum, não sabe", () => {
    expect(minutosDesdeQueFechou([], manaus("14:00"))).toBeNull();
  });
});

describe("queMudou", () => {
  it("pedido, pagamento, via e conta derrubam a fila", () => {
    expect(queMudou("Order", "create", { data: {} }).fila).toBe(true);
    expect(queMudou("Order", "updateMany", { data: { printedAt: null } }).fila).toBe(true);
    expect(queMudou("Payment", "update", { data: { status: "APPROVED" } }).fila).toBe(true);
    expect(queMudou("OrderPrint", "create", { data: {} }).fila).toBe(true);
    expect(queMudou("Comanda", "update", { data: { contaPedidaAt: new Date() } }).fila).toBe(true);
  });

  it("o estou vivo da impressora não derruba nada", () => {
    expect(queMudou("PrintDevice", "update", { data: { lastSeenAt: new Date() } })).toEqual({ fila: false, aparelho: false });
    expect(queMudou("PrintDevice", "update", { data: { lastSeenAt: new Date(), printerName: "EPSON" } })).toEqual({
      fila: false,
      aparelho: false,
    });
  });

  it("impressora trocada derruba a fila e o aparelho", () => {
    expect(queMudou("PrintDevice", "update", { data: { restaurantId: "r1", lastSeenAt: new Date() } })).toEqual({
      fila: true,
      aparelho: true,
    });
    expect(queMudou("PrintDevice", "delete", { where: { id: "d1" } })).toEqual({ fila: true, aparelho: true });
  });

  it("horário e restaurante derrubam só o aparelho", () => {
    expect(queMudou("OpeningHour", "deleteMany", {})).toEqual({ fila: false, aparelho: true });
    expect(queMudou("Restaurant", "update", { data: { openMode: "OPEN" } })).toEqual({ fila: false, aparelho: true });
  });

  it("leitura e tabela de fora não derrubam", () => {
    expect(queMudou("Order", "findMany", {})).toEqual({ fila: false, aparelho: false });
    expect(queMudou("IaMensagem", "create", { data: {} })).toEqual({ fila: false, aparelho: false });
  });

  it("SQL escrito à mão derruba tudo", () => {
    expect(queMudou(undefined, "$executeRaw", {})).toEqual({ fila: true, aparelho: true });
  });
});
