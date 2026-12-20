/**
 * O pagamento em duas formas, quando o cliente pediu.
 *
 * O pedido guarda uma forma de pagamento só, e assim continua: a
 * maquininha, o troco e o aviso do balcão saem dela. A divisão vai escrita
 * nas observações, na frente de tudo, que é o que o balcão e a comanda já
 * mostram. Antes disso a Lia dizia que "só aceita uma forma" e, com "30 no
 * dinheiro", marcava o pedido inteiro em dinheiro -- foi o pedido #8 da
 * Ana, no Papaléguas, em 19/12/2026. Ela pagou no débito e 30 em espécie,
 * e a comanda dizia só "dinheiro".
 */
export const DIVISAO_MAX = 120;
export function divisaoDoPagamento(entrada: Record<string, unknown>) {
  const v = entrada.pagamento_dividido;
  const bruto = (typeof v === "string" ? v : undefined)
    ?.replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");
  return bruto ? bruto.slice(0, DIVISAO_MAX) : undefined;
}

/** a divisão anotada nas observações de um pedido, se houver */
export function divisaoNasObservacoes(notes: string | null | undefined) {
  // termina no ponto que separa as observações do cliente, ou no aviso do mapa
  const m = notes?.match(/^PAGAMENTO DIVIDIDO: (.+?)(?:\. | — |$)/);
  return m ? m[1] : undefined;
}

/** a divisão do pagamento primeiro, para não ser cortada se o texto for longo */
export function juntarObservacoes(divisao: string | undefined, observacoes: string | undefined) {
  const obs = observacoes?.trim();
  if (!divisao) return obs;
  const linha = `PAGAMENTO DIVIDIDO: ${divisao}`;
  return obs ? `${linha}. ${obs}` : linha;
}
