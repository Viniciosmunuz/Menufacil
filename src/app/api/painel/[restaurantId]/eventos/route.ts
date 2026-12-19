import { db } from "@/lib/db";
import { OPEN_ORDER_STATUSES } from "@/lib/labels";
import { requireRestaurantAccess } from "@/server/auth/dal";

// O retrato do painel: um resumo curtinho do que está aberto agora. A tela
// pergunta de tempos em tempos e, quando o resumo muda, se atualiza. É o
// que faz o pedido novo surgir no balcão sem ninguém recarregar nada.
//
// Até 15/11/2026 isto era um canal aberto (SSE): o servidor ficava de pé o
// tempo todo, consultando o banco a cada dois segundos, uma função viva por
// tela aberta. Com o balcão aberto o dia inteiro, isso sozinho estourou a
// memória da conta na Vercel -- e projeto estourado é cardápio fora do ar.
// A resposta simples custa um centésimo disso e a tela continua se
// atualizando sozinha; o que muda é a espera, de dois para dez segundos.

export const dynamic = "force-dynamic";
export const maxDuration = 15;

/**
 * Retrato do que importa: quantos pedidos abertos, quando mudaram, e o que
 * está esperando resposta na conversa. A última fala da Lia vem ao lado,
 * fora do retrato.
 *
 * A conversa entra aqui porque no 100% Delivery ela faz o papel que o
 * WhatsApp fazia: o cliente escreve "estou na portaria" e isso tem de
 * aparecer no balcão sem ninguém recarregar a tela. Sem a conversa no
 * retrato, a mensagem só surgiria no próximo pedido que mudasse de status.
 *
 * O pedido de mesa fica de fora. Ele nasce em preparo -- um status aberto
 * --, e sem este filtro cada lançamento de garçom tocava o sino do balcão e
 * entrava na conta de "pedidos esperando", como se alguém tivesse pedido
 * pelo link. Quem lançou foi o próprio restaurante, e a comanda já saiu na
 * cozinha: não há nada para avisar.
 */
async function retrato(restaurantId: string) {
  const [pedidos, conversas, chamados, falas] = await Promise.all([
    db.order.aggregate({
      where: { restaurantId, origin: { not: "SALAO" }, status: { in: [...OPEN_ORDER_STATUSES] } },
      _count: { _all: true },
      _max: { updatedAt: true, createdAt: true },
    }),
    db.chatConversation.aggregate({
      where: { restaurantId, order: { origin: { not: "SALAO" }, status: { in: [...OPEN_ORDER_STATUSES] } } },
      _sum: { restaurantUnread: true },
      _max: { lastMessageAt: true },
    }),
    /**
     * Quem a Lia mandou atender, nas últimas três horas.
     *
     * Entra no retrato pelo mesmo motivo da conversa: sem isto, o
     * cliente que pede para falar com uma pessoa só aparece no canto do
     * painel quando o próximo pedido mudar de status -- ou seja, nunca,
     * numa noite parada. Foi exatamente o que aconteceu no primeiro
     * teste: a Lia disse "vou chamar o vini" e a tela do balcão ficou
     * igual.
     *
     * Três horas é a mesma janela em que o aviso vale na tela: fora
     * dela o chamado não vira cartão, então mudar o retrato por causa
     * dele seria um refresh que não muda nada.
     */
    db.iaChamado.aggregate({
      where: { restaurantId, createdAt: { gte: new Date(Date.now() - 3 * 60 * 60 * 1000) } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    /**
     * A última fala nas conversas da Lia.
     *
     * Sai separada do retrato, e não dentro dele. De 25/11 a 19/12/2026
     * ela fazia parte do retrato, junto com a contagem das falas da última
     * hora e meia -- e cada mensagem de WhatsApp, e cada mensagem velha
     * saindo da janela, recarregava a tela de Pedidos inteira no servidor.
     * Numa noite de movimento isso era uma recarga a cada dez segundos, e
     * virou a maior parte da CPU da conta na Vercel.
     *
     * Agora quem escuta isto é só a faixa das conversas: quando a última
     * fala muda, ela busca a própria lista (`/faixa`), que é uma consulta
     * pequena, e a tela de Pedidos fica onde está.
     */
    // a janela só limita a consulta: o que interessa é a data mais nova
    db.iaMensagem.aggregate({
      where: { restaurantId, createdAt: { gte: new Date(Date.now() - 90 * 60 * 1000) } },
      _max: { createdAt: true },
    }),
  ]);
  const resumo = [
    pedidos._count._all,
    pedidos._max.createdAt?.getTime() ?? 0,
    pedidos._max.updatedAt?.getTime() ?? 0,
    conversas._sum.restaurantUnread ?? 0,
    conversas._max.lastMessageAt?.getTime() ?? 0,
    chamados._count._all,
    chamados._max.createdAt?.getTime() ?? 0,
  ].join(":");
  return { retrato: resumo, falas: String(falas._max.createdAt?.getTime() ?? 0) };
}

/**
 * O retrato da fila de impressão do salão, para o Menu Fácil PC.
 *
 * Muda quando entra pedido de mesa, quando alguém pede a via de novo ou
 * quando o garçom pede a conta: é o sinal para o programa buscar a fila na
 * hora, em vez de esperar a próxima volta. É o que faz a comanda sair logo
 * depois do Salvar no celular do garçom.
 */
async function retratoDaImpressao(restaurantId: string) {
  const desde = new Date(Date.now() - 12 * 60 * 60 * 1000);
  const [pedidos, contas] = await Promise.all([
    db.order.aggregate({
      where: { restaurantId, origin: "SALAO", createdAt: { gte: desde } },
      _count: { _all: true },
      _max: { createdAt: true },
      _sum: { printRuns: true },
    }),
    db.comanda.aggregate({ where: { restaurantId, contaPedidaAt: { gte: desde } }, _max: { contaPedidaAt: true } }),
  ]);
  return [
    pedidos._count._all,
    pedidos._max.createdAt?.getTime() ?? 0,
    pedidos._sum.printRuns ?? 0,
    contas._max.contaPedidaAt?.getTime() ?? 0,
  ].join(":");
}

export async function GET(request: Request, { params }: RouteContext<"/api/painel/[restaurantId]/eventos">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);

  // ?salao=1: o retrato da impressão do salão, e não o dos pedidos
  const doSalao = new URL(request.url).searchParams.get("salao") === "1";
  const corpo = doSalao ? { retrato: await retratoDaImpressao(restaurant.id) } : await retrato(restaurant.id);

  return new Response(JSON.stringify(corpo), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
