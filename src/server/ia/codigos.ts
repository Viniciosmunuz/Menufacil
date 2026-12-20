/**
 * Códigos curtos para o cardápio que a Lia lê.
 *
 * Pedido dele em 20/12/2026, para gastar menos crédito. O cardápio ia para
 * a IA com o código do banco de cada item e de cada opção, assim:
 * "X-Tudo [cmuc4h2x0001abcd9fgh8jkl]". Vinte e cinco letras de sopa por
 * item, lidas em toda chamada. Agora vai "X-Tudo [p12]", e o sistema troca
 * o p12 pelo código de verdade antes de conferir o pedido.
 *
 * **O código curto só existe na conversa com a IA.** O rascunho, o pedido,
 * a comanda, o painel e o resumo para o cliente usam o código do banco e o
 * nome do item, como sempre: a tradução acontece em `paraOCheckout`, antes
 * de qualquer coisa ser conferida ou guardada.
 *
 * Os números saem da ordem do cardápio (seção, depois posição), então são
 * os mesmos de uma mensagem para a outra enquanto o cardápio não mudar --
 * e é isso que deixa o texto em cache valer. Se o cardápio mudar, os
 * números podem andar, mas cada resposta usa o mapa do mesmo cardápio que
 * a IA leu naquela hora.
 */
export type Codigos = Record<string, string>;

export function novoDicionario() {
  const mapa: Codigos = {};
  const jaTem = new Map<string, string>();
  let produtos = 0;
  let opcoes = 0;
  return {
    mapa,
    /** "p1", "p2"... para produtos; "o1", "o2"... para opções */
    curto(id: string, tipo: "produto" | "opcao") {
      const chave = `${tipo}:${id}`;
      const existente = jaTem.get(chave);
      if (existente) return existente;
      const codigo = tipo === "produto" ? `p${++produtos}` : `o${++opcoes}`;
      jaTem.set(chave, codigo);
      mapa[codigo] = id;
      return codigo;
    },
  };
}

/**
 * O código de verdade de um código curto.
 *
 * O que não está no mapa passa do jeito que veio: um código do banco que a
 * IA copiou de outro lugar continua valendo, e um código inventado é
 * recusado mais adiante, pelo checkout, como sempre foi. Aceita o código
 * com os colchetes e com espaço em volta, que é como ela às vezes copia.
 */
export function traduzir<T>(valor: T, codigos?: Codigos): T {
  if (!codigos || typeof valor !== "string") return valor;
  const limpo = valor.trim().replace(/^\[(.*)\]$/, "$1").trim().toLowerCase();
  return (codigos[limpo] ?? valor) as T;
}

/**
 * Um item do pedido como a IA mandou, com os códigos curtos trocados pelos
 * de verdade: o produto, as opções, os sabores e os acompanhamentos. O
 * resto (quantidade, observação) passa intacto.
 */
export function traduzirItem(bruto: unknown, codigos?: Codigos): Record<string, unknown> {
  const i = { ...((bruto ?? {}) as Record<string, unknown>) };
  if (!codigos) return i;
  const varios = (v: unknown) => (Array.isArray(v) ? v.map((x) => traduzir(x, codigos)) : v);
  i.produto_id = traduzir(i.produto_id, codigos);
  i.opcoes = varios(i.opcoes);
  i.sabores = varios(i.sabores);
  if (Array.isArray(i.acompanhamentos)) {
    i.acompanhamentos = i.acompanhamentos.map((a) =>
      a && typeof a === "object" ? { ...a, produto_id: traduzir((a as Record<string, unknown>).produto_id, codigos) } : a,
    );
  }
  return i;
}
