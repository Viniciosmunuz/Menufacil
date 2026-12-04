import "server-only";

import { db } from "@/lib/db";

// A conversa entre o MenuFácil e o dono do restaurante.
//
// O chamado sempre foi uma mensagem só, e a resposta acontecia no
// WhatsApp -- o que continua valendo, porque é por lá que o dono fala no
// meio do movimento. O que faltava era o outro sentido: o MenuFácil
// avisar de uma mudança, de uma cobrança, de um defeito que já foi
// consertado, sem depender de ter o celular dele à mão e sem que isso se
// perca entre três conversas.
//
// A primeira fala vive no próprio chamado (`mensagem`); daqui para a
// frente cada resposta é uma linha de `SupportMessage`. Os chamados
// antigos continuam abrindo normalmente, com uma fala só.

/** quantas letras cabem numa fala: o suficiente para explicar, não para escrever um manual */
const LIMITE = 2000;

export type FalaDoSuporte = {
  id: string;
  autor: "DONO" | "MENUFACIL";
  texto: string;
  quando: Date;
};

/**
 * A conversa inteira de um chamado, na ordem em que foi dita.
 *
 * A primeira fala é montada do próprio chamado -- é de lá que ela vem, e
 * quem a escreveu depende de quem abriu.
 */
export async function falasDoChamado(ticketId: string): Promise<FalaDoSuporte[]> {
  const chamado = await db.supportTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      mensagem: true,
      createdAt: true,
      abertoPeloSuporte: true,
      respostas: { orderBy: { createdAt: "asc" }, select: { id: true, autor: true, texto: true, createdAt: true } },
    },
  });
  if (!chamado) return [];

  return [
    {
      id: chamado.id,
      autor: chamado.abertoPeloSuporte ? ("MENUFACIL" as const) : ("DONO" as const),
      texto: chamado.mensagem,
      quando: chamado.createdAt,
    },
    ...chamado.respostas.map((r) => ({ id: r.id, autor: r.autor, texto: r.texto, quando: r.createdAt })),
  ];
}

/** escreve uma fala no chamado; devolve null quando o texto não dá uma mensagem */
export async function escreverNoChamado(ticketId: string, autor: "DONO" | "MENUFACIL", texto: string) {
  const limpo = texto.trim().slice(0, LIMITE);
  if (!limpo) return null;

  return db.supportMessage.create({
    data: { ticketId, autor, texto: limpo },
    select: { id: true, texto: true },
  });
}

/**
 * O MenuFácil puxando assunto.
 *
 * Nasce como chamado, porque é a mesma conversa e a mesma tela -- só que
 * a primeira fala é nossa. Fica ABERTO: quem abriu espera resposta.
 */
export async function abrirConversaDoSuporte(restaurantId: string, assunto: string, texto: string) {
  const limpo = texto.trim().slice(0, LIMITE);
  if (!limpo) return null;

  return db.supportTicket.create({
    data: {
      restaurantId,
      abertoPor: "Menu Fácil",
      abertoPeloSuporte: true,
      assunto,
      mensagem: limpo,
    },
    select: { id: true },
  });
}

/**
 * O que o dono ainda não leu.
 *
 * Alimenta o aviso no canto da tela de Pedidos e o número na barra
 * lateral. A chave muda a cada fala nova, que é o que faz o aviso subir
 * de novo em vez de ficar escondido atrás de um que já foi dispensado.
 */
export async function falasNaoLidas(restaurantId: string) {
  const novas = await db.supportMessage.findMany({
    where: { autor: "MENUFACIL", lidoEm: null, ticket: { restaurantId } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, texto: true, createdAt: true },
  });
  if (novas.length === 0) return null;

  return {
    chave: novas[0].id,
    texto: novas[0].texto,
    quantas: novas.length,
    desde: novas[novas.length - 1].createdAt,
  };
}

/** o dono abriu a tela de Suporte: o que estava esperando já foi lido */
export async function marcarLidasPeloDono(restaurantId: string) {
  await db.supportMessage.updateMany({
    where: { autor: "MENUFACIL", lidoEm: null, ticket: { restaurantId } },
    data: { lidoEm: new Date() },
  });
}

/** o admin abriu a tela de Suporte: o que o dono escreveu já foi lido */
export async function marcarLidasPeloSuporte(ticketId: string) {
  await db.supportMessage.updateMany({
    where: { ticketId, autor: "DONO", lidoEm: null },
    data: { lidoEm: new Date() },
  });
}
