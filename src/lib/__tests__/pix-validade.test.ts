import { describe, expect, it } from "vitest";

import { MINUTOS_DE_SOBRA, MINUTOS_DO_PIX, aindaVale, podeReaproveitar, recemFeito } from "@/lib/pix-validade";

// A validade do Pix. O erro que isto guarda é de 03/12/2026: o cliente do
// Papaléguas dizia "não foi", a Lia mandava de novo e mandava o mesmo
// código -- três vezes em dois minutos -- porque reaproveitar só olhava se
// o QR ainda estava dentro da validade.

const AGORA = Date.UTC(2026, 11, 3, 22, 0, 0);
/** um QR criado há `min` minutos: ele vence `MINUTOS_DO_PIX` depois de nascer */
const criadoHa = (min: number) => new Date(AGORA - min * 60_000 + MINUTOS_DO_PIX * 60_000);

describe("aindaVale", () => {
  it("sem vencimento, não vale", () => {
    expect(aindaVale(null, AGORA)).toBe(false);
    expect(aindaVale(undefined, AGORA)).toBe(false);
  });

  it("vence daqui a pouco não vale: morreria no caminho", () => {
    expect(aindaVale(new Date(AGORA + 20_000), AGORA)).toBe(false);
  });

  it("com tempo de sobra, vale", () => {
    expect(aindaVale(criadoHa(1), AGORA)).toBe(true);
  });
});

describe("recemFeito", () => {
  it("acabou de nascer", () => {
    expect(recemFeito(criadoHa(0), AGORA)).toBe(true);
    expect(recemFeito(criadoHa(MINUTOS_DE_SOBRA - 0.5), AGORA)).toBe(true);
  });

  it("passou da sobra", () => {
    expect(recemFeito(criadoHa(MINUTOS_DE_SOBRA + 0.5), AGORA)).toBe(false);
  });

  it("linha antiga, de quando a janela era mais curta, parece velha -- e o seguro é gerar outro", () => {
    // criado agora, mas com a janela de 10 min que valia antes
    const dosDezMinutos = new Date(AGORA + 10 * 60_000);
    expect(recemFeito(dosDezMinutos, AGORA)).toBe(false);
  });
});

describe("podeReaproveitar", () => {
  it("sem renovar, devolve o guardado mesmo vencido: é a tela do cliente se redesenhando", () => {
    expect(podeReaproveitar(criadoHa(MINUTOS_DO_PIX + 5), false, AGORA)).toBe(true);
    expect(podeReaproveitar(null, false, AGORA)).toBe(true);
  });

  it("renovando logo depois de mandar, repete: é o cliente pedindo duas vezes a mesma coisa", () => {
    expect(podeReaproveitar(criadoHa(1), true, AGORA)).toBe(true);
  });

  it("renovando depois dos primeiros minutos, gera outro -- este era o erro", () => {
    // dentro da validade, mas já velho: antes isto devolvia o mesmo código
    expect(aindaVale(criadoHa(8), AGORA)).toBe(true);
    expect(podeReaproveitar(criadoHa(8), true, AGORA)).toBe(false);
  });

  it("renovando com o QR vencido, gera outro", () => {
    expect(podeReaproveitar(criadoHa(MINUTOS_DO_PIX + 5), true, AGORA)).toBe(false);
  });
});
