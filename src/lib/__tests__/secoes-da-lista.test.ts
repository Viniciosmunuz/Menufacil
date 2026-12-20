import { describe, expect, it } from "vitest";

import { abreSecao, contarSecao, ordenarPorSecao, secaoDoPedido } from "@/lib/secoes-da-lista";

// As três partes da lista "Em andamento": preparo em cima, em rota no meio,
// retirada pronta embaixo.

const p = (id: string, status: string, type: "DELIVERY" | "PICKUP") =>
  ({ id, status, type }) as { id: string; status: "NEW"; type: "DELIVERY" | "PICKUP" };

describe("secaoDoPedido", () => {
  it("entrega que saiu: em rota", () => {
    expect(secaoDoPedido(p("1", "OUT_FOR_DELIVERY", "DELIVERY"))).toBe("rota");
  });
  it("retirada pronta: retirada", () => {
    expect(secaoDoPedido(p("1", "READY", "PICKUP"))).toBe("retirada");
  });
  it("retirada ainda em preparo: fica em cima", () => {
    expect(secaoDoPedido(p("1", "PREPARING", "PICKUP"))).toBe("preparo");
    expect(secaoDoPedido(p("1", "CONFIRMED", "PICKUP"))).toBe("preparo");
    expect(secaoDoPedido(p("1", "NEW", "PICKUP"))).toBe("preparo");
  });
  it("entrega pronta que ainda não saiu: fica em cima", () => {
    expect(secaoDoPedido(p("1", "READY", "DELIVERY"))).toBe("preparo");
  });
});

describe("ordenarPorSecao", () => {
  it("preparo, em rota, retirada, mantendo a ordem de dentro", () => {
    const lista = [
      p("r1", "READY", "PICKUP"),
      p("e1", "OUT_FOR_DELIVERY", "DELIVERY"),
      p("a1", "PREPARING", "DELIVERY"),
      p("r2", "READY", "PICKUP"),
      p("a2", "NEW", "PICKUP"),
      p("e2", "OUT_FOR_DELIVERY", "DELIVERY"),
    ];
    expect(ordenarPorSecao(lista).map((x) => x.id)).toEqual(["a1", "a2", "e1", "e2", "r1", "r2"]);
  });
  it("não mexe na lista original", () => {
    const lista = [p("r1", "READY", "PICKUP"), p("a1", "NEW", "DELIVERY")];
    ordenarPorSecao(lista);
    expect(lista.map((x) => x.id)).toEqual(["r1", "a1"]);
  });
});

describe("abreSecao", () => {
  const lista = ordenarPorSecao([
    p("a1", "PREPARING", "DELIVERY"),
    p("e1", "OUT_FOR_DELIVERY", "DELIVERY"),
    p("e2", "OUT_FOR_DELIVERY", "DELIVERY"),
    p("r1", "READY", "PICKUP"),
    p("r2", "READY", "PICKUP"),
  ]);
  it("a linha aparece só no primeiro de cada seção, e nunca no preparo", () => {
    expect(lista.map((_, i) => abreSecao(lista, i))).toEqual([null, "rota", null, "retirada", null]);
  });
  it("lista sem preparo: a primeira seção já abre com a linha", () => {
    const so = [p("r1", "READY", "PICKUP")];
    expect(abreSecao(so, 0)).toBe("retirada");
  });
});

describe("contarSecao", () => {
  it("conta só os pedidos daquela parte", () => {
    const lista = [p("a", "NEW", "DELIVERY"), p("b", "OUT_FOR_DELIVERY", "DELIVERY"), p("c", "READY", "PICKUP"), p("d", "READY", "PICKUP")];
    expect(contarSecao(lista, "preparo")).toBe(1);
    expect(contarSecao(lista, "rota")).toBe(1);
    expect(contarSecao(lista, "retirada")).toBe(2);
  });
});
