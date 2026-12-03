import "server-only";

import { unstable_cache } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, OrderType, PaymentMethod } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { TIME_ZONE, fimDaCompetencia, inicioDaCompetencia, startOfDaysAgo, startOfToday, todayKey, weekdayShort } from "@/lib/format";
import { inicioDaOperacao } from "@/lib/opening-hours";
import { OPEN_ORDER_STATUSES } from "@/lib/labels";
import { EXCLUDE_UNPAID } from "@/lib/order-flow";

// Números das telas de visão geral.
//
// O agrupamento por dia é feito aqui, em memória, e não no banco: a coluna
// guarda o instante em UTC, e no fuso de Manaus um pedido das 21h de
// sábado cairia no domingo se o banco cortasse o dia sozinho. São poucos
// pedidos numa semana, então buscar e contar aqui sai barato e certo.

/**
 * Só o delivery.
 *
 * O pedido da mesa usa o mesmo Order -- é o que fez o salão não virar um
 * segundo sistema --, mas ele não pertence a esta tela. Aqui se olha o
 * movimento do link: quantos pedidos entraram, quanto tempo levaram da
 * aceitação à entrega, quem está esperando. Uma mesa não é aceita nem
 * entregue, e somá-la fazia o faturamento do dia e o ticket médio
 * misturarem dois negócios que o dono conta separados.
 *
 * O salão tem os números dele, no caixa do próprio salão.
 *
 * Fica junto de VALE, e não no `where` de cada tela, para que a próxima
 * conta a ser escrita já nasça certa: foi espalhado assim que a aba
 * Pedidos esqueceu uma consulta.
 */
const SO_DELIVERY = { origin: { not: "SALAO" } } satisfies Prisma.OrderWhereInput;

/** pedido que conta como venda: cancelado não entra em nada */
const VALE = { ...SO_DELIVERY, status: { not: "CANCELED" } } satisfies Prisma.OrderWhereInput;

export type DiaDaSemana = { key: string; label: string; pedidos: number; centavos: number; hoje: boolean };

export async function semanaDePedidos(escopo: Prisma.OrderWhereInput = {}): Promise<DiaDaSemana[]> {
  const pedidos = await db.order.findMany({
    where: { ...escopo, ...VALE, createdAt: { gte: startOfDaysAgo(6) } },
    select: { createdAt: true, totalCents: true },
  });

  const inicioDeHoje = startOfToday().getTime();
  const dias: DiaDaSemana[] = Array.from({ length: 7 }, (_, i) => {
    const data = new Date(inicioDeHoje - (6 - i) * 24 * 60 * 60 * 1000);
    return { key: todayKey(data), label: weekdayShort(data), pedidos: 0, centavos: 0, hoje: i === 6 };
  });

  const porDia = new Map(dias.map((d) => [d.key, d]));
  for (const p of pedidos) {
    const dia = porDia.get(todayKey(p.createdAt));
    if (!dia) continue;
    dia.pedidos += 1;
    dia.centavos += p.totalCents;
  }
  return dias;
}

export type Comparacao = { hoje: number; ontem: number; centavosHoje: number; centavosOntem: number };

/**
 * Hoje contra ontem **até a mesma hora**.
 *
 * Um número sozinho não diz se o dia está bom. Mas comparar a manhã de
 * hoje com o dia inteiro de ontem também não: às 9h o painel diria "-100%"
 * todo santo dia, o que é verdade e não serve para nada. Cortando ontem no
 * mesmo relógio, "+50%" quer dizer mesmo que hoje está melhor.
 */
export async function hojeContraOntem(escopo: Prisma.OrderWhereInput = {}): Promise<Comparacao> {
  const agora = new Date();
  const inicioDeHoje = startOfToday(agora);
  const inicioDeOntem = startOfDaysAgo(1, agora);
  const mesmaHoraOntem = new Date(inicioDeOntem.getTime() + (agora.getTime() - inicioDeHoje.getTime()));

  const [hoje, ontem] = await Promise.all([
    db.order.aggregate({ _count: { _all: true }, _sum: { totalCents: true }, where: { ...escopo, ...VALE, createdAt: { gte: inicioDeHoje } } }),
    db.order.aggregate({
      _count: { _all: true },
      _sum: { totalCents: true },
      where: { ...escopo, ...VALE, createdAt: { gte: inicioDeOntem, lt: mesmaHoraOntem } },
    }),
  ]);

  return {
    hoje: hoje._count._all,
    ontem: ontem._count._all,
    centavosHoje: hoje._sum.totalCents ?? 0,
    centavosOntem: ontem._sum.totalCents ?? 0,
  };
}

/**
 * De quanto cresceu, em porcento. Devolve null quando não dá para comparar:
 * sem base ontem, "subiu 100%" com um pedido só engana mais do que informa.
 */
export function variacao(hoje: number, ontem: number) {
  if (ontem === 0) return null;
  return Math.round(((hoje - ontem) / ontem) * 100);
}

export type FilaDeEspera = {
  quantos: number;
  /** o que espera há mais tempo, com os minutos já contados */
  maisAntigo: { number: number; minutos: number } | null;
};

/**
 * Os pedidos parados esperando alguém no balcão, e há quanto tempo.
 *
 * Os minutos são contados aqui e não na tela porque ler o relógio durante
 * o desenho de um componente é impuro -- e porque é a mesma razão de
 * `hojeContraOntem` viver neste arquivo: hora é dado, e dado se busca antes
 * de desenhar.
 *
 * O pedido do 100% Delivery que parou na tela do Pix fica de fora, pelo
 * mesmo motivo de sempre: carrinho abandonado não é fila.
 */
export async function filaDeEspera(escopo: Prisma.OrderWhereInput = {}): Promise<FilaDeEspera> {
  const where = { ...escopo, ...SO_DELIVERY, status: { in: [...OPEN_ORDER_STATUSES] }, ...EXCLUDE_UNPAID };
  const [quantos, maisAntigo] = await Promise.all([
    db.order.count({ where }),
    db.order.findFirst({ where, orderBy: { createdAt: "asc" }, select: { number: true, createdAt: true } }),
  ]);

  return {
    quantos,
    maisAntigo: maisAntigo
      ? { number: maisAntigo.number, minutos: Math.max(0, Math.floor((Date.now() - maisAntigo.createdAt.getTime()) / 60000)) }
      : null,
  };
}

export type LinhaDoFechamento = {
  method: PaymentMethod;
  /** onde o dinheiro está: já na conta, em mãos, ou ainda por confirmar */
  onde: "na-conta" | "em-maos" | "a-confirmar";
  pedidos: number;
  centavos: number;
};

export type Fechamento = { linhas: LinhaDoFechamento[]; totalCentavos: number; totalPedidos: number };

/**
 * O caixa da noite, separado por onde o dinheiro está.
 *
 * "Vendido hoje" é um número só, e no fim da noite ele não fecha nada: no
 * 100% Delivery o Pix já caiu na conta do Mercado Pago, o dinheiro voltou
 * na mão do entregador e o cartão passou na maquininha. São três lugares
 * diferentes, e quem vai conferir precisa saber quanto tem em cada um.
 *
 * Pedido cancelado não entra, e o que ainda espera o Pix também não --
 * ninguém fecha caixa com venda que talvez não aconteça.
 *
 * A janela é o turno, não o dia do calendário. O Papaléguas fecha às 00:00,
 * e quem for conferir o caixa às 00:30 -- que é a hora em que se confere
 * caixa -- cairia num "hoje" recém-nascido, com a noite inteira do outro
 * lado da meia-noite e a tela mostrando zero.
 */
export async function fechamentoDoDia(
  escopo: Prisma.OrderWhereInput = {},
  horarios: { weekday: number; opensAt: string; closesAt: string; closed: boolean }[] = [],
): Promise<Fechamento> {
  const pedidos = await db.order.findMany({
    // os dois status num `notIn` só: espalhar VALE aqui e pôr outro `status`
    // ao lado apagaria o primeiro, e o cancelado voltaria para a conta do
    // caixa sem ninguém perceber
    where: { ...escopo, ...SO_DELIVERY, status: { notIn: ["CANCELED", "AWAITING_PAYMENT"] }, createdAt: { gte: inicioDaOperacao(horarios) } },
    select: { totalCents: true, paymentMethod: true, payment: { select: { status: true } } },
  });

  const porChave = new Map<string, LinhaDoFechamento>();
  for (const p of pedidos) {
    // o Pix só está na conta quando alguém confirmou: o Mercado Pago no
    // 100% Delivery, ou o próprio restaurante no fluxo do WhatsApp
    const onde: LinhaDoFechamento["onde"] =
      p.paymentMethod === "PIX" ? (p.payment?.status === "CONFIRMED" ? "na-conta" : "a-confirmar") : "em-maos";
    const chave = `${p.paymentMethod}:${onde}`;
    const linha = porChave.get(chave) ?? { method: p.paymentMethod, onde, pedidos: 0, centavos: 0 };
    linha.pedidos += 1;
    linha.centavos += p.totalCents;
    porChave.set(chave, linha);
  }

  const linhas = [...porChave.values()].sort((a, b) => b.centavos - a.centavos);
  return {
    linhas,
    totalCentavos: linhas.reduce((s, l) => s + l.centavos, 0),
    totalPedidos: linhas.reduce((s, l) => s + l.pedidos, 0),
  };
}

export type ClienteDoMes = {
  id: string;
  nome: string;
  whatsapp: string;
  pedidos: number;
  centavos: number;
  /** já pedia antes deste mês: é o que separa fregês de cliente novo */
  jaPediaAntes: boolean;
};

export type QuemMaisPede = {
  clientes: ClienteDoMes[];
  /** quantos pedidos do mês vieram de quem já tinha pedido antes */
  deQuemVoltou: number;
  totalDePedidos: number;
};

/**
 * Quem sustenta o restaurante neste mês.
 *
 * O painel sabia dizer quais PRATOS mais saem, e não sabia dizer quem os
 * compra. Para um restaurante de bairro essa é a informação que fica de
 * fora de todo sistema e que o dono tem na cabeça pela metade: quem é o
 * cliente de toda semana, quem sumiu, quem acabou de chegar.
 *
 * Vem com o WhatsApp porque é assim que esse dono fala com o cliente dele --
 * agradecer, avisar de uma promoção, perguntar por que sumiu. O número já
 * estava em cada pedido; o que faltava era juntar.
 *
 * "Já pedia antes" é olhado fora da janela do mês: quem fez o primeiro
 * pedido ontem é cliente novo, e isso é uma notícia diferente de um cliente
 * de um ano que voltou.
 */
export async function quemMaisPede(restaurantId: string, desde: Date, limite = 5): Promise<QuemMaisPede> {
  const doMes = await db.order.groupBy({
    by: ["customerId"],
    where: { restaurantId, ...VALE, createdAt: { gte: desde } },
    _count: { _all: true },
    _sum: { totalCents: true },
    orderBy: { _count: { customerId: "desc" } },
  });
  if (doMes.length === 0) return { clientes: [], deQuemVoltou: 0, totalDePedidos: 0 };

  const ids = doMes.map((c) => c.customerId);
  const [pessoas, antigos] = await Promise.all([
    db.customer.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, whatsapp: true } }),
    // quem já havia pedido NESTE restaurante antes da janela
    db.order.groupBy({
      by: ["customerId"],
      where: { restaurantId, ...VALE, customerId: { in: ids }, createdAt: { lt: desde } },
      _count: { _all: true },
    }),
  ]);

  const nomes = new Map(pessoas.map((p) => [p.id, p]));
  const jaPedia = new Set(antigos.map((a) => a.customerId));

  const clientes = doMes
    .map((c) => ({
      id: c.customerId,
      nome: nomes.get(c.customerId)?.name ?? "Cliente",
      whatsapp: nomes.get(c.customerId)?.whatsapp ?? "",
      pedidos: c._count._all,
      centavos: c._sum.totalCents ?? 0,
      jaPediaAntes: jaPedia.has(c.customerId),
    }))
    // empate em pedidos desempata por quanto gastou
    .sort((a, b) => b.pedidos - a.pedidos || b.centavos - a.centavos);

  return {
    clientes: clientes.slice(0, limite),
    deQuemVoltou: clientes.reduce((s, c) => (c.jaPediaAntes ? s + c.pedidos : s), 0),
    totalDePedidos: clientes.reduce((s, c) => s + c.pedidos, 0),
  };
}

export type Etapa = { minutos: number; pedidos: number };

/** as quatro medidas de um conjunto de pedidos */
export type Etapas = {
  /** do pedido pago até alguém no balcão aceitar */
  aceite: Etapa | null;
  /** do aceite até o prato sair (ou ficar pronto, na retirada) */
  cozinha: Etapa | null;
  /** do entregador sair até o cliente receber */
  entrega: Etapa | null;
  /** o caminho inteiro, do pedido pago à entrega */
  total: Etapa | null;
};

export type TemposDoAtendimento = Etapas & {
  /**
   * As mesmas medidas nos pedidos ANTERIORES a estes -- a régua.
   *
   * Vinte e seis minutos de cozinha não dizem nada sozinhos: é bom numa
   * casa e péssimo em outra. Dizem tudo ao lado do que aquela casa costuma
   * fazer, e é só aí que o número vira motivo para ir até a cozinha no meio
   * do serviço. Vem null quando não há passado suficiente para comparar.
   */
  normal: Etapas | null;
  /** quantos pedidos concluídos entraram na conta de agora */
  base: number;
  /**
   * A mediana de cada um dos últimos sete dias, para a linha do indicador.
   *
   * Medida de verdade, dia a dia, do mesmo conjunto de pedidos que o resto
   * desta função já carregou -- não custa consulta nova. O dia sem medida
   * suficiente vem null e a linha simplesmente pula por cima dele, em vez
   * de desenhar um zero que não aconteceu.
   */
  serie: { cozinha: (number | null)[]; entrega: (number | null)[] };
};

/** menos que isto é anedota, não média: dois pedidos ruins viram "o normal" */
const MINIMO_PARA_MEDIR = 5;

/**
 * Quantos pedidos contam como "agora".
 *
 * Quinze, e não o mês inteiro, porque a pergunta que importa no serviço
 * não é "quanto a cozinha leva em média" -- é "quanto ela está levando
 * agora". A média de trinta dias dilui a noite ruim de hoje em trinta
 * noites boas e devolve um número que não serve para decidir nada.
 */
const QUANTOS_PEDIDOS = 15;

/**
 * Teto da consulta.
 *
 * Os quinze primeiros são o agora; o resto, até aqui, é a régua. Sem teto a
 * consulta cresceria junto com o restaurante e a tela de Início ficaria
 * mais lenta a cada mês que passasse.
 */
const TETO_DA_REGUA = 200;

/**
 * A mediana, não a média.
 *
 * Um pedido esquecido aberto a noite toda não é o atendimento normal do
 * restaurante, mas estraga qualquer média: seis pedidos de 20 minutos e um
 * de oito horas dão "média de 1h08", que não aconteceu nenhuma vez. A
 * mediana responde a pergunta certa -- quanto leva um pedido comum.
 */
function mediana(valores: number[]) {
  if (valores.length === 0) return null;
  const ordem = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordem.length / 2);
  return ordem.length % 2 ? ordem[meio] : Math.round((ordem[meio - 1] + ordem[meio]) / 2);
}

const etapa = (valores: number[]): Etapa | null => {
  const m = valores.length >= MINIMO_PARA_MEDIR ? mediana(valores) : null;
  return m === null ? null : { minutos: m, pedidos: valores.length };
};

/**
 * O mínimo para um ponto da linha do indicador.
 *
 * Mais baixo que o das etapas de propósito: ali o número vira decisão -- ir
 * até a cozinha no meio do serviço --, e cinco pedidos é o mínimo para isso
 * não ser anedota. Aqui é só o desenho do ritmo da semana, e exigir cinco
 * por dia deixaria a linha vazia em casa que faz dez pedidos por dia.
 */
const MINIMO_DA_LINHA = 2;

type PedidoMedido = {
  createdAt: Date;
  type: OrderType;
  statusEvents: { status: OrderStatus; createdAt: Date }[];
};

/** as quatro medidas de uma lista de pedidos já concluídos */
function medir(pedidos: PedidoMedido[]): Etapas {
  const aceites: number[] = [];
  const cozinhas: number[] = [];
  const entregas: number[] = [];
  const totais: number[] = [];

  for (const p of pedidos) {
    // o primeiro de cada status: reabrir um pedido não deve reescrever a
    // hora em que ele foi aceito pela primeira vez
    const quando = (...status: OrderStatus[]) => p.statusEvents.find((e) => status.includes(e.status))?.createdAt ?? null;

    const pago = quando("PAID", "PAYMENT_SENT") ?? p.createdAt;
    const aceito = quando("CONFIRMED", "PREPARING");
    const saiu = p.type === "DELIVERY" ? quando("OUT_FOR_DELIVERY") : quando("READY");
    const fim = quando("COMPLETED");

    // minutos entre dois instantes, ou nada quando falta um deles ou quando
    // a conta sai negativa -- pedido antigo pode ter evento fora de ordem
    const entre = (de: Date | null, ate: Date | null) => {
      if (!de || !ate) return null;
      const min = Math.round((ate.getTime() - de.getTime()) / 60000);
      return min >= 0 ? min : null;
    };

    const guarda = (lista: number[], valor: number | null) => {
      if (valor !== null) lista.push(valor);
    };

    guarda(aceites, entre(pago, aceito));
    guarda(cozinhas, entre(aceito, saiu));
    if (p.type === "DELIVERY") guarda(entregas, entre(saiu, fim));
    guarda(totais, entre(pago, fim));
  }

  return { aceite: etapa(aceites), cozinha: etapa(cozinhas), entrega: etapa(entregas), total: etapa(totais) };
}

/** a mediana crua do dia, quando ela não chega ao mínimo de medir() */
function pontoSolto(pedidos: PedidoMedido[], qual: "cozinha" | "entrega"): number | null {
  const minutos: number[] = [];
  for (const p of pedidos) {
    const quando = (...status: OrderStatus[]) => p.statusEvents.find((e) => status.includes(e.status))?.createdAt ?? null;
    const aceito = quando("CONFIRMED", "PREPARING");
    const saiu = p.type === "DELIVERY" ? quando("OUT_FOR_DELIVERY") : quando("READY");
    const fim = quando("COMPLETED");
    const de = qual === "cozinha" ? aceito : saiu;
    const ate = qual === "cozinha" ? saiu : fim;
    if (qual === "entrega" && p.type !== "DELIVERY") continue;
    if (!de || !ate) continue;
    const m = Math.round((ate.getTime() - de.getTime()) / 60000);
    if (m >= 0) minutos.push(m);
  }
  return minutos.length >= MINIMO_DA_LINHA ? mediana(minutos) : null;
}

/**
 * Quanto tempo o atendimento está levando, etapa por etapa, e como isso se
 * compara com o que esta casa costuma fazer.
 *
 * Cada mudança de status já era carimbada com a hora desde sempre, e nunca
 * ninguém leu. Era o dado mais valioso parado no banco: ele responde a
 * pergunta que o cliente faz em todo pedido -- "quanto tempo demora?" --,
 * que até hoje o restaurante respondia por chute.
 *
 * O relógio começa quando o pedido está pago, não quando nasce. No 100%
 * Delivery o pedido existe desde que o cliente confirmou, e os minutos que
 * ele leva para abrir o Pix e pagar não são demora do restaurante: contar
 * dali diria que o balcão demora 12 minutos para aceitar quando ele aceitou
 * em 1.
 *
 * Na retirada a cozinha termina em "pronto para retirar", e não há etapa de
 * entrega -- o que vem depois é o cliente decidir vir buscar, que não é
 * tempo do restaurante.
 */
export async function temposDoAtendimento(escopo: Prisma.OrderWhereInput = {}, desde: Date): Promise<TemposDoAtendimento> {
  const pedidos = await db.order.findMany({
    where: { ...escopo, ...SO_DELIVERY, status: "COMPLETED", createdAt: { gte: desde } },
    orderBy: { createdAt: "desc" },
    take: TETO_DA_REGUA,
    select: {
      createdAt: true,
      type: true,
      statusEvents: { select: { status: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });

  // sete baldes, um por dia, do mais antigo ao de hoje
  const inicioDeHoje = startOfToday().getTime();
  const dia = (d: Date) => Math.floor((d.getTime() - inicioDeHoje) / 86400000) + 6;
  const baldes: PedidoMedido[][] = Array.from({ length: 7 }, () => []);
  for (const p of pedidos) {
    const i = dia(p.createdAt);
    if (i >= 0 && i < 7) baldes[i].push(p);
  }
  const serie = {
    cozinha: baldes.map((b) => (b.length >= MINIMO_DA_LINHA ? (medir(b).cozinha?.minutos ?? pontoSolto(b, "cozinha")) : null)),
    entrega: baldes.map((b) => (b.length >= MINIMO_DA_LINHA ? (medir(b).entrega?.minutos ?? pontoSolto(b, "entrega")) : null)),
  };

  const agora = pedidos.slice(0, QUANTOS_PEDIDOS);
  // a régua é o que veio ANTES destes, e não o conjunto todo: comparar os
  // quinze últimos com uma média que já os contém esconde metade da
  // diferença que se quer enxergar
  const antes = pedidos.slice(QUANTOS_PEDIDOS);
  const regua = antes.length >= MINIMO_PARA_MEDIR ? medir(antes) : null;

  return { ...medir(agora), normal: regua, base: agora.length, serie };
}

export type TemposDeUmRestaurante = {
  id: string;
  nome: string;
  tempos: TemposDoAtendimento;
};

/**
 * O tempo de atendimento de cada restaurante, separado.
 *
 * Juntar todos num número só respondia "quanto a plataforma demora", que
 * não é pergunta de ninguém: quando um restaurante começa a demorar para
 * aceitar, a média da plataforma mal se mexe e o telefonema que precisava
 * acontecer não acontece. Separado, dá para olhar a lista e ver em qual
 * casa ligar.
 *
 * Fica de fora quem não tem pedido concluído suficiente para medir: uma
 * linha de travessões não diz nada e só faz a lista parecer quebrada.
 */
async function medirCadaRestaurante(desde: Date): Promise<TemposDeUmRestaurante[]> {
  const restaurantes = await db.restaurant.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const medidos = await Promise.all(
    restaurantes.map(async (r) => ({ id: r.id, nome: r.name, tempos: await temposDoAtendimento({ restaurantId: r.id }, desde) })),
  );

  return (
    medidos
      .filter((m) => m.tempos.total !== null)
      // o mais demorado primeiro: é a linha que pede uma ligação
      .sort((a, b) => (b.tempos.total?.minutos ?? 0) - (a.tempos.total?.minutos ?? 0))
  );
}

/** por quanto tempo a régua medida continua valendo */
const REGUA_VALE_SEG = 300;

/**
 * A régua de cada casa, guardada por alguns minutos.
 *
 * Esta é a consulta mais cara do painel do admin: uma por restaurante no
 * ar, cada uma puxando até `TETO_DA_REGUA` pedidos **com os eventos de
 * status em anexo** -- e ela roda em toda abertura da visão geral, que é a
 * tela que mais se abre no dia. O custo cresce com o número de
 * restaurantes, não com o de pedidos.
 *
 * Guardar não atrasa decisão nenhuma: uma mediana de trinta dias não se
 * mexe em cinco minutos. O atraso de **agora** continua medido ao vivo em
 * `atrasosDaPlataforma`, que só usa esta régua para comparar -- o que
 * envelhece aqui é o "normal", nunca o "agora".
 */
export function temposPorRestaurante(desde: Date): Promise<TemposDeUmRestaurante[]> {
  // A chave leva o dia de `desde`: sem ele, a régua de hoje continuaria
  // valendo amanhã e a janela de trinta dias nunca andaria.
  const dia = desde.toISOString().slice(0, 10);
  return unstable_cache(() => medirCadaRestaurante(desde), ["tempos-por-restaurante", dia], {
    revalidate: REGUA_VALE_SEG,
  })();
}

export type DiaDoMes = { key: string; pedidos: number; centavos: number };

export type MesAteAgora = {
  /** "2026-10" */
  competencia: string;
  pedidos: number;
  centavos: number;
  /** o dia que mais saiu pedido; null num mês sem venda */
  maisPedidos: DiaDoMes | null;
  /** o dia que mais entrou dinheiro; null num mês sem venda */
  maisVendido: DiaDoMes | null;
};

/**
 * O mês até agora, e os dois dias que se destacaram nele.
 *
 * "Que dia saiu mais?" e "que dia mais vendeu?" são perguntas diferentes,
 * e o dono faz as duas: o dia de muito pedido pequeno pede mais entregador,
 * o dia de pedido grande pede mais cozinha. Por isso os dois aparecem, e
 * às vezes são o mesmo dia.
 *
 * O mês é o do calendário, e não "os últimos 30 dias": é assim que o dono
 * pensa a conta, e é como o mês fecha.
 *
 * Fala em venda, e não em lucro: o MenuFácil sabe quanto entrou, não quanto
 * custou fazer.
 */
export async function mesAteAgora(
  escopo: Prisma.OrderWhereInput = {},
  /**
   * A competência a olhar ("2026-10"). Sem ela, o mês corrente.
   *
   * Mês passado tem fim, e o corrente não: por isso a janela fecha no
   * dia 1 do mês seguinte em vez de ir até agora. Sem esse fim, pedir
   * outubro traria outubro, novembro e o que vier.
   */
  competencia?: string,
): Promise<MesAteAgora> {
  const hoje = todayKey();
  const alvo = competencia ?? hoje.slice(0, 7);
  const corrente = alvo === hoje.slice(0, 7);

  const quando = corrente
    ? { gte: inicioDaCompetencia(alvo) }
    : { gte: inicioDaCompetencia(alvo), lt: fimDaCompetencia(alvo) };

  const pedidos = await db.order.findMany({
    where: { ...escopo, ...VALE, ...EXCLUDE_UNPAID, createdAt: quando },
    select: { createdAt: true, totalCents: true },
  });

  const porDia = new Map<string, DiaDoMes>();
  for (const p of pedidos) {
    const key = todayKey(p.createdAt);
    const dia = porDia.get(key) ?? { key, pedidos: 0, centavos: 0 };
    dia.pedidos += 1;
    dia.centavos += p.totalCents;
    porDia.set(key, dia);
  }

  const dias = [...porDia.values()];
  const maior = (campo: "pedidos" | "centavos") =>
    dias.length === 0 ? null : dias.reduce((a, b) => (b[campo] > a[campo] ? b : a));

  return {
    competencia: alvo,
    pedidos: pedidos.length,
    centavos: pedidos.reduce((s, p) => s + p.totalCents, 0),
    maisPedidos: maior("pedidos"),
    maisVendido: maior("centavos"),
  };
}

/**
 * Quantos pedidos estão esperando o balcão agora.
 *
 * É o número do selo em Pedidos, na barra de baixo do celular. Conta o
 * mesmo que toca o sino e sai na impressora: o pedido do 100% Delivery que
 * ainda espera o Pix fica de fora -- um carrinho abandonado deixaria o selo
 * aceso a noite inteira, e selo que nunca apaga ensina a ignorar o selo.
 */
export function pedidosEsperando(restaurantId: string) {
  return db.order.count({
    where: { restaurantId, ...SO_DELIVERY, status: { in: [...OPEN_ORDER_STATUSES] }, ...EXCLUDE_UNPAID },
  });
}

/** o pedido mais novo da fila, para o sino do painel anunciar */
export type PedidoRecemChegado = { id: string; numero: number; entrouEm: string };

/**
 * A fila de espera em número e o último que entrou nela.
 *
 * Os dois saem da MESMA consulta de propósito. O selo da barra já
 * perguntava isto de meio em meio minuto, e o sino em qualquer tela do
 * painel precisava do mesmo recorte; duas perguntas separadas seriam o
 * dobro de banco acordado, e a franquia da Neon já está apertada (ver o
 * `aberto` do OrdersLive). A fila aberta é de uns poucos pedidos, então
 * trazer a lista custa o mesmo que contá-la.
 *
 * `entrouEm` é a hora que vale para anunciar: no 100% Delivery, a hora
 * em que o Pix foi confirmado, e não a em que o carrinho virou pedido.
 * É o mesmo critério da tela de Pedidos -- sem ele, o sino tocaria no
 * instante em que o cliente abre o QR, e de novo quando ele paga.
 */
export async function filaEOUltimo(restaurantId: string): Promise<{ n: number; novo: PedidoRecemChegado | null }> {
  const pedidos = await db.order.findMany({
    where: { restaurantId, ...SO_DELIVERY, status: { in: [...OPEN_ORDER_STATUSES] }, ...EXCLUDE_UNPAID },
    select: { id: true, number: true, origin: true, createdAt: true, payment: { select: { confirmedAt: true } } },
  });
  const quando = (o: (typeof pedidos)[number]) =>
    o.origin === "FULL_DELIVERY" ? (o.payment?.confirmedAt ?? o.createdAt) : o.createdAt;
  let novo: (typeof pedidos)[number] | null = null;
  for (const o of pedidos) if (!novo || quando(o).getTime() > quando(novo).getTime()) novo = o;
  return {
    n: pedidos.length,
    novo: novo ? { id: novo.id, numero: novo.number, entrouEm: quando(novo).toISOString() } : null,
  };
}

// ─── pedidos atrasados ────────────────────────────────────────────────

export type PedidoAtrasado = {
  id: string;
  numero: number;
  /** em que etapa ele empacou */
  etapa: "aceite" | "cozinha" | "entrega";
  /** há quantos minutos está parado nela */
  minutos: number;
  /** o que esta casa costuma levar nessa etapa */
  normal: number;
};

/**
 * Quanto um pedido pode demorar antes de virar aviso.
 *
 * O dobro do normal da casa, com piso de dez minutos a mais. O dobro
 * sozinho dispararia num restaurante que aceita em dois minutos -- quatro
 * minutos não é esquecimento, é o telefone tocando. O piso sozinho não
 * serviria para a cozinha que leva quarenta.
 */
const atrasoACima = (normal: number) => Math.max(normal * 2, normal + 10);

/**
 * Pedidos que estão demorando mais que o normal DESTA casa.
 *
 * Não existe "25 minutos é muito": é ótimo numa pizzaria e péssimo num
 * lanche. O aviso nasce da régua do próprio restaurante -- a mediana que a
 * tela de Início já mostra --, e por isso ele cala a boca enquanto não
 * houver medida suficiente para comparar.
 *
 * Olha a etapa em que o pedido está agora, e não o tempo total: um pedido
 * de uma hora que acabou de sair para entrega está no caminho; um de vinte
 * minutos que ninguém aceitou está esquecido.
 */
export async function pedidosAtrasados(escopo: Prisma.OrderWhereInput, tempos: TemposDoAtendimento): Promise<PedidoAtrasado[]> {
  // sem régua não há atraso: o que seria "muito" aqui ainda não se sabe
  if (!tempos.aceite && !tempos.cozinha && !tempos.entrega) return [];

  const abertos = await db.order.findMany({
    where: { ...escopo, ...SO_DELIVERY, status: { in: [...OPEN_ORDER_STATUSES] }, ...EXCLUDE_UNPAID },
    select: {
      id: true,
      number: true,
      status: true,
      createdAt: true,
      statusEvents: { select: { status: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });

  const agora = Date.now();
  const atrasados: PedidoAtrasado[] = [];

  for (const p of abertos) {
    const quando = (...status: OrderStatus[]) => p.statusEvents.find((e) => status.includes(e.status))?.createdAt ?? null;

    // em que etapa ele está, e desde quando
    let etapa: PedidoAtrasado["etapa"];
    let desde: Date | null;
    if (p.status === "READY" || p.status === "OUT_FOR_DELIVERY") {
      etapa = "entrega";
      desde = quando("OUT_FOR_DELIVERY", "READY");
    } else if (p.status === "CONFIRMED" || p.status === "PREPARING") {
      etapa = "cozinha";
      desde = quando("CONFIRMED", "PREPARING");
    } else {
      etapa = "aceite";
      desde = quando("PAID", "PAYMENT_SENT") ?? p.createdAt;
    }
    if (!desde) continue;

    const regua = tempos[etapa];
    if (!regua) continue;

    const minutos = Math.round((agora - desde.getTime()) / 60000);
    if (minutos > atrasoACima(regua.minutos)) {
      atrasados.push({ id: p.id, numero: p.number, etapa, minutos, normal: regua.minutos });
    }
  }

  // o mais parado primeiro: é por ele que se começa
  return atrasados.sort((a, b) => b.minutos - a.minutos);
}

export type AtrasoDeUmRestaurante = {
  id: string;
  nome: string;
  /** quantos pedidos estão parados além do normal da casa */
  quantos: number;
  /** o mais parado de todos */
  pior: PedidoAtrasado;
};

/**
 * Quais restaurantes estão com pedido parado agora.
 *
 * A mesma régua da tela de cada um -- a mediana da própria casa --, mas
 * numa consulta só para a plataforma inteira: olhar restaurante por
 * restaurante custaria uma ida ao banco por casa, e esta tela abre a cada
 * visita do admin.
 *
 * Serve para o telefonema: "o #42 de vocês está há 40 minutos esperando
 * alguém aceitar". É o tipo de coisa que o dono agradece e que nenhum
 * relatório de fim de mês pega.
 */
export async function atrasosDaPlataforma(reguas: TemposDeUmRestaurante[]): Promise<AtrasoDeUmRestaurante[]> {
  const comRegua = reguas.filter((r) => r.tempos.aceite || r.tempos.cozinha || r.tempos.entrega);
  if (comRegua.length === 0) return [];

  const porId = new Map(comRegua.map((r) => [r.id, r]));
  const abertos = await db.order.findMany({
    where: {
      restaurantId: { in: [...porId.keys()] },
      ...SO_DELIVERY,
      status: { in: [...OPEN_ORDER_STATUSES] },
      ...EXCLUDE_UNPAID,
    },
    select: {
      id: true,
      number: true,
      status: true,
      createdAt: true,
      restaurantId: true,
      statusEvents: { select: { status: true, createdAt: true }, orderBy: { createdAt: "asc" } },
    },
  });

  const agora = Date.now();
  const porCasa = new Map<string, PedidoAtrasado[]>();

  for (const p of abertos) {
    const casa = porId.get(p.restaurantId);
    if (!casa) continue;
    const quando = (...status: OrderStatus[]) => p.statusEvents.find((e) => status.includes(e.status))?.createdAt ?? null;

    let etapa: PedidoAtrasado["etapa"];
    let desde: Date | null;
    if (p.status === "READY" || p.status === "OUT_FOR_DELIVERY") {
      etapa = "entrega";
      desde = quando("OUT_FOR_DELIVERY", "READY");
    } else if (p.status === "CONFIRMED" || p.status === "PREPARING") {
      etapa = "cozinha";
      desde = quando("CONFIRMED", "PREPARING");
    } else {
      etapa = "aceite";
      desde = quando("PAID", "PAYMENT_SENT") ?? p.createdAt;
    }
    if (!desde) continue;

    const regua = casa.tempos[etapa];
    if (!regua) continue;

    const minutos = Math.round((agora - desde.getTime()) / 60000);
    if (minutos <= atrasoACima(regua.minutos)) continue;

    const lista = porCasa.get(p.restaurantId) ?? [];
    lista.push({ id: p.id, numero: p.number, etapa, minutos, normal: regua.minutos });
    porCasa.set(p.restaurantId, lista);
  }

  return [...porCasa.entries()]
    .map(([id, lista]) => {
      const ordenada = [...lista].sort((a, b) => b.minutos - a.minutos);
      return { id, nome: porId.get(id)?.nome ?? "Restaurante", quantos: ordenada.length, pior: ordenada[0] };
    })
    // a casa mais parada primeiro: é para ela que se liga antes
    .sort((a, b) => b.pior.minutos - a.pior.minutos);
}

/**
 * Os meses em que este restaurante vendeu, do mais novo para o mais velho.
 *
 * Serve ao seletor da tela de resumo: ele lista o que existe, e não doze
 * meses fixos -- restaurante que abriu em setembro não tem janeiro, e
 * oferecer o mês vazio é prometer uma tela que vai estar em branco.
 *
 * Em SQL, e não lendo todos os pedidos para agrupar aqui: a pergunta é
 * "quais meses existem", e isso o banco responde com um índice sem
 * trazer uma linha por pedido.
 *
 * A dupla conversão de fuso é necessária: a coluna é um timestamp sem
 * fuso guardado em UTC, então primeiro se diz ao banco que aquilo é UTC
 * e só então se converte para o fuso da plataforma. Sem o primeiro
 * passo, o pedido das 22h de 31/10 em Manaus cairia em novembro.
 *
 * O mês corrente entra sempre, mesmo sem venda nenhuma: é o que a tela
 * abre por padrão, e some-lo da lista faria o seletor abrir marcando um
 * mês que não é o que está na tela.
 */
export async function mesesComVenda(restaurantId: string): Promise<string[]> {
  const linhas = await db.$queryRaw<{ mes: string }[]>`
    SELECT DISTINCT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM') AS mes
    FROM "Order"
    WHERE "restaurantId" = ${restaurantId}
      AND "origin" <> 'SALAO'
      AND "status" <> 'CANCELED'
    ORDER BY mes DESC
    LIMIT 24
  `;

  const meses = new Set(linhas.map((l) => l.mes));
  meses.add(todayKey().slice(0, 7));
  return [...meses].sort().reverse();
}

// ---- O mês da Lia ------------------------------------------------------

export type MesDaLia = {
  /** pedidos de delivery do mês, qualquer que seja o caminho */
  pedidos: number;
  centavos: number;
  /** destes, os que a Lia fechou sozinha na conversa do WhatsApp */
  pedidosDaLia: number;
  centavosDaLia: number;
  /** quantas pessoas diferentes ela atendeu até fechar pedido */
  clientesDaLia: number;
};

/**
 * Quanto do mês passou pela Lia.
 *
 * O pedido já nasce marcado: `feitoPelaIa` é gravado no instante em que
 * ela chama a ferramenta de criar, e a tela de Pedidos usa a mesma marca
 * para pôr o selo "Anotado pela IA" na linha. Aqui ela vira conta.
 *
 * O recorte é o delivery dos últimos 30 dias, igual ao dos campeões do
 * mês: o salão tem o caixa dele e não entra em número nenhum do painel.
 */
export async function mesDaLia(restaurantId: string, desde: Date): Promise<MesDaLia> {
  const janela = { restaurantId, ...VALE, createdAt: { gte: desde } };
  const [tudo, daLia, pessoas] = await Promise.all([
    db.order.aggregate({ where: janela, _count: { _all: true }, _sum: { totalCents: true } }),
    db.order.aggregate({ where: { ...janela, feitoPelaIa: true }, _count: { _all: true }, _sum: { totalCents: true } }),
    db.order.groupBy({ by: ["customerId"], where: { ...janela, feitoPelaIa: true } }),
  ]);

  return {
    pedidos: tudo._count._all,
    centavos: tudo._sum.totalCents ?? 0,
    pedidosDaLia: daLia._count._all,
    centavosDaLia: daLia._sum.totalCents ?? 0,
    clientesDaLia: pessoas.length,
  };
}
