import { describe, expect, it } from "vitest";

import { deveLembrar, jaLembrado, LEMBRETES, textoDoLembrete } from "@/server/ia/lembrete-regras";

// O lembrete de quem parou no resumo: um só, e só quando ninguém falou.

const MIN = 60_000;
const agora = Date.parse("2026-12-20T23:30:00Z");
const resumoHa = (min: number) => agora - min * MIN;

describe("deveLembrar", () => {
  it("lembra depois de 3 minutos sem resposta", () => {
    expect(deveLembrar({ agora, resumoEm: resumoHa(3), depois: [{ papel: "IA", ehLembrete: false }] })).toBe(true);
    expect(deveLembrar({ agora, resumoEm: resumoHa(4), depois: [] })).toBe(true);
  });

  it("espera os 3 minutos", () => {
    expect(deveLembrar({ agora, resumoEm: resumoHa(2), depois: [] })).toBe(false);
    expect(deveLembrar({ agora, resumoEm: agora - 2 * MIN - 59_000, depois: [] })).toBe(false);
  });

  it("não lembra resumo que já venceu", () => {
    expect(deveLembrar({ agora, resumoEm: resumoHa(31), depois: [] })).toBe(false);
  });

  it("não lembra quem respondeu, nem com a equipe na conversa", () => {
    expect(deveLembrar({ agora, resumoEm: resumoHa(15), depois: [{ papel: "CLIENTE", ehLembrete: false }] })).toBe(false);
    expect(deveLembrar({ agora, resumoEm: resumoHa(15), depois: [{ papel: "HUMANO", ehLembrete: false }] })).toBe(false);
  });

  it("lembra uma vez só", () => {
    expect(deveLembrar({ agora, resumoEm: resumoHa(20), depois: [{ papel: "IA", ehLembrete: true }] })).toBe(false);
  });
});

describe("jaLembrado", () => {
  it("reconhece a marca no rascunho", () => {
    expect(jaLembrado({ checkout: {}, itens: [], lembradoEm: "2026-12-22T23:00:00Z" })).toBe(true);
    expect(jaLembrado({ checkout: {}, itens: [] })).toBe(false);
    expect(jaLembrado(null)).toBe(false);
  });
});

describe("textoDoLembrete", () => {
  it("fala do Pix só quando o pagamento é Pix", () => {
    expect(textoDoLembrete(true)).toContain("Pix");
    expect(textoDoLembrete(false)).not.toContain("Pix");
    expect(LEMBRETES).toContain(textoDoLembrete(true));
    expect(LEMBRETES).toContain(textoDoLembrete(false));
  });
});
