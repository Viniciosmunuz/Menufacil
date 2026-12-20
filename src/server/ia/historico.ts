import { formatCents, TIME_ZONE } from "@/lib/format";

/**
 * O pedaço da conversa que a IA lê depois de um pedido enviado.
 *
 * Pedido dele em 20/12/2026, para gastar menos crédito: depois que o
 * pedido vai para o restaurante, a conversa de montar o pedido -- itens,
 * endereço, resumo, "sim" -- não serve mais para responder "já saiu?" ou
 * "esqueci de pedir a coca". Ela ia inteira em cada resposta, e cada
 * mensagem lida é paga.
 *
 * Fica só o que veio depois do pedido, mais uma linha com o que foi
 * pedido (ver `linhaDoPedidoEnviado`). O endereço não se perde: ele vem
 * do último pedido de entrega, por `oQueSabemosDoCliente`.
 */

type Lida = { papel: string; createdAt: Date };

/**
 * As mensagens depois do pedido, começando por uma do cliente.
 *
 * A fala pronta de "pedido anotado" e o Pix ficam de fora: começar a
 * conversa por uma fala dela não é aceito pela Anthropic, e a linha do
 * pedido já diz o mesmo. Se o recorte não deixar nenhuma fala do
 * cliente, fica a conversa inteira -- é melhor gastar do que errar.
 */
export function depoisDoPedido<T extends Lida>(lidas: T[], pedidoEm: Date | null): T[] {
  if (!pedidoEm) return lidas;
  const depois = lidas.filter((l) => l.createdAt.getTime() > pedidoEm.getTime());
  const primeira = depois.findIndex((l) => l.papel === "CLIENTE");
  return primeira === -1 ? lidas : depois.slice(primeira);
}

/** O que foi pedido, em uma linha para o contexto dela. */
export function linhaDoPedidoEnviado(p: {
  number: number;
  createdAt: Date;
  totalCents: number;
  type: "DELIVERY" | "PICKUP" | string;
  status: string;
  items: { quantity: number; productName: string; optionsText: string | null }[];
}) {
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(
    p.createdAt,
  );
  const itens = p.items
    .map((i) => `${i.quantity}x ${i.productName}${i.optionsText ? ` (${i.optionsText})` : ""}`)
    .join(", ");
  return (
    `Nesta conversa ele já fez o pedido #${p.number}, às ${hora}: ${itens}; ` +
    `${p.type === "DELIVERY" ? "entrega" : "retirada"}; total ${formatCents(p.totalCents)}; situação agora: ${p.status}.` +
    " A conversa de antes dele não está aqui. Para o andamento, use buscar_pedidos."
  );
}
