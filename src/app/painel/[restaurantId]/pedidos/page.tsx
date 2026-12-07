import { Bike, ChevronLeft, ChevronRight, ExternalLink, MessagesSquare, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AvisosDaIa } from "@/components/panel/avisos-da-ia";
import { AvisoDeFatura } from "@/components/panel/aviso-de-fatura";
import { AvisoDoSuporte } from "@/components/panel/aviso-do-suporte";
import { AvisosDeMensagem } from "@/components/panel/avisos-de-mensagem";
import { BotaoImprimir } from "@/components/panel/botao-imprimir";
import { OrderActions } from "@/components/panel/order-actions";
import { OrderStepActions } from "@/components/panel/order-step-actions";
import { OrderDrawer, OrderSummary, editableOrder, orderSummarySelect } from "@/components/panel/order-summary";
import { StepButton } from "@/components/panel/step-button";
import { PrintSettings } from "@/components/panel/print-settings";
import { PushAvisos } from "@/components/panel/push-avisos";
import { FaixaDeConversas } from "@/components/panel/faixa-de-conversas";
import { OrdersLive } from "@/components/panel/orders-live";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { OrderStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { competenciaDe, situacaoDaCobranca } from "@/lib/cobranca";
import { db } from "@/lib/db";
import { iaAvisaOCliente } from "@/server/ia/avisar-cliente";
import { nextStatusNotice } from "@/server/whatsapp/messages";
import { OPEN_ORDER_STATUSES } from "@/lib/labels";
import { EXCLUDE_UNPAID, FINAL_ORDER_STATUSES, confirmacaoDoPasso, esperaAceite, nextOrderStep, pagamentoConfirmado } from "@/lib/order-flow";
import { appUrl } from "@/lib/site";
import { isOpenNow, minutosAteAbrir } from "@/lib/opening-hours";
import { requireRestaurantAccess } from "@/server/auth/dal";
import { lojaAbertaAgora } from "@/server/restaurants/loja-aberta";
import { naoLidasPorPedido, recadosEsperando } from "@/server/chat/chat";
import { falasNaoLidas } from "@/server/suporte/conversa";
import { chamadosEsperando, conversasAtivas } from "@/server/ia/conversas";
import { algumComputadorAcordado, listDevices } from "@/server/print/devices";
import { contarPagamentosSemPedido } from "@/server/totem/pagos";
import { chavePublicaDePush } from "@/server/push/avisos";

import { AvisoDePagosSemPedido } from "../totem/pagos";
import { AvisosDeMovimento, type Movimento } from "./avisos";
import { Decorrido } from "./relogio";
import { TabelaDePedidos } from "./tabela";
import { BotaoSelecionar, MarcarPedido, SelecaoDePedidos, type PassoDoPedido } from "./selecao";
import {
  avancarPedidosEmLote,
  desligarAvisos,
  ligarAvisos,
  markPrinted,
  pairPrintDevice,
  reprintOrder,
  stepRestaurantOrder,
  testarAvisos,
  unpairPrintDevice,
  updateRestaurantOrder,
} from "./actions";

export const metadata: Metadata = { title: "Pedidos" };

const PAGE_SIZE = 30;

const FILTERS = {
  // vazio, o "Nada por aqui" basta: as abas do lado já dizem onde estão os outros
  andamento: { label: "Em andamento", statuses: OPEN_ORDER_STATUSES, empty: null },
  concluidos: { label: "Concluídos", statuses: ["COMPLETED"] as OrderStatus[], empty: "Nenhum pedido concluído ainda." },
  cancelados: { label: "Cancelados", statuses: ["CANCELED"] as OrderStatus[], empty: "Nenhum pedido cancelado." },
  todos: { label: "Todos", statuses: null, empty: "Os pedidos feitos pelos clientes aparecem aqui." },
} as const;
type FilterKey = keyof typeof FILTERS;
const isFilter = (v: unknown): v is FilterKey => typeof v === "string" && v in FILTERS;

/** saiu do restaurante: o que falta é o entregador chegar */
const emRota = (o?: { status: OrderStatus }) => o?.status === "OUT_FOR_DELIVERY";

// Pedidos do restaurante: cada um abre como gaveta, com o próximo passo do
// atendimento à mão. A página se atualiza sozinha para mostrar pedido novo.
export default async function RestaurantOrdersPage({ params, searchParams }: PageProps<"/painel/[restaurantId]/pedidos">) {
  const { restaurantId } = await params;
  const { restaurant, papel } = await requireRestaurantAccess(restaurantId);
  // Com a IA ligada, o aviso ao cliente sai sozinho quando o status muda.
  // Aqui isso só apaga o link do botão: sem ele, tocar no passo não abre
  // mais o WhatsApp para o dono mandar a mesma mensagem na mão.
  const avisos = { ...restaurant, iaAvisa: await iaAvisaOCliente(restaurant.id) };
  // Com a loja fechada, o passo que fala com o cliente pede confirmação:
  // ver `confirmacaoDoPasso`.
  const lojaFechada = !(await lojaAbertaAgora(restaurant.id));
  const sp = await searchParams;
  const filter: FilterKey = isFilter(sp.ver) ? sp.ver : "andamento";
  const page = Math.max(1, Number.parseInt(typeof sp.pagina === "string" ? sp.pagina : "1", 10) || 1);
  const statuses = FILTERS[filter].statuses;
  // O salão fica de fora desta tela.
  //
  // O pedido da mesa usa o mesmo Order e a mesma impressora -- é assim que
  // o salão não virou um segundo sistema --, mas ele não pertence a esta
  // lista: aqui se acompanha entrega, e "Mesa 7" no meio dos pedidos de
  // delivery faria o balcão procurar endereço onde não há. O salão tem a
  // tela dele, com o mapa das mesas.
  const where = { restaurantId: restaurant.id, origin: { not: "SALAO" as const }, ...(statuses ? { status: { in: [...statuses] } } : {}) };

  const [orders, total, byStatus, openOrders, printDevices, pagosSemPedido, recados, chamados, recadoDoSuporte, conversasDoBalcao, printFacilLigado, ultimos, cobranca, expediente] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: orderSummarySelect }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], where: { restaurantId: restaurant.id, origin: { not: "SALAO" } }, _count: { _all: true } }),
    // Pedidos esperando atendimento: são eles que a impressora tira sozinha
    // e que tocam o sino. O pedido do 100% Delivery que ainda está esperando
    // o Pix fica fora desta lista -- ele aparece na lista de baixo, para o
    // balcão saber que existe, mas não imprime nem apita.
    db.order.findMany({
      where: { restaurantId: restaurant.id, origin: { not: "SALAO" }, status: { in: [...OPEN_ORDER_STATUSES] }, ...EXCLUDE_UNPAID },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        number: true,
        code: true,
        createdAt: true,
        status: true,
        type: true,
        origin: true,
        paymentMethod: true,
        customerName: true,
        customerWhatsapp: true,
        // o selo na lista: o dono precisa saber de longe que este pedido
        // nao foi digitado pelo cliente, mas anotado pela IA na conversa
        feitoPelaIa: true,
        // no 100% Delivery, a hora que conta para o sino é a do pagamento
        payment: { select: { confirmedAt: true, status: true } },
      },
    }),
    listDevices(restaurant.id),
    // dinheiro de cliente parado: o balcão vive nesta aba, então o aviso
    // nasce aqui mesmo, com o caminho para resolver
    restaurant.totemEnabled ? contarPagamentosSemPedido(restaurant.id) : Promise.resolve(0),
    // só no 100% Delivery existe conversa: nos outros o cliente fala pelo
    // WhatsApp, e o recado nunca passa por aqui
    restaurant.fullDeliveryEnabled ? recadosEsperando(restaurant.id) : Promise.resolve([]),
    // quem pediu para falar com uma pessoa e ainda esta esperando. Vale
    // para qualquer restaurante com a IA ligada -- a conversa dela
    // acontece no WhatsApp, fora do 100% Delivery
    restaurant.iaEnabled ? chamadosEsperando(restaurant.id) : Promise.resolve([]),
    // O que o MenuFácil escreveu e o dono ainda não leu. Vale para quem
    // manda no restaurante: recado da plataforma é assunto de dono --
    // mensalidade, mudança, defeito --, não de quem está na chapa.
    papel !== "STAFF" ? falasNaoLidas(restaurant.id) : Promise.resolve(null),
    // Só para o dono: o número da Lia é o pessoal dele, e quem está no
    // balcão não tem o que ver nas conversas que chegam ali. É a mesma
    // regra que a aba da IA já segue.
    restaurant.iaEnabled && papel !== "STAFF" ? conversasAtivas(restaurant.id) : Promise.resolve([]),
    // com um computador acordado, o botão Imprimir de cada pedido manda a
    // via de volta para ele em vez de tentar imprimir no aparelho de quem
    // tocou -- que no celular não tem impressora nenhuma
    algumComputadorAcordado(restaurant.id),
    // o que se mexeu por último, para a gaveta do lado. Vem da própria
    // ordem dos pedidos: o histórico de status só é gravado em parte do
    // sistema, e uma lista com buracos seria pior que nenhuma
    db.order.findMany({
      where: { restaurantId: restaurant.id, origin: { not: "SALAO" } },
      orderBy: { updatedAt: "desc" },
      take: 12,
      select: { id: true, number: true, customerName: true, status: true, updatedAt: true },
    }),
    // A mensalidade, para o aviso do alto: o dono passa o dia nesta tela,
    // e era na de Resumo que a conta aparecia -- depois de vencida. Só para
    // quem é dono: garçom não paga mensalidade nem precisa saber da conta.
    papel !== "STAFF"
      ? db.restaurant.findUnique({
          where: { id: restaurant.id },
          select: {
            plan: true,
            billingDay: true,
            mensalidadeCents: true,
            payments: { where: { competencia: competenciaDe() }, take: 1, select: { amountCents: true, paidAt: true } },
          },
        })
      : Promise.resolve(null),
    // O expediente, para a tela saber se vale ficar perguntando.
    //
    // Fechado, o laço de dez em dez segundos para -- e é ele que mantinha
    // o banco da Neon acordado a noite inteira, com o Menu Fácil PC
    // aberto no balcão.
    db.restaurant.findUnique({
      where: { id: restaurant.id },
      select: { openMode: true, openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } } },
    }),
  ]);

  const mensalidade = cobranca ? situacaoDaCobranca(cobranca, cobranca.payments[0] ?? null) : null;
  const aberto = expediente ? isOpenNow(expediente.openMode, expediente.openingHours) : true;
  const faltaParaAbrir = expediente ? minutosAteAbrir(expediente.openMode, expediente.openingHours) : null;

  // uma consulta só para a página inteira, em vez de uma por linha
  const naoLidas = restaurant.fullDeliveryEnabled ? await naoLidasPorPedido(restaurant.id, orders.map((o) => o.id)) : new Map();

  const countOf = (key: FilterKey) => {
    const list = FILTERS[key].statuses;
    return byStatus.filter((g) => !list || (list as readonly OrderStatus[]).includes(g.status)).reduce((sum, g) => sum + g._count._all, 0);
  };
  const base = `/painel/${restaurant.id}/pedidos`;
  const href = (key: FilterKey, p = 1) => {
    const qs = new URLSearchParams();
    if (key !== "andamento") qs.set("ver", key);
    if (p > 1) qs.set("pagina", String(p));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const movimentos: Movimento[] = ultimos.map((o) => ({
    orderId: o.id,
    numero: o.number,
    cliente: o.customerName,
    status: o.status,
    quando: formatTime(o.updatedAt),
  }));
  // Em andamento, quem já saiu com o entregador desce para o fim da lista.
  // Sem isto a divisória cairia no meio, com pedido do restaurante depois
  // dela. Nas outras abas a ordem é a de sempre: ali é histórico.
  const lista = filter === "andamento" ? [...orders].sort((a, b) => Number(emRota(a)) - Number(emRota(b))) : orders;
  const hidden = { restaurantId: restaurant.id };
  // o passo que vai no botão da própria linha, igual ao da tabela: o que
  // falta fazer neste pedido, ou nada quando ele já terminou
  const passoDaLinha = (o: (typeof lista)[number]) =>
    FINAL_ORDER_STATUSES.includes(o.status) ? null : nextOrderStep(o.status, o.type, o.paymentMethod, o.origin, pagamentoConfirmado(o.payment));
  // o passo que a seleção em lote pode dar neste pedido: o mesmo do botão
  // dele, e nunca "confirmar pagamento", que pede olhar um por um
  const passoEmLote = (o: (typeof lista)[number]): PassoDoPedido | null => {
    if (filter !== "andamento") return null;
    const step = nextOrderStep(o.status, o.type, o.paymentMethod, o.origin, pagamentoConfirmado(o.payment));
    if (!step || step.label === "Confirmar pagamento") return null;
    return { orderId: o.id, from: o.status, to: step.to, label: step.label };
  };

  return (
    <div className="flex flex-col gap-6">
      <OrdersLive restaurantId={restaurant.id} aberto={aberto} minutosAteAbrir={faltaParaAbrir} />

      {/* rede de segurança: se o canal ao vivo cair, a tela ainda se atualiza */}
      <AutoRefresh seconds={45} background />
      {/* o título "Pedidos" saiu da tela a pedido dele (15/11/2026): o menu já
          diz onde se está, e a lista sobe para perto da faixa do alto */}
      <h1 className="sr-only">Pedidos</h1>
      <AvisoDePagosSemPedido quantos={pagosSemPedido} href={`/painel/${restaurant.id}/totem`} />
      {mensalidade && <AvisoDeFatura situacao={mensalidade} />}
      <PrintSettings
        base={base}
        panelUrl={`${appUrl()}/painel`}
        restaurantId={restaurant.id}
        acceptAction={stepRestaurantOrder}
        reprintAction={reprintOrder}
        markPrintedAction={markPrinted}
        pairAction={pairPrintDevice}
        unpairAction={unpairPrintDevice}
        comFaixa={conversasDoBalcao.length > 0}
        /* Os dois avisos ficam montados mesmo com a lista vazia, e isso
           é o que os faz funcionar.

           Cada um guarda, ao montar, o que já estava esperando -- para
           que abrir o painel depois do almoço não despeje no canto os
           chamados da manhã inteira. Só que eles só eram montados quando
           já havia algo na lista: o primeiro chamado de uma tela limpa
           montava o componente e, no mesmo instante, era guardado como
           "já estava aqui". Nunca aparecia.

           Achado em 26/11/2026, testando o aviso do contato da lista: a
           padaria escrevia, o chamado nascia no banco, e o painel ficava
           mudo. Vazios eles não ocupam espaço nenhum: cada um devolve
           null quando não tem o que mostrar. */
        recados={
          <>
            <AvisosDaIa
              restaurantId={restaurant.id}
              chamados={chamados.map((c) => ({ ...c, desde: c.quando.toISOString() }))}
            />
            <AvisosDeMensagem mensagens={recados} base={base} />
            <AvisoDoSuporte
              recado={recadoDoSuporte && { chave: recadoDoSuporte.chave, texto: recadoDoSuporte.texto, quantas: recadoDoSuporte.quantas }}
              href={`/painel/${restaurant.id}/suporte`}
            />
          </>
        }
        avisos={
          <PushAvisos
            restaurantId={restaurant.id}
            chavePublica={chavePublicaDePush()}
            ligarAction={ligarAvisos}
            desligarAction={desligarAvisos}
            testarAction={testarAvisos}
          />
        }
        devices={printDevices.map((d) => ({
          id: d.id,
          name: d.name,
          role: d.role,
          printerName: d.printerName,
          pairedAt: d.pairedAt?.toISOString() ?? null,
          lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        }))}
        orders={openOrders.map((o) => {
          // o aviso da tela só traz o aceite; o resto do atendimento fica na lista
          const step = nextOrderStep(o.status, o.type, o.paymentMethod, o.origin, pagamentoConfirmado(o.payment));
          return {
            id: o.id,
            number: o.number,
            createdAt: o.createdAt.toISOString(),
            entrouEm: (o.origin === "FULL_DELIVERY" ? (o.payment?.confirmedAt ?? o.createdAt) : o.createdAt).toISOString(),
            status: o.status,
            accept: esperaAceite(o.status) ? step : null,
            notify: nextStatusNotice(o, avisos),
          };
        })}
      />

      {/* A seleção em lote abraça a linha das abas e as duas listas: a
          caixinha que liga mora ao lado das abas, e as caixinhas dos pedidos
          nascem dentro da tabela e dos cartões. */}
      <SelecaoDePedidos restaurantId={restaurant.id} acao={avancarPedidosEmLote} disponivel={filter === "andamento"}>
      {/* O sino das movimentações na mesma linha das abas, na outra ponta:
          sozinho ele comia uma faixa da tela só para ele, e a lista de
          pedidos começava mais embaixo sem nada ter aparecido. */}
      <div className="flex items-center gap-3">
        <BotaoSelecionar />
        <nav className="-mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0" aria-label="Filtrar pedidos">
          {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
            <Link
              key={key}
              href={href(key)}
              aria-current={key === filter ? "page" : undefined}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold",
                key === filter ? "border-brand bg-brand-soft text-brand" : "border-line text-muted hover:text-ink",
              )}
            >
              {FILTERS[key].label}
              <span className="tabular-nums opacity-80">{countOf(key)}</span>
            </Link>
          ))}
        </nav>
        <div className="hidden shrink-0 lg:block">
          <AvisosDeMovimento movimentos={movimentos} base={base} />
        </div>
      </div>

      {orders.length === 0 ? (
        <EmptyState icon={<ReceiptText />} title="Nada por aqui">
          {FILTERS[filter].empty}
        </EmptyState>
      ) : (
        <>
          {/* No computador: a tabela na largura toda, com o sino das
              movimentações por cima dela. No celular continua a lista de
              cartões -- sete colunas não cabem em 390px, e o balcão no
              celular lê um pedido de cada vez. */}
          <div className="hidden flex-col gap-3 lg:flex">
            <div className="min-w-0">
              <TabelaDePedidos
                pedidos={lista}
                base={base}
                action={stepRestaurantOrder}
                hidden={hidden}
                notify={(p) => nextStatusNotice(p, avisos)}
                lojaFechada={lojaFechada}
                relogio={(desde) => <Decorrido desde={desde.toISOString()} />}
                marcar={(p) => <MarcarPedido passo={passoEmLote(p)} />}
                detalhe={(p) => (
                  // o mesmo miolo do cartão do celular: itens, endereço,
                  // pagamento, e as ações que não cabem na linha
                  <>
                    <OrderSummary order={p} />
                    <OrderStepActions order={p} action={stepRestaurantOrder} hidden={hidden} notify={nextStatusNotice(p, avisos)} lojaFechada={lojaFechada} />
                    <div className="flex flex-wrap items-center gap-2">
                      <OrderActions order={editableOrder(p)} updateAction={updateRestaurantOrder} hidden={hidden} />
                      {p.origin === "FULL_DELIVERY" && (
                        <Link
                          href={`${base}/${p.id}#conversa`}
                          className={buttonClasses((naoLidas.get(p.id) ?? 0) > 0 ? "primary" : "ghost", "sm")}
                        >
                          <MessagesSquare className="size-4" aria-hidden="true" />
                          {(naoLidas.get(p.id) ?? 0) > 0 ? `Responder (${naoLidas.get(p.id)})` : "Conversa"}
                        </Link>
                      )}
                      {/* a mesma via do cartão do celular: com o Menu Fácil PC
                          ligado o botão manda imprimir no balcão, senão abre a
                          via para o aparelho de quem tocou */}
                      <BotaoImprimir
                        base={base}
                        restaurantId={restaurant.id}
                        orderId={p.id}
                        numero={p.number}
                        computadorAcordado={printFacilLigado}
                        reprintAction={reprintOrder}
                        markPrintedAction={markPrinted}
                      />
                    </div>
                  </>
                )}
              />
            </div>
          </div>

            <ul className="flex flex-col gap-2 lg:hidden">
              {lista.map((o, i) => (
                <li key={o.id}>
                  {/* Uma linha fina separa o que ainda está aqui dentro do que
                      já está na rua: em cima o que a cozinha e o balcão têm de
                      fazer, embaixo o que só espera o entregador chegar. Sem
                      ela, quem olha a lista às 20h lê o selo de cada pedido
                      para saber qual é qual.

                      Discreta de propósito: é uma arrumação da lista, não um
                      aviso. Quem precisa chamar atenção aqui é o pedido parado. */}
                  {emRota(o) && !emRota(lista[i - 1]) && (
                    <p className="mt-5 mb-2 flex items-center gap-3 text-xs font-bold tracking-widest text-faint uppercase">
                      <span className="h-px flex-1 bg-line" />
                      <span className="flex items-center gap-1.5 text-success">
                        <Bike className="size-4" aria-hidden="true" />
                        em rota
                      </span>
                      <span className="h-px flex-1 bg-line" />
                    </p>
                  )}
                  <div className="flex items-start gap-2">
                    <MarcarPedido passo={passoEmLote(o)} className="mt-3" />
                    <div className="min-w-0 flex-1">
                      <OrderDrawer
                        order={o}
                        naoLidas={naoLidas.get(o.id) ?? 0}
                        acao={
                          // Só o passo do dia a dia, como na tabela do
                          // computador: cancelar continua dentro do pedido,
                          // onde se para para olhar antes de desfazer.
                          passoDaLinha(o) ? (
                            <form action={stepRestaurantOrder}>
                              <input type="hidden" name="orderId" value={o.id} />
                              <input type="hidden" name="from" value={o.status} />
                              <input type="hidden" name="to" value={passoDaLinha(o)!.to} />
                              {Object.entries(hidden).map(([nome, valor]) => (
                                <input key={nome} type="hidden" name={nome} value={valor} />
                              ))}
                              <StepButton
                                label={passoDaLinha(o)!.label}
                                notify={nextStatusNotice(o, avisos)}
                                size="sm"
                                confirmar={confirmacaoDoPasso(lojaFechada, passoDaLinha(o)!.to, o.type)}
                              />
                            </form>
                          ) : null
                        }
                      >
                        <OrderStepActions order={o} action={stepRestaurantOrder} hidden={hidden} notify={nextStatusNotice(o, avisos)} lojaFechada={lojaFechada} />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <OrderActions order={editableOrder(o)} updateAction={updateRestaurantOrder} hidden={hidden} />
                          <span className="flex flex-wrap items-center gap-2">
                            {/* no 100% Delivery o cliente fala por aqui, e não pelo
                                WhatsApp: sem um caminho na lista, a mensagem dele
                                só seria vista por quem abrisse o pedido por outro
                                motivo */}
                            {o.origin === "FULL_DELIVERY" && (
                              <Link
                                href={`${base}/${o.id}#conversa`}
                                className={buttonClasses((naoLidas.get(o.id) ?? 0) > 0 ? "primary" : "ghost", "sm")}
                              >
                                <MessagesSquare className="size-4" aria-hidden="true" />
                                {(naoLidas.get(o.id) ?? 0) > 0 ? `Responder (${naoLidas.get(o.id)})` : "Conversa"}
                              </Link>
                            )}
                            {/* Com o Menu Fácil PC ligado, quem tem a
                                impressora é ele: o botão destrava a via e ela
                                sai no balcão. Abrir a via aqui só imprimiria
                                no aparelho de quem tocou -- e quem toca
                                costuma estar no celular, longe da bobina. */}
                            <BotaoImprimir
                              base={base}
                              restaurantId={restaurant.id}
                              orderId={o.id}
                              numero={o.number}
                              computadorAcordado={printFacilLigado}
                              reprintAction={reprintOrder}
                              markPrintedAction={markPrinted}
                            />
                            <Link href={`${base}/${o.id}`} className={buttonClasses("ghost", "sm")}>
                              <ExternalLink className="size-4" aria-hidden="true" />
                              Abrir pedido
                            </Link>
                          </span>
                        </div>
                      </OrderDrawer>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          {pages > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label="Páginas">
              {page > 1 ? (
                <Link href={href(filter, page - 1)} className={buttonClasses("secondary", "sm")}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Anteriores
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">
                Página {page} de {pages}
              </span>
              {page < pages ? (
                <Link href={href(filter, page + 1)} className={buttonClasses("secondary", "sm")}>
                  Próximos
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
      </SelecaoDePedidos>

      {/* A faixa das conversas, presa no fim da tela.
          
          Por último na página, e não junto dos outros avisos: ela leva um
          espaçador que precisa ser a última coisa do conteúdo, senão a
          barra presa cobriria o último pedido da lista -- o espaço que o
          painel já reserva embaixo é o da barra de menu, e só. */}
      <FaixaDeConversas restaurantId={restaurant.id} conversas={conversasDoBalcao} />
    </div>
  );
}
