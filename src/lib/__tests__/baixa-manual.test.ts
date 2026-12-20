import { describe, expect, it } from "vitest";

import { podeMarcarComoPago } from "@/lib/baixa-manual";

// O cifrão de "marcar como pago" no painel. Ele aparece no pedido com Pix
// do Mercado Pago ainda esperando pagamento, seja da Lia ou do cardápio
// digital: em qualquer outro, um toque errado daria baixa em dinheiro que
// ninguém conferiu.

const daLia = {
  status: "AWAITING_PAYMENT" as const,
  paymentMethod: "PIX" as const,
  origin: "FULL_DELIVERY" as const,
  feitoPelaIa: true,
  payment: { status: "PENDING" as const },
};

describe("podeMarcarComoPago", () => {
  it("pedido da Lia esperando o Pix: pode", () => {
    expect(podeMarcarComoPago(daLia)).toBe(true);
  });

  it("Pix vencido, recusado ou com comprovante: pode (é o caso do pagamento por fora)", () => {
    for (const status of ["EXPIRED", "REJECTED", "CANCELED", "PROOF_SENT"] as const) {
      expect(podeMarcarComoPago({ ...daLia, payment: { status } })).toBe(true);
    }
  });

  it("já pago ou estornado: não pode", () => {
    expect(podeMarcarComoPago({ ...daLia, payment: { status: "CONFIRMED" } })).toBe(false);
    expect(podeMarcarComoPago({ ...daLia, payment: { status: "REFUNDED" } })).toBe(false);
  });

  it("pedido feito pelo cliente no cardápio digital: pode também", () => {
    expect(podeMarcarComoPago({ ...daLia, feitoPelaIa: false })).toBe(true);
    expect(podeMarcarComoPago({ ...daLia, feitoPelaIa: undefined })).toBe(true);
  });

  it("pedido do totem: não pode (chega pago)", () => {
    expect(podeMarcarComoPago({ ...daLia, origin: "TOTEM" })).toBe(false);
  });

  it("pedido do WhatsApp com chave manual: não pode (já tem o Confirmar pagamento)", () => {
    expect(podeMarcarComoPago({ ...daLia, origin: "WHATSAPP" })).toBe(false);
  });

  it("cartão ou dinheiro: não pode", () => {
    expect(podeMarcarComoPago({ ...daLia, paymentMethod: "CARD" })).toBe(false);
    expect(podeMarcarComoPago({ ...daLia, paymentMethod: "CASH" })).toBe(false);
  });

  it("pedido que já saiu de aguardando pagamento: não pode", () => {
    for (const status of ["PAID", "PREPARING", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELED"] as const) {
      expect(podeMarcarComoPago({ ...daLia, status })).toBe(false);
    }
  });

  it("sem registro de pagamento: não pode", () => {
    expect(podeMarcarComoPago({ ...daLia, payment: null })).toBe(false);
  });
});
