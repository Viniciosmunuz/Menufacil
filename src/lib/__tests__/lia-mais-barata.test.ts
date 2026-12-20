import { describe, expect, it } from "vitest";

import { itemLabel, optionsText, type OptionGroupData } from "@/lib/options";
import { minutosParaFechar } from "@/lib/opening-hours";
import { tempoDoCache } from "@/server/ia/cache-regras";
import { novoDicionario, traduzir, traduzirItem } from "@/server/ia/codigos";
import { FRASE_DE_CONFIRMACAO, pediuConfirmacaoDoResumo, semPergunta } from "@/server/ia/voltas";

// Pedido dele em 20/12/2026: a Lia lê códigos curtos, mas a comanda, o
// painel e o resumo têm de mostrar o nome do item ("X-Tudo"), nunca "p12".

const TAMANHO: OptionGroupData = {
  id: "cmgrupotamanho000000000000",
  name: "Tamanho",
  minSelect: 1,
  maxSelect: 1,
  halfHalf: false,
  halfFromOptionId: null,
  options: [
    { id: "cmopcaopequena0000000000000", name: "Pequeno", priceCents: 0, available: true },
    { id: "cmopcaogrande00000000000000", name: "Grande", priceCents: 500, available: true },
  ],
};
const CARDAPIO = [
  { id: "cmprodutoxsalada00000000000", name: "X-Salada", optionGroups: [] as OptionGroupData[] },
  { id: "cmprodutoxtudo0000000000000", name: "X-Tudo", optionGroups: [TAMANHO] },
  { id: "cmprodutobatata000000000000", name: "Batata frita", optionGroups: [] as OptionGroupData[] },
];

/** monta os códigos como o cardápio da Lia monta: produto, depois as opções dele */
function codigosDoCardapio() {
  const d = novoDicionario();
  const linhas = CARDAPIO.map((p) => {
    const opcoes = p.optionGroups.flatMap((g) => g.options.map((o) => `${o.name} [${d.curto(o.id, "opcao")}]`));
    return `- ${p.name} [${d.curto(p.id, "produto")}]${opcoes.length ? `: ${opcoes.join("; ")}` : ""}`;
  });
  return { linhas, mapa: d.mapa };
}

describe("códigos curtos do cardápio", () => {
  it("numera produtos e opções na ordem do cardápio", () => {
    const { linhas, mapa } = codigosDoCardapio();
    expect(linhas).toEqual([
      "- X-Salada [p1]",
      "- X-Tudo [p2]: Pequeno [o1]; Grande [o2]",
      "- Batata frita [p3]",
    ]);
    expect(mapa).toEqual({
      p1: "cmprodutoxsalada00000000000",
      p2: "cmprodutoxtudo0000000000000",
      o1: "cmopcaopequena0000000000000",
      o2: "cmopcaogrande00000000000000",
      p3: "cmprodutobatata000000000000",
    });
  });

  it("dá o mesmo código ao mesmo item, e o cardápio igual sai igual", () => {
    const d = novoDicionario();
    expect(d.curto("abc", "produto")).toBe("p1");
    expect(d.curto("abc", "produto")).toBe("p1");
    expect(codigosDoCardapio().linhas).toEqual(codigosDoCardapio().linhas);
  });

  it("traduz com colchetes, espaço e maiúscula; o desconhecido passa como veio", () => {
    const { mapa } = codigosDoCardapio();
    expect(traduzir("p2", mapa)).toBe("cmprodutoxtudo0000000000000");
    expect(traduzir(" [P2] ", mapa)).toBe("cmprodutoxtudo0000000000000");
    expect(traduzir("cmprodutoxtudo0000000000000", mapa)).toBe("cmprodutoxtudo0000000000000");
    expect(traduzir("p99", mapa)).toBe("p99");
    expect(traduzir("p2", undefined)).toBe("p2");
  });

  it("traduz o produto, as opções, os sabores e os acompanhamentos de um item", () => {
    const { mapa } = codigosDoCardapio();
    const item = traduzirItem(
      { produto_id: "p2", quantidade: 2, opcoes: ["o2"], sabores: ["p1"], acompanhamentos: [{ produto_id: "p3", quantidade: 1 }], observacao: "sem cebola" },
      mapa,
    );
    expect(item).toEqual({
      produto_id: "cmprodutoxtudo0000000000000",
      quantidade: 2,
      opcoes: ["cmopcaogrande00000000000000"],
      sabores: ["cmprodutoxsalada00000000000"],
      acompanhamentos: [{ produto_id: "cmprodutobatata000000000000", quantidade: 1 }],
      observacao: "sem cebola",
    });
  });

  it("na comanda, no painel e no resumo sai o nome do item, nunca o código curto", () => {
    const { mapa } = codigosDoCardapio();
    // o que a IA manda: só códigos curtos
    const item = traduzirItem({ produto_id: "p2", quantidade: 1, opcoes: ["o2"] }, mapa);
    // o pedido acha o produto pelo código do banco, como o checkout do site
    const produto = CARDAPIO.find((p) => p.id === item.produto_id);
    expect(produto).toBeDefined();
    const linha = {
      productName: produto!.name,
      optionsText: optionsText(produto!.optionGroups, item.opcoes as string[]),
    };
    // `itemLabel` é o que a comanda e o painel escrevem
    expect(itemLabel(linha)).toBe("X-Tudo (Tamanho: Grande)");
    expect(itemLabel(linha)).not.toMatch(/\b[po]\d+\b/);
  });

  it("um código curto que não existe não vira item nenhum: o checkout recusa", () => {
    const { mapa } = codigosDoCardapio();
    const item = traduzirItem({ produto_id: "p99", quantidade: 1 }, mapa);
    expect(CARDAPIO.find((p) => p.id === item.produto_id)).toBeUndefined();
  });
});

describe("menos voltas", () => {
  it("reconhece a fala que pediu a confirmação do resumo", () => {
    expect(pediuConfirmacaoDoResumo(`Pedido de Ana\nTotal: R$ 30,00\n\n${FRASE_DE_CONFIRMACAO} Assim que você confirmar...`)).toBe(true);
    expect(pediuConfirmacaoDoResumo("Quer mais alguma coisa?")).toBe(false);
  });

  it("o resumo vai direto só quando o cliente não perguntou nada", () => {
    expect(semPergunta("só isso, é entrega na rua Vitória Régia 479, perto da escola, no cartão, João")).toBe(true);
    expect(semPergunta("pix")).toBe(true);
    expect(semPergunta("retirada, pago no dinheiro")).toBe(true);
    expect(semPergunta("só isso. demora muito?")).toBe(false);
    expect(semPergunta("é entrega, quanto fica a taxa")).toBe(false);
    expect(semPergunta("vcs aceitam cartão de crédito")).toBe(false);
    expect(semPergunta("tem coca?")).toBe(false);
    expect(semPergunta("")).toBe(false);
  });
});

describe("guardar as regras na última hora antes de fechar", () => {
  const fecha = new Date("2026-12-21T03:00:00Z"); // 23:00 em Manaus
  const min = (m: number) => new Date(fecha.getTime() + m * 60_000);

  it("sem horário cadastrado, ou antes da última hora, guarda por uma hora", () => {
    expect(tempoDoCache({ agora: min(-30), fechaEm: null, respostas: [] })).toBe("1h");
    expect(tempoDoCache({ agora: min(-90), fechaEm: fecha, respostas: [] })).toBe("1h");
  });

  it("na última hora, com conversa há pouco, continua lendo o guardado de uma hora", () => {
    expect(tempoDoCache({ agora: min(-30), fechaEm: fecha, respostas: [min(-70)] })).toBe("1h");
  });

  it("na última hora, depois de mais de uma hora parada, guarda só por 5 minutos (o caso das 22h58)", () => {
    expect(tempoDoCache({ agora: min(-2), fechaEm: fecha, respostas: [min(-140)] })).toBe("5m");
    expect(tempoDoCache({ agora: min(-30), fechaEm: fecha, respostas: [] })).toBe("5m");
  });

  it("a leitura dentro da última hora renova o guardado de uma hora", () => {
    // 21:50 guardou por uma hora; 22:40 leu (renovou); 23:00 menos 5 ainda está vivo
    expect(tempoDoCache({ agora: min(-5), fechaEm: fecha, respostas: [min(-70), min(-20)] })).toBe("1h");
  });

  it("dentro da última hora, quem já está nos 5 minutos não volta para uma hora", () => {
    expect(tempoDoCache({ agora: min(-25), fechaEm: fecha, respostas: [min(-150), min(-28)] })).toBe("5m");
  });

  it("conta os minutos até fechar no horário de Manaus, também passando da meia-noite", () => {
    const manaus = (iso: string) => new Date(`${iso}-04:00`);
    expect(minutosParaFechar({ opensAt: "18:00", closesAt: "23:00" }, manaus("2026-12-20T22:30:00"))).toBe(30);
    expect(minutosParaFechar({ opensAt: "18:00", closesAt: "01:00" }, manaus("2026-12-20T23:30:00"))).toBe(90);
    expect(minutosParaFechar({ opensAt: "18:00", closesAt: "01:00" }, manaus("2026-12-21T00:30:00"))).toBe(30);
  });
});
