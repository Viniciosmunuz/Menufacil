/**
 * O que a Lia acrescentou depois de o pedido ser feito, escrito nas
 * observações do próprio pedido (ver `acrescentarAoPedido`).
 *
 * Vai no fim, depois do que já estava, para quem abre o pedido no painel ou
 * pega a comanda saber que aqueles itens entraram depois. A divisão do
 * pagamento continua no começo, onde `divisaoNasObservacoes` a procura.
 */
export const MARCA_ACRESCIMO = "ACRESCENTADO PELA IA DEPOIS DO PEDIDO:";

export function observacoesComAcrescimo(notas: string | null, linhas: string[]) {
  const acrescimo = `${MARCA_ACRESCIMO} ${linhas.join(", ")}.`;
  const antes = notas?.trim();
  return antes ? `${antes} | ${acrescimo}` : acrescimo;
}
