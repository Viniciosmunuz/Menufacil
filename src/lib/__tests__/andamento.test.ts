import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ATRASO_SEM_PRAZO_MIN, detalhesDoPedido, minutosDesde, nomeBate, passouDoTempo } from "@/server/ia/andamento";

// Os casos são os chamados de 22/12/2026 no Papaléguas (ver `andamento.ts`).

const hora = (d: Date) => d.toISOString().slice(11, 16);
const t = (hhmm: string) => new Date(`2026-12-23T${hhmm}:00Z`);

describe("nomeBate", () => {
  it("acha o nome do perfil em outra ordem, com acento e maiúscula diferentes", () => {
    expect(nomeBate("Elisangela Oliveira 🤗", "ELISANGELA DE OLIVEIRA AQUINO")).toBe(true);
    expect(nomeBate("elisângela", "ELISANGELA DE OLIVEIRA AQUINO")).toBe(true);
  });
  it("não acha pedaço de palavra nem nome que falta", () => {
    expect(nomeBate("Ana", "Mariana Souza")).toBe(false);
    expect(nomeBate("Elisangela Pereira", "ELISANGELA DE OLIVEIRA AQUINO")).toBe(false);
  });
  it("nome sem letra não acha nada", () => {
    expect(nomeBate("...", "Ana")).toBe(false);
    expect(nomeBate("😎", "Ana")).toBe(false);
  });
});

describe("passouDoTempo", () => {
  const pedido = { status: "PREPARING", createdAt: t("01:00") };
  it("sem prazo cadastrado, atraso é passar de uma hora", () => {
    expect(passouDoTempo(pedido, t("01:59"), null)).toBe(false);
    expect(passouDoTempo(pedido, new Date(t("01:00").getTime() + (ATRASO_SEM_PRAZO_MIN + 1) * 60_000), null)).toBe(true);
  });
  it("com prazo, é passar do máximo", () => {
    expect(passouDoTempo(pedido, t("01:41"), 40)).toBe(true);
    expect(passouDoTempo(pedido, t("01:40"), 40)).toBe(false);
  });
  it("pedido concluído ou cancelado não atrasa", () => {
    expect(passouDoTempo({ ...pedido, status: "COMPLETED" }, t("05:00"), null)).toBe(false);
    expect(passouDoTempo({ ...pedido, status: "CANCELED" }, t("05:00"), null)).toBe(false);
  });
});

describe("detalhesDoPedido", () => {
  const base = {
    status: "OUT_FOR_DELIVERY",
    type: "DELIVERY",
    createdAt: t("01:51"),
    notes: null,
    deliveryStreet: "Rua Curió N",
    deliveryNumber: "04",
    deliveryNeighborhood: "Tancredo Neves",
    deliveryReference: null,
    saiuEm: t("02:14"),
  };

  it("o #19 do Neto: hora do pedido e hora em que saiu", () => {
    const txt = detalhesDoPedido(base, t("02:25"), hora, null);
    expect(txt).toContain("feito às 01:51 (há 34 min)");
    expect(txt).toContain("saiu para entrega às 02:14 (há 11 min)");
    expect(txt).not.toContain("PASSOU DO TEMPO");
  });

  it("o #1 da Cristiane: mostra o endereço do pedido", () => {
    expect(detalhesDoPedido(base, t("02:25"), hora, null)).toContain("endereço: Rua Curió N, 04 -- Tancredo Neves");
  });

  it("o #13 do Plínio: mostra as observações, sem o aviso do mapa", () => {
    const txt = detalhesDoPedido(
      { ...base, notes: "PRECISO DA COLHER DESCARTÁVEIS OBRIGADO. — 📍 Endereço pelo mapa que o cliente mandou: aproximada." },
      t("02:25"),
      hora,
      null,
    );
    expect(txt).toContain("observações: PRECISO DA COLHER DESCARTÁVEIS OBRIGADO.");
    expect(txt).not.toContain("📍");
  });

  it("retirada não leva endereço; atraso vira aviso de chamar", () => {
    const txt = detalhesDoPedido({ ...base, type: "PICKUP", status: "PREPARING", saiuEm: null }, t("03:30"), hora, null);
    expect(txt).not.toContain("endereço");
    expect(txt).toContain("PASSOU DO TEMPO");
  });
});

describe("minutosDesde", () => {
  it("nunca negativo", () => {
    expect(minutosDesde(t("02:00"), t("01:00"))).toBe(0);
  });
});

describe("o prompt", () => {
  const prompt = readFileSync(path.join(__dirname, "../../server/ia/responder.ts"), "utf8");
  it("não manda mais chamar uma pessoa para todo 'quanto tempo?' de pedido feito", () => {
    expect(prompt).not.toContain("CHAME UMA PESSOA (chamar_pessoa). Só o restaurante sabe como aquele pedido está na cozinha");
    expect(prompt).toContain("PASSOU DO TEMPO");
  });
});
