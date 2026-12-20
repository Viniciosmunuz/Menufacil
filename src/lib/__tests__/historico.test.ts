import { describe, expect, it } from "vitest";

import { depoisDoPedido, linhaDoPedidoEnviado } from "@/server/ia/historico";

// Depois do pedido enviado, a IA lê só o que veio depois dele.

const t = (min: number) => new Date(Date.UTC(2026, 11, 20, 22, min));
const lidas = [
  { papel: "CLIENTE", createdAt: t(0) },
  { papel: "IA", createdAt: t(1) },
  { papel: "CLIENTE", createdAt: t(2) },
  { papel: "IA", createdAt: t(4) }, // "Pedido #14 anotado"
  { papel: "CLIENTE", createdAt: t(20) },
];

describe("depoisDoPedido", () => {
  it("sem pedido, fica tudo", () => {
    expect(depoisDoPedido(lidas, null)).toBe(lidas);
  });
  it("corta antes do pedido e começa pelo cliente", () => {
    expect(depoisDoPedido(lidas, t(3))).toEqual([lidas[4]]);
  });
  it("se não sobra fala do cliente, fica tudo", () => {
    expect(depoisDoPedido(lidas, t(30))).toBe(lidas);
  });
});

describe("linhaDoPedidoEnviado", () => {
  it("diz o número, os itens e o total", () => {
    const l = linhaDoPedidoEnviado({
      number: 14,
      createdAt: t(4),
      totalCents: 3000,
      type: "DELIVERY",
      status: "Em preparo",
      items: [
        { quantity: 1, productName: "X-Tudo", optionsText: null },
        { quantity: 1, productName: "Refrigerante lata", optionsText: "Sabor: Coca" },
      ],
    });
    expect(l).toContain("pedido #14, às 18:04");
    expect(l).toContain("1x X-Tudo, 1x Refrigerante lata (Sabor: Coca)");
    expect(l).toContain("entrega; total R$");
  });
});
