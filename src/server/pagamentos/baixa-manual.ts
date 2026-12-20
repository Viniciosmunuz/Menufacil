import "server-only";

import { db } from "@/lib/db";
import { PAGAMENTO_EM_ABERTO, podeMarcarComoPago } from "@/lib/baixa-manual";
import { audit } from "@/server/audit";
import { avisarClienteDoPagamento } from "@/server/ia/avisar-cliente";

// O atendente dá baixa no Pix de um pedido do 100% Delivery (da Lia ou do cardápio) que o cliente pagou por
// fora. A regra de quem pode está em @/lib/baixa-manual.
//
// Termina no mesmo lugar do Pix que cai pelo Mercado Pago: pagamento
// CONFIRMED, pedido em PAID e o cliente avisado na conversa. A partir daí
// o pedido entra na fila da impressora e toca o sino como qualquer pedido
// pago, e o balcão aceita do jeito de sempre.
//
// A diferença está no `provider`, que vira MANUAL: o dinheiro não passou
// pelo Mercado Pago, e o relatório de repasses conta só o que passou. Com
// isso o webhook também larga o pedido -- se o QR antigo ainda for pago
// depois, ele acha o pagamento já confirmado e não faz nada.

export type ResultadoDaBaixa = { ok: true } | { ok: false; erro: string };

export async function marcarPixComoPagoNaMao(params: {
  orderId: string;
  restaurantId: string;
  actor: { userId: string; note: string };
}): Promise<ResultadoDaBaixa> {
  const { orderId, restaurantId, actor } = params;

  const pedido = await db.order.findFirst({
    where: { id: orderId, restaurantId },
    select: {
      id: true,
      number: true,
      status: true,
      paymentMethod: true,
      origin: true,
      feitoPelaIa: true,
      payment: { select: { id: true, status: true } },
    },
  });
  if (!pedido) return { ok: false, erro: "Pedido não encontrado." };
  if (!podeMarcarComoPago(pedido) || !pedido.payment) {
    return { ok: false, erro: "Este pedido não está esperando o Pix. Atualize a página." };
  }
  const pagamento = pedido.payment;

  const agora = new Date();
  const virou = await db.$transaction(async (tx) => {
    // a trava é a mesma da confirmação do Mercado Pago: só vira quem ainda
    // está em aberto, então dois toques ao mesmo tempo -- ou o toque e o
    // webhook -- não confirmam duas vezes
    const { count } = await tx.payment.updateMany({
      where: { id: pagamento.id, status: { in: PAGAMENTO_EM_ABERTO } },
      data: {
        status: "CONFIRMED",
        provider: "MANUAL",
        confirmedAt: agora,
        lastEvent: { baixa_manual: true, por: actor.userId, em: agora.toISOString(), antes: pagamento.status },
      },
    });
    if (count === 0) return false;

    const mudou = await tx.order.updateMany({ where: { id: pedido.id, status: "AWAITING_PAYMENT" }, data: { status: "PAID" } });
    if (mudou.count === 0) throw new PedidoMudou();
    await tx.orderStatusEvent.create({
      data: { orderId: pedido.id, status: "PAID", note: "Pagamento marcado como pago no painel (Pix por fora)", changedByUserId: actor.userId },
    });
    return true;
  }).catch((erro) => {
    if (erro instanceof PedidoMudou) return false;
    throw erro;
  });
  if (!virou) return { ok: false, erro: "O pedido mudou enquanto você olhava. Atualize a página." };

  await audit({
    actorUserId: actor.userId,
    restaurantId,
    action: "order.payment.manual",
    details: { number: pedido.number, antes: pagamento.status, nota: actor.note },
  });

  // o mesmo recado que sai quando o Pix cai: quem pagou fica sabendo
  await avisarClienteDoPagamento(pedido.id).catch((erro) =>
    console.error("[baixa manual] falha ao avisar o cliente do pagamento:", erro),
  );

  return { ok: true };
}

/** o pedido saiu de "aguardando pagamento" entre a leitura e a baixa: desfaz tudo */
class PedidoMudou extends Error {}
