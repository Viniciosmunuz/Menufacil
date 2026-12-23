// O que a Lia precisa saber de um pedido feito para não chamar ninguém à toa.
//
// Em 22/12/2026 ela chamou a equipe do Papaléguas dez vezes, e metade das
// chamadas ela mesma podia ter resolvido, se a busca de pedidos mostrasse
// um pouco mais:
//
// - a Cristiane mandou "Rua Curió 04, Tancredo Neves" com o pedido #1 já
//   pago -- o mesmo endereço que estava no pedido. A Lia não via o
//   endereço do pedido, então chamou alguém para conferir;
// - o Plínio pediu uma colher descartável pelo WhatsApp, e o pedido #13
//   já dizia nas observações "PRECISO DA COLHER DESCARTÁVEIS";
// - o Neto perguntou do #19 onze minutos depois de ele sair para entrega,
//   e a Elisangela perguntou quanto tempo faltava com o #14 em preparo há
//   um minuto. O prompt mandava chamar uma pessoa para "quanto tempo?"
//   de pedido feito, sempre -- a mesma regra que outra parte do prompt
//   já dizia para ela responder sozinha;
// - a Elisangela, ainda, digitou o próprio número com o último dígito
//   errado no cardápio, e a busca pelo nome só achava o nome escrito
//   inteiro, igualzinho: "Elisangela Oliveira" não achava "ELISANGELA DE
//   OLIVEIRA AQUINO".
//
// Este arquivo é só cálculo, sem banco: o `pedido.ts` busca, e aqui se
// decide o que vai escrito para ela ler.

/** sem prazo cadastrado, passou disto desde o pedido e é atraso */
export const ATRASO_SEM_PRAZO_MIN = 60;

/** observação comprida não precisa ir inteira: o que importa é o começo */
const OBSERVACAO_MAX = 160;

const PALAVRAS_DE_LIGACAO = new Set(["da", "de", "do", "das", "dos", "e"]);

/** minúsculas e sem acento, para comparar nome escrito de qualquer jeito */
export function semAcento(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function palavras(nome: string) {
  return semAcento(nome)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 2 && !PALAVRAS_DE_LIGACAO.has(p));
}

/**
 * O nome buscado bate com o nome do pedido?
 *
 * Bate quando cada palavra do nome buscado aparece, inteira, no nome do
 * pedido, em qualquer ordem, sem ligar para acento e maiúscula: "Elisangela
 * Oliveira" acha "ELISANGELA DE OLIVEIRA AQUINO", e "Ana" não acha
 * "Mariana". Nome sem nenhuma palavra que sirva (um emoji, um ponto) não
 * acha nada.
 */
export function nomeBate(buscado: string, doPedido: string) {
  const procuradas = palavras(buscado);
  if (procuradas.length === 0) return false;
  const tem = new Set(palavras(doPedido));
  return procuradas.every((p) => tem.has(p));
}

export function minutosDesde(quando: Date, agora: Date) {
  return Math.max(0, Math.floor((agora.getTime() - quando.getTime()) / 60_000));
}

/** pedido que já acabou, bem ou mal: não está atrasado */
const ENCERRADOS = new Set(["COMPLETED", "CANCELED"]);

/**
 * O pedido passou do tempo?
 *
 * Com prazo cadastrado, é passar do máximo; sem prazo, passar de uma hora.
 * É o que separa "quanto tempo falta?" -- que ela responde com a fase do
 * pedido -- do atraso de verdade, que é assunto do restaurante.
 */
export function passouDoTempo(
  pedido: { status: string; createdAt: Date },
  agora: Date,
  tempoMaximoMin: number | null | undefined,
) {
  if (ENCERRADOS.has(pedido.status)) return false;
  const limite = tempoMaximoMin && tempoMaximoMin > 0 ? tempoMaximoMin : ATRASO_SEM_PRAZO_MIN;
  return minutosDesde(pedido.createdAt, agora) > limite;
}

export type DetalhesDoPedido = {
  status: string;
  type: string;
  createdAt: Date;
  notes: string | null;
  deliveryStreet: string | null;
  deliveryNumber: string | null;
  deliveryNeighborhood: string | null;
  deliveryReference: string | null;
  /** quando saiu para entrega, se saiu */
  saiuEm: Date | null;
};

/** observação sem o aviso do mapa que o sistema escreve sozinho (ver `referencia-do-pedido.ts`) */
function observacaoDoCliente(notes: string | null) {
  if (!notes) return null;
  // o aviso do mapa vai sempre no fim, depois de " — " (ou sozinho)
  const limpa = notes
    .split("📍")[0]
    .replace(/\s+/g, " ")
    .replace(/[\s—-]+$/, "")
    .trim();
  if (!limpa) return null;
  return limpa.length > OBSERVACAO_MAX ? `${limpa.slice(0, OBSERVACAO_MAX)}…` : limpa;
}

/**
 * As linhas a mais que vão embaixo de um pedido achado pelo número.
 *
 * Só pelo número: ali o cliente provou que o pedido é dele, e pode ler de
 * volta o próprio endereço. Pela busca por nome nada disto vai.
 */
export function detalhesDoPedido(
  p: DetalhesDoPedido,
  agora: Date,
  hora: (d: Date) => string,
  tempoMaximoMin: number | null | undefined,
) {
  const linhas: string[] = [];
  const tempo = `feito às ${hora(p.createdAt)} (há ${minutosDesde(p.createdAt, agora)} min)`;
  linhas.push(p.saiuEm ? `${tempo}; saiu para entrega às ${hora(p.saiuEm)} (há ${minutosDesde(p.saiuEm, agora)} min)` : tempo);

  if (p.type === "DELIVERY") {
    const rua = [p.deliveryStreet, p.deliveryNumber].filter(Boolean).join(", ");
    const endereco = [rua, p.deliveryNeighborhood].filter(Boolean).join(" -- ");
    if (endereco) linhas.push(`endereço: ${endereco}${p.deliveryReference ? ` (ref.: ${p.deliveryReference})` : ""}`);
  }

  const obs = observacaoDoCliente(p.notes);
  if (obs) linhas.push(`observações: ${obs}`);

  if (passouDoTempo(p, agora, tempoMaximoMin)) linhas.push("PASSOU DO TEMPO: é atraso, chame uma pessoa");

  return linhas.map((l) => `   ${l}`).join("\n");
}
