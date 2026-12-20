import type { OrderStatus, OrderType } from "@/generated/prisma/enums";

// As três partes da lista "Em andamento" do painel de pedidos.
//
// Em cima, o que a cozinha e o balcão ainda têm de fazer. No meio, o que já
// saiu com o entregador. Embaixo, a retirada que já está pronta e só espera
// o cliente chegar no balcão. Pedido de retirada ainda em preparo fica em
// cima, com os outros: enquanto a comida não está pronta, ele é trabalho da
// cozinha como qualquer entrega.

export type SecaoDaLista = "preparo" | "rota" | "retirada";

const ORDEM: Record<SecaoDaLista, number> = { preparo: 0, rota: 1, retirada: 2 };

export function secaoDoPedido(p: { status: OrderStatus; type: OrderType }): SecaoDaLista {
  if (p.status === "OUT_FOR_DELIVERY") return "rota";
  if (p.status === "READY" && p.type === "PICKUP") return "retirada";
  return "preparo";
}

/**
 * A lista na ordem das seções, sem mexer na ordem de dentro de cada uma.
 * O `sort` do JavaScript é estável: quem chegou antes continua antes.
 */
export function ordenarPorSecao<T extends { status: OrderStatus; type: OrderType }>(pedidos: T[]): T[] {
  return [...pedidos].sort((a, b) => ORDEM[secaoDoPedido(a)] - ORDEM[secaoDoPedido(b)]);
}

/**
 * O pedido abre uma seção nova: é o primeiro da lista nela. É onde entra a
 * linha fina com o nome da seção. A de preparo não tem linha -- é o começo
 * da lista, e o nome dela seria um título em cima do que já está à vista.
 */
export function abreSecao<T extends { status: OrderStatus; type: OrderType }>(
  pedidos: T[],
  i: number,
): Exclude<SecaoDaLista, "preparo"> | null {
  const secao = secaoDoPedido(pedidos[i]);
  if (secao === "preparo") return null;
  return i > 0 && secaoDoPedido(pedidos[i - 1]) === secao ? null : secao;
}

/** quantos pedidos a seção tem, para o número ao lado do nome dela */
export function contarSecao<T extends { status: OrderStatus; type: OrderType }>(pedidos: T[], secao: SecaoDaLista): number {
  return pedidos.filter((p) => secaoDoPedido(p) === secao).length;
}
