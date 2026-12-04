"use server";

import { refresh } from "next/cache";

import { db } from "@/lib/db";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth/dal";
import { avisarRecadoDoMenuFacil } from "@/server/push/avisos";
import { abrirConversaDoSuporte, escreverNoChamado } from "@/server/suporte/conversa";

// Fechar um chamado.
//
// Quem resolve é o atendimento, no WhatsApp; aqui só se marca que acabou,
// para a lista mostrar quem ainda está esperando. Reabrir é o dono mandar
// outro -- um chamado fechado por engano custa menos que um aberto para
// sempre.

export async function resolverChamado(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");

  const { count } = await db.supportTicket.updateMany({
    where: { id, status: "ABERTO" },
    data: { status: "RESOLVIDO", resolvedAt: new Date() },
  });
  if (count === 0) return;

  await audit({ actorUserId: admin.id, action: "suporte.resolvido", details: { id } });
  refresh();
}

// Responder, e puxar assunto.
//
// O suporte sempre respondeu pelo WhatsApp, e continua podendo: o botão
// do número está ali do lado. O que não existia era escrever para dentro
// do painel dele -- o que serve para o que não é urgente, para o que
// precisa ficar escrito, e para quando não se tem o celular à mão.
//
// O recado chega lá de dois jeitos: o aviso no canto da tela de Pedidos,
// para quem está com o painel aberto, e o push, para quem não está.

export async function responderChamado(formData: FormData) {
  const admin = await requireAdmin();

  const ticketId = String(formData.get("ticketId") ?? "");
  const texto = String(formData.get("texto") ?? "").trim();
  if (!texto) return;

  const chamado = await db.supportTicket.findUnique({ where: { id: ticketId }, select: { restaurantId: true } });
  if (!chamado) return;

  const fala = await escreverNoChamado(ticketId, "MENUFACIL", texto);
  if (!fala) return;

  // Push depois de gravar, e sem derrubar nada.
  //
  // O recado já está escrito: se o aviso falhar -- aparelho desligado,
  // ninguém autorizou --, ele continua lá na tela de Suporte.
  await avisarRecadoDoMenuFacil({ restaurantId: chamado.restaurantId, texto: fala.texto }).catch((erro) =>
    console.error("[suporte] falha ao avisar o recado:", erro),
  );

  await audit({ actorUserId: admin.id, action: "suporte.resposta", details: { ticketId } });
  refresh();
}

export async function puxarAssunto(formData: FormData) {
  const admin = await requireAdmin();

  const restaurantId = String(formData.get("restaurantId") ?? "");
  const assunto = String(formData.get("assunto") ?? "").trim() || "Menu Fácil";
  const texto = String(formData.get("texto") ?? "").trim();
  if (!restaurantId || !texto) return;

  const chamado = await abrirConversaDoSuporte(restaurantId, assunto.slice(0, 40), texto);
  if (!chamado) return;

  await avisarRecadoDoMenuFacil({ restaurantId, texto }).catch((erro) =>
    console.error("[suporte] falha ao avisar o recado:", erro),
  );

  await audit({ actorUserId: admin.id, action: "suporte.conversa", details: { restaurantId, assunto } });
  refresh();
}
