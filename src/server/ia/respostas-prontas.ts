import "server-only";

import { ehCumprimento, limpar } from "./saudacao";

/**
 * As perguntas que têm sempre a mesma resposta, respondidas sem IA.
 *
 * Pedido dele em 20/12/2026, para gastar menos crédito: "tá aberto?",
 * "qual o horário?" e "manda o cardápio" saem de um texto montado com os
 * dados do painel. O cliente recebe na hora, e a mensagem não passa pelo
 * modelo.
 *
 * **A detecção é conservadora, como a do "oi" (ver `saudacao.ts`).** Só
 * passa quem escreveu uma dessas perguntas e nada além: cumprimento e
 * palavras de ligação podem vir junto, mas qualquer outra palavra --
 * "entrega", "pizza", "quanto" -- manda a conversa para a IA. E o
 * `atender` só usa isto no começo da conversa, ou quando a última fala
 * dela foi texto pronto: no meio de um pedido, quem responde é ela.
 */

type Assunto = "aberto" | "horario" | "cardapio";

/** palavras que, sozinhas, dizem o assunto */
const CHAVES: Record<string, Assunto> = {
  aberto: "aberto",
  aberta: "aberto",
  abertos: "aberto",
  abertas: "aberto",
  funcionando: "aberto",
  abriu: "aberto",
  abriram: "aberto",
  atendendo: "aberto",
  horario: "horario",
  horarios: "horario",
  fecha: "horario",
  fecham: "horario",
  cardapio: "cardapio",
  cardapios: "cardapio",
  menu: "cardapio",
  catalogo: "cardapio",
};

/**
 * O que pode vir junto sem mudar a pergunta.
 *
 * Fica de fora tudo o que é assunto de pedido: comida, entrega, preço,
 * pagamento. "Até que horas entrega?" não está aqui de propósito --
 * entrega tem regra (bairro, pausa), e quem responde é ela.
 */
const LIGACAO = new Set([
  "ta",
  "tao",
  "esta",
  "estao",
  "ja",
  "ainda",
  "vc",
  "vcs",
  "voce",
  "voces",
  "hoje",
  "agora",
  "ai",
  "aqui",
  "qual",
  "quais",
  "que",
  "o",
  "a",
  "os",
  "as",
  "de",
  "do",
  "da",
  "dos",
  "me",
  "manda",
  "mandar",
  "mande",
  "envia",
  "enviar",
  "envie",
  // escritas como saem de `limpar`, que encolhe letra dobrada
  "pasa",
  "pasar",
  "tem",
  "pode",
  "poderia",
  "consegue",
  "vao",
  "vai",
  "horas",
  "hora",
  "ate",
  "funcionamento",
  "funciona",
  "sim",
  "pra",
  "para",
  "ver",
  "gostaria",
  "queria",
  "quero",
  "seu",
  "sua",
  "link",
  "do",
  "no",
  "na",
  "em",
  "por",
  "favor",
  "pfv",
  "pf",
  "ok",
  "e",
]);

export type DadosDaCasa = {
  /** a loja está aberta (a Lia só responde com ela aberta) */
  aberto: boolean;
  /** o horário que vale agora pela lista; `null` quando abriu no botão fora dela */
  turno: { opensAt: string; closesAt: string } | null;
  link: string;
  /** a Lia anota pedido na conversa */
  fazPedidos: boolean;
};

/**
 * O assunto da mensagem, se ela for só uma dessas perguntas.
 *
 * "Até que horas?" não tem chave nenhuma, e é a pergunta de horário mais
 * comum: conta como horário quando vem "ate" junto de "horas".
 */
export function assuntosDaPergunta(texto: string): Set<Assunto> | null {
  const bruto = texto.trim();
  if (!bruto || bruto.length > 70) return null;
  const palavras = limpar(bruto);
  if (palavras.length === 0 || palavras.length > 10) return null;

  const assuntos = new Set<Assunto>();
  for (const p of palavras) {
    const chave = CHAVES[p];
    if (chave) assuntos.add(chave);
    else if (!LIGACAO.has(p) && !ehCumprimento(p)) return null;
  }
  if (palavras.includes("ate") && (palavras.includes("horas") || palavras.includes("hora"))) assuntos.add("horario");
  // "manda o link" é pedir o cardápio
  if (assuntos.size === 0 && palavras.includes("link")) assuntos.add("cardapio");
  return assuntos.size > 0 ? assuntos : null;
}

/** A resposta pronta, ou `null` para a IA responder. */
export function respostaPronta(texto: string, casa: DadosDaCasa): string | null {
  if (!casa.aberto) return null;
  const assuntos = assuntosDaPergunta(texto);
  if (!assuntos) return null;
  // Aberta no botão, fora da lista: o horário da lista não vale, e dizer
  // "hoje até as 23:30" à meia-noite seria mentir. Fica com ela.
  if (assuntos.has("horario") && !casa.turno) return null;

  const cumprimentou = limpar(texto).some((p) => ehCumprimento(p) && !LIGACAO.has(p));
  const partes: string[] = [];
  if (assuntos.has("aberto")) partes.push("estamos abertos sim");
  if (assuntos.has("horario") && casa.turno) {
    partes.push(`hoje funcionamos das ${casa.turno.opensAt} às ${casa.turno.closesAt}`);
  }

  let abertura = partes.join(", e ");
  if (abertura) abertura = `${abertura.charAt(0).toUpperCase()}${abertura.slice(1)} 😊`;
  if (cumprimentou) abertura = abertura ? `Olá! ${abertura}` : "Olá! 😊";

  // Pedido dele em 20/12/2026: sem "pode pedir por aqui que eu anoto".
  // A resposta pronta só aponta o cardápio.
  const comoPedir = "Pode pedir pelo nosso cardápio:";

  // O link sozinho na linha dele, para o WhatsApp mostrar a prévia.
  return [...(abertura ? [abertura, ""] : []), comoPedir, "", casa.link].join("\n");
}
