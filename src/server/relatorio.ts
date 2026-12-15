import "server-only";

import type { OrderType, PaymentMethod } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { fimDaCompetencia, horaDaCasa, inicioDaCompetencia, todayKey } from "@/lib/format";
import { EXCLUDE_UNPAID } from "@/lib/order-flow";

/**
 * O relatório do mês.
 *
 * A tela de Resumo já sabia dizer quanto entrou no mês, mas o resto dela
 * ignorava o mês escolhido: os produtos mais vendidos eram sempre os
 * últimos 30 dias, de modo que pedir outubro mostrava os campeões de
 * novembro. Aqui o mês manda em tudo.
 *
 * Tudo sai de UMA leitura dos pedidos do mês, e não de uma consulta por
 * número. São seis respostas da mesma lista -- dias, formas de pagamento,
 * entrega contra retirada, clientes, cancelados e o total --, e perguntar
 * seis vezes ao banco pela mesma coisa é o que derrubava a franquia da
 * Neon.
 *
 * Fala em venda, nunca em lucro: o MenuFácil sabe quanto entrou, não
 * quanto custou fazer.
 */

/**
 * O que conta como venda do mês.
 *
 * Mesma régua do resto do painel, e de propósito: o salão tem o caixa
 * dele, e o pedido do 100% Delivery que ficou esperando o Pix nunca
 * virou dinheiro. O cancelado entra nesta leitura e é separado depois --
 * ele não soma no faturamento, mas "quantos cancelaram" é a pergunta de
 * quem desconfia do próprio movimento.
 */
const DO_DELIVERY = { origin: { not: "SALAO" as const }, ...EXCLUDE_UNPAID };

export type DiaDoRelatorio = { key: string; pedidos: number; centavos: number };
/** uma hora cheia do dia, somando todos os dias do mês */
export type HoraDoRelatorio = { hora: number; pedidos: number; centavos: number };
export type ProdutoDoRelatorio = { nome: string; quantidade: number; centavos: number };
export type PagamentoDoRelatorio = { method: PaymentMethod; pedidos: number; centavos: number };

export type ClienteDoRelatorio = {
  id: string;
  nome: string;
  whatsapp: string;
  pedidos: number;
  centavos: number;
  jaPediaAntes: boolean;
};

export type RelatorioDoMes = {
  /** "2026-11" */
  competencia: string;
  pedidos: number;
  centavos: number;
  /** centavos por pedido; 0 num mês sem venda */
  ticketCentavos: number;
  /** o mesmo trio no mês anterior, para dizer se melhorou */
  anterior: { pedidos: number; centavos: number; ticketCentavos: number } | null;
  porDia: DiaDoRelatorio[];
  maisPedidos: DiaDoRelatorio | null;
  maisVendido: DiaDoRelatorio | null;
  /** as 24 horas do dia, sempre todas, inclusive as vazias */
  porHora: HoraDoRelatorio[];
  /** a hora de mais pedidos no mês; nula num mês sem venda */
  horaDePico: HoraDoRelatorio | null;
  produtos: ProdutoDoRelatorio[];
  pagamentos: PagamentoDoRelatorio[];
  /** quantos pedidos de cada tipo, para saber se vale pagar entregador */
  porTipo: { tipo: OrderType; pedidos: number; centavos: number }[];
  cancelados: { pedidos: number; centavos: number };
  clientes: {
    /** quantas pessoas diferentes pediram no mês */
    pessoas: number;
    /** destas, quantas já pediam antes do mês */
    voltaram: number;
    /** e quantas fizeram o primeiro pedido neste mês */
    novas: number;
    /** quantos PEDIDOS vieram de quem já pedia antes */
    pedidosDeQuemVoltou: number;
    /** os maiores do mês, por número de pedidos */
    maiores: ClienteDoRelatorio[];
  };
};

/** o mês anterior a "2026-01" é "2025-12" */
export function mesAntes(competencia: string) {
  const [ano, mes] = competencia.split("-").map(Number);
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, "0")}`;
}

/**
 * A janela do mês.
 *
 * O mês corrente não tem fim -- ele ainda está acontecendo --, mas a
 * janela fecha no dia 1 do mês seguinte do mesmo jeito: sem isso, pedir
 * outubro traria outubro, novembro e o que vier.
 */
function janela(competencia: string) {
  return { gte: inicioDaCompetencia(competencia), lt: fimDaCompetencia(competencia) };
}

/** o dia do pedido no fuso da casa, "2026-11-23" */
const diaDe = (quando: Date) => todayKey(quando);

type PedidoLido = {
  createdAt: Date;
  totalCents: number;
  paymentMethod: PaymentMethod;
  type: OrderType;
  status: string;
  customerId: string;
};

/** as contas que saem da lista de pedidos, sem tocar no banco de novo */
function contar(pedidos: PedidoLido[]) {
  const valem = pedidos.filter((p) => p.status !== "CANCELED");
  const cancelados = pedidos.filter((p) => p.status === "CANCELED");

  const porDia = new Map<string, DiaDoRelatorio>();
  // as 24 nascem zeradas: a hora sem pedido é informação, e um gráfico
  // que pula das 18h para as 20h faz o dono achar que está lendo errado
  const porHora: HoraDoRelatorio[] = Array.from({ length: 24 }, (_, hora) => ({ hora, pedidos: 0, centavos: 0 }));
  const pagamentos = new Map<PaymentMethod, PagamentoDoRelatorio>();
  const tipos = new Map<OrderType, { tipo: OrderType; pedidos: number; centavos: number }>();
  const porCliente = new Map<string, { pedidos: number; centavos: number }>();

  for (const p of valem) {
    const key = diaDe(p.createdAt);
    const dia = porDia.get(key) ?? { key, pedidos: 0, centavos: 0 };
    dia.pedidos += 1;
    dia.centavos += p.totalCents;
    porDia.set(key, dia);

    const h = porHora[horaDaCasa(p.createdAt)];
    h.pedidos += 1;
    h.centavos += p.totalCents;

    const pg = pagamentos.get(p.paymentMethod) ?? { method: p.paymentMethod, pedidos: 0, centavos: 0 };
    pg.pedidos += 1;
    pg.centavos += p.totalCents;
    pagamentos.set(p.paymentMethod, pg);

    const t = tipos.get(p.type) ?? { tipo: p.type, pedidos: 0, centavos: 0 };
    t.pedidos += 1;
    t.centavos += p.totalCents;
    tipos.set(p.type, t);

    const c = porCliente.get(p.customerId) ?? { pedidos: 0, centavos: 0 };
    c.pedidos += 1;
    c.centavos += p.totalCents;
    porCliente.set(p.customerId, c);
  }

  const dias = [...porDia.values()].sort((a, b) => a.key.localeCompare(b.key));
  const centavos = valem.reduce((s, p) => s + p.totalCents, 0);

  return {
    pedidos: valem.length,
    centavos,
    ticketCentavos: valem.length > 0 ? Math.round(centavos / valem.length) : 0,
    porDia: dias,
    // "que dia saiu mais?" e "que dia mais vendeu?" são perguntas
    // diferentes, e às vezes a resposta é o mesmo dia: o dia de muito
    // pedido pequeno pede entregador, o de pedido grande pede cozinha
    maisPedidos: dias.reduce<DiaDoRelatorio | null>((m, d) => (m === null || d.pedidos > m.pedidos ? d : m), null),
    maisVendido: dias.reduce<DiaDoRelatorio | null>((m, d) => (m === null || d.centavos > m.centavos ? d : m), null),
    porHora,
    // empate fica com a hora mais cedo, que é a que começa o movimento
    horaDePico: valem.length > 0 ? porHora.reduce((m, h) => (h.pedidos > m.pedidos ? h : m)) : null,
    pagamentos: [...pagamentos.values()].sort((a, b) => b.centavos - a.centavos),
    porTipo: [...tipos.values()].sort((a, b) => b.pedidos - a.pedidos),
    cancelados: { pedidos: cancelados.length, centavos: cancelados.reduce((s, p) => s + p.totalCents, 0) },
    porCliente,
  };
}

export async function relatorioDoMes(restaurantId: string, competencia: string, limiteDeClientes = 8): Promise<RelatorioDoMes> {
  const doMes = { restaurantId, ...DO_DELIVERY };
  const quando = janela(competencia);
  const antes = janela(mesAntes(competencia));

  const campos = {
    createdAt: true,
    totalCents: true,
    paymentMethod: true,
    type: true,
    status: true,
    customerId: true,
  } as const;

  const [pedidos, pedidosAntes, produtos] = await Promise.all([
    db.order.findMany({ where: { ...doMes, createdAt: quando }, select: campos }),
    db.order.findMany({ where: { ...doMes, createdAt: antes }, select: campos }),
    db.orderItem.groupBy({
      by: ["productName"],
      where: { order: { ...doMes, status: { not: "CANCELED" }, createdAt: quando } },
      _sum: { quantity: true, totalCents: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 20,
    }),
  ]);

  const mes = contar(pedidos);
  const anterior = contar(pedidosAntes);

  /**
   * Quem já pedia antes deste mês.
   *
   * Olhado fora da janela, e não dentro: quem fez o primeiro pedido
   * ontem é cliente novo, e isso é uma notícia diferente de um cliente
   * de um ano que voltou. É a mesma régua do cartão da tela de Início.
   */
  const ids = [...mes.porCliente.keys()];
  const [pessoas, antigos] = await Promise.all([
    ids.length > 0
      ? db.customer.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, whatsapp: true } })
      : Promise.resolve([]),
    ids.length > 0
      ? db.order.groupBy({
          by: ["customerId"],
          where: { ...doMes, status: { not: "CANCELED" }, customerId: { in: ids }, createdAt: { lt: quando.gte } },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const nomes = new Map(pessoas.map((p) => [p.id, p]));
  const jaPedia = new Set(antigos.map((a) => a.customerId));

  const maiores = [...mes.porCliente.entries()]
    .map(([id, c]) => ({
      id,
      nome: nomes.get(id)?.name ?? "Cliente",
      whatsapp: nomes.get(id)?.whatsapp ?? "",
      pedidos: c.pedidos,
      centavos: c.centavos,
      jaPediaAntes: jaPedia.has(id),
    }))
    // empate em pedidos desempata por quanto gastou
    .sort((a, b) => b.pedidos - a.pedidos || b.centavos - a.centavos);

  return {
    competencia,
    pedidos: mes.pedidos,
    centavos: mes.centavos,
    ticketCentavos: mes.ticketCentavos,
    // mês sem nenhum pedido antes não vira "-100%": vira nada, porque não
    // havia o que comparar
    anterior:
      anterior.pedidos > 0
        ? { pedidos: anterior.pedidos, centavos: anterior.centavos, ticketCentavos: anterior.ticketCentavos }
        : null,
    porDia: mes.porDia,
    maisPedidos: mes.maisPedidos,
    maisVendido: mes.maisVendido,
    porHora: mes.porHora,
    horaDePico: mes.horaDePico,
    produtos: produtos.map((p) => ({
      nome: p.productName,
      quantidade: p._sum.quantity ?? 0,
      centavos: p._sum.totalCents ?? 0,
    })),
    pagamentos: mes.pagamentos,
    porTipo: mes.porTipo,
    cancelados: mes.cancelados,
    clientes: {
      pessoas: maiores.length,
      voltaram: maiores.filter((c) => c.jaPediaAntes).length,
      novas: maiores.filter((c) => !c.jaPediaAntes).length,
      pedidosDeQuemVoltou: maiores.reduce((s, c) => (c.jaPediaAntes ? s + c.pedidos : s), 0),
      maiores: maiores.slice(0, limiteDeClientes),
    },
  };
}
