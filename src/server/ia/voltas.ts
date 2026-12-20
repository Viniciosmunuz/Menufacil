import { limpar } from "./saudacao";

/**
 * Menos voltas da IA por mensagem.
 *
 * Pedido dele em 20/12/2026, para gastar menos crédito. Cada "volta" é a IA
 * chamar uma ferramenta e esperar a resposta para continuar, e em cada uma
 * ela relê as regras e o cardápio inteiros. Duas voltas saíam caras sem
 * precisar:
 *
 * - **O "sim" ao resumo.** O cliente diz "sim" e a IA pensava, chamava
 *   `criar_pedido` e escrevia "Pedido #N anotado". Agora um sim claro a um
 *   resumo que ela mostrou vira pedido direto, com a mesma mensagem pronta
 *   que já sai quando o sim é dado à equipe (ver `criarConfirmadoPeloCliente`).
 *   Um "sim, mas tira a cebola" não é sim curto e continua indo para ela.
 * - **O resumo depois de conferir.** O `conferir_pedido` já devolve o resumo
 *   escrito, e a IA gastava mais uma volta só para copiá-lo. Agora ele vai
 *   direto ao cliente -- mas só quando a última fala do cliente não tem
 *   pergunta: com pergunta, ela precisa responder, e a volta continua.
 */

/** a frase que fecha todo resumo (ver `conferirPedido`): é por ela que se sabe que ela pediu o sim */
export const FRASE_DE_CONFIRMACAO = "Me confirma se está tudo certo?";

/** a fala da Lia pediu confirmação do resumo? */
export function pediuConfirmacaoDoResumo(texto: string) {
  return texto.includes(FRASE_DE_CONFIRMACAO);
}

/**
 * Palavras que fazem de uma fala uma pergunta, mesmo sem "?".
 *
 * É de propósito largo: uma pergunta tratada como afirmação perde a
 * resposta; uma afirmação tratada como pergunta só custa a volta de
 * sempre.
 */
const PERGUNTA = new Set([
  "quanto", "quantos", "quanta", "quantas", "demora", "demoram", "tempo", "qual", "quais", "como", "onde", "quando",
  "tem", "teria", "aceita", "aceitam", "pode", "podem", "posso", "voces", "voce", "vcs", "vc",
  "entregam", "faz", "fazem", "porque", "pq", "sera", "taxa", "frete", "prazo", "duvida",
]);

/**
 * A última fala do cliente pede só o resumo, sem pergunta nenhuma no meio?
 * É a condição para o resumo conferido ir direto, sem a IA reescrevê-lo.
 */
export function semPergunta(texto: string) {
  if (!texto.trim() || texto.includes("?")) return false;
  return !limpar(texto).some((p) => PERGUNTA.has(p));
}
