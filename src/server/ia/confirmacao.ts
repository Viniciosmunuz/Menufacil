// A confirmação do pedido, uma vez só.
//
// Pedido dele em 20/12/2026, depois do pedido #8 da Ana: a Lia nunca pode
// pedir para o cliente confirmar várias vezes. Ali a Ana confirmou, o
// resumo venceu enquanto a equipe estava na conversa, e a Lia mostrou o
// mesmo resumo de novo pedindo outro "sim" -- a Ana respondeu que já tinha
// dito três vezes.
//
// As duas decisões abaixo são contas puras, para dar para testar sem banco.

/** o resumo vale este tempo enquanto o cliente não respondeu nada */
export const RESUMO_SEM_RESPOSTA_MIN = 30;

/**
 * Depois que o cliente respondeu ao resumo, ele continua valendo por este
 * tempo. O preço é conferido de novo na hora de criar; se o total mudou,
 * aí sim o cliente fica sabendo -- da diferença, não do resumo inteiro.
 */
export const RESUMO_RESPONDIDO_H = 3;

/** o resumo ainda serve para criar o pedido? */
export function resumoAindaVale({
  idadeMs,
  clienteRespondeu,
  validadeMin = RESUMO_SEM_RESPOSTA_MIN,
}: {
  idadeMs: number;
  clienteRespondeu: boolean;
  validadeMin?: number;
}) {
  const limiteMin = clienteRespondeu ? Math.max(validadeMin, RESUMO_RESPONDIDO_H * 60) : validadeMin;
  return idadeMs <= limiteMin * 60_000;
}

export type ComoMostrar =
  /** primeira vez: manda o resumo e pergunta se confirma */
  | "resumo"
  /** o mesmo pedido, já respondido: não manda nada de novo */
  | "nao-repetir"
  /** o pedido mudou depois de o cliente já ter respondido: só a diferença */
  | "so-a-mudanca";

/**
 * O que a Lia faz com o resumo que acabou de conferir.
 *
 * `clienteJaRespondeu` diz se o cliente escreveu alguma coisa depois do
 * resumo anterior -- ou seja, se ele já foi perguntado uma vez.
 */
export function comoMostrarResumo({
  temAnterior,
  mesmoPedido,
  clienteJaRespondeu,
}: {
  temAnterior: boolean;
  mesmoPedido: boolean;
  clienteJaRespondeu: boolean;
}): ComoMostrar {
  if (!temAnterior || !clienteJaRespondeu) return "resumo";
  return mesmoPedido ? "nao-repetir" : "so-a-mudanca";
}
