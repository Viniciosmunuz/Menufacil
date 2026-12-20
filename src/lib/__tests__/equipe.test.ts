import { describe, expect, it } from "vitest";

import {
  CHAMOU_ESPERA_MIN,
  EQUIPE_ASSUMIU_H,
  ehSimCurto,
  equipePediuConfirmacao,
  MARCA_CHAMOU,
  silencioDaEquipe,
} from "@/server/ia/equipe";
import { divisaoDoPagamento, divisaoNasObservacoes, juntarObservacoes } from "@/server/ia/pagamento-dividido";

const MIN = 60_000;
const agora = Date.parse("2026-12-20T00:06:43Z");
const ha = (min: number) => new Date(agora - min * MIN);

describe("silencioDaEquipe", () => {
  it("fala sozinha quando ninguém do restaurante apareceu", () => {
    expect(silencioDaEquipe([], agora)).toEqual({ quieta: false });
  });

  it("espera meia hora depois de chamar alguém, e volta se ninguém respondeu", () => {
    expect(silencioDaEquipe([{ texto: MARCA_CHAMOU, createdAt: ha(10) }], agora)).toEqual({ quieta: true, motivo: "chamou" });
    expect(silencioDaEquipe([{ texto: MARCA_CHAMOU, createdAt: ha(CHAMOU_ESPERA_MIN + 1) }], agora)).toEqual({ quieta: false });
  });

  it("fica quieta mais de meia hora depois que a equipe respondeu (pedido #8 da Ana, 19/12/2026)", () => {
    const falas = [
      { texto: MARCA_CHAMOU, createdAt: ha(52) },
      { texto: "vai demorar uns 35 min", createdAt: ha(48) },
      { texto: "Confirma o pedido?", createdAt: ha(47) },
      { texto: "Ok", createdAt: ha(40) },
    ];
    const s = silencioDaEquipe(falas, agora);
    expect(s.quieta).toBe(true);
    expect(s.quieta && s.motivo).toBe("equipe");
    expect(s.quieta && s.motivo === "equipe" && s.ultima.texto).toBe("Ok");
  });

  it("volta a falar depois de duas horas sem a equipe", () => {
    expect(silencioDaEquipe([{ texto: "Ok", createdAt: ha(EQUIPE_ASSUMIU_H * 60 + 1) }], agora)).toEqual({ quieta: false });
  });

  it("recomeça quando a loja reabre ou o pedido é entregue", () => {
    const falas = [{ texto: "Ok", createdAt: ha(40) }];
    expect(silencioDaEquipe(falas, agora, agora - 5 * MIN)).toEqual({ quieta: false });
  });
});

describe("equipePediuConfirmacao", () => {
  it("reconhece a pergunta da equipe", () => {
    for (const t of [
      "Confirma o pedido?",
      "confirma?",
      "Posso confirmar?",
      "Confirmo pra você?",
      "Pode fechar?",
      "Fecha o pedido?",
      "Confirma o pedido",
      "Posso confirmar",
      "Posso mandar fazer?",
      "Mando fazer?",
    ]) {
      expect(equipePediuConfirmacao(t), t).toBe(true);
    }
  });

  it("não confunde aviso nem outra pergunta", () => {
    for (const t of ["Pedido confirmado", "Confirmado!", "Ok", "vai demorar uns 35 min", "Qual o endereço?", "Quer bebida?"]) {
      expect(equipePediuConfirmacao(t), t).toBe(false);
    }
  });
});

describe("ehSimCurto", () => {
  it("aceita a concordância pura", () => {
    for (const t of [
      "Sim",
      "sim",
      "S",
      "Pode",
      "Pode sim",
      "Ok",
      "Isso",
      "Confirmo",
      "Tá certo",
      "Pode confirmar",
      "Sim, obrigada",
      "👍",
      "Sim, pode fazer",
      "sim pode mandar fazer",
      "Pode fazer sim, obrigada",
      "Isso mesmo, pode preparar",
      "Pode ser",
      "Confirmado, fico no aguardo",
      // o áudio da Ana, transcrito, em 19/12/2026
      "🎤 Tá certo, amiga. Eu falei já umas três vezes aí, que é esse aí o pedido. Tá certo.",
    ]) {
      expect(ehSimCurto(t), t).toBe(true);
    }
  });

  it("recusa o que muda ou nega", () => {
    for (const t of [
      "Sim, mas tira a cebola",
      "Não",
      "Pode, mas sem gelo",
      "Quanto tempo?",
      "Tiver pronto avisa",
      "Obrigado",
      "Pode ser de frango",
      "Sim, quanto fica?",
      "Sim e mais uma coca",
      "Pode, troca a coca por guaraná",
      "Espera, vou ver com meu marido",
      "Sim, entrega na rua 7",
    ]) {
      expect(ehSimCurto(t), t).toBe(false);
    }
  });
});

describe("pagamento dividido", () => {
  it("vai na frente das observações e volta a ser lido do pedido", () => {
    const divisao = divisaoDoPagamento({ pagamento_dividido: "  R$ 30,00 em dinheiro e o resto no cartão de débito. " });
    expect(divisao).toBe("R$ 30,00 em dinheiro e o resto no cartão de débito");
    const notes = juntarObservacoes(divisao, "sem cebola");
    expect(notes).toBe("PAGAMENTO DIVIDIDO: R$ 30,00 em dinheiro e o resto no cartão de débito. sem cebola");
    expect(divisaoNasObservacoes(notes)).toBe(divisao);
    expect(divisaoNasObservacoes(`${juntarObservacoes(divisao, undefined)} — 📍 Endereço pelo mapa`)).toBe(divisao);
  });

  it("não muda nada sem divisão", () => {
    expect(divisaoDoPagamento({})).toBeUndefined();
    expect(juntarObservacoes(undefined, "sem cebola")).toBe("sem cebola");
    expect(divisaoNasObservacoes("sem cebola")).toBeUndefined();
  });
});
