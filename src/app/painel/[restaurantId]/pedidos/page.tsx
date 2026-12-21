import { ChevronLeft, ChevronRight, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AvisoDeFatura } from "@/components/panel/aviso-de-fatura";
import { AvisoDoSuporte } from "@/components/panel/aviso-do-suporte";
import { BotaoMarcarPago } from "@/components/panel/botao-marcar-pago";
import { OrderStepActions } from "@/components/panel/order-step-actions";
import { OrderDrawer, OrderSummary, orderSummarySelect } from "@/components/panel/order-summary";
import { StepButton } from "@/components/panel/step-button";
import { PrintSettings } from "@/components/panel/print-settings";
import { PushAvisos } from "@/components/panel/push-avisos";
import { FaixaDeConversas } from "@/components/panel/faixa-de-conversas";
import { OrdersLive } from "@/components/panel/orders-live";
import { AutoRefresh } from "@/components/ui/auto-refresh";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { OrderStatus } from "@/generated/prisma/enums";
import { podeMarcarComoPago } from "@/lib/baixa-manual";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { competenciaDe, situacaoDaCobranca } from "@/lib/cobranca";
import { db } from "@/lib/db";
import { iaAvisaOCliente } from "@/server/ia/avisar-cliente";
import { nextStatusNotice } from "@/server/whatsapp/messages";
import { OPEN_ORDER_STATUSES } from "@/lib/labels";
import { EXCLUDE_UNPAID, FINAL_ORDER_STATUSES, confirmacaoDoPasso, esperaAceite, nextOrderStep, pagamentoConfirmado } from "@/lib/order-flow";
import { appUrl } from "@/lib/site";
import { abreSecao, contarSecao, ordenarPorSecao } from "@/lib/secoes-da-lista";
import { isOpenNow, minutosAteAbrir } from "@/lib/opening-hours";
import { podeDormir } from "@/lib/sono";
import { requireRestaurantAccess } from "@/server/auth/dal";
import { lojaAbertaAgora } from "@/server/restaurants/loja-aberta";
import { naoLidasPorPedido } from "@/server/chat/chat";
import { falasNaoLidas } from "@/server/suporte/conversa";
import { conversasAtivas } from "@/server/ia/conversas";
import { algumComputadorAcordado, listDevices } from "@/server/print/devices";
import { contarPagamentosSemPedido } from "@/server/totem/pagos";
import { chavePublicaDePush } from "@/server/push/avisos";

import { AvisoDePagosSemPedido } from "../totem/pagos";
import { AcoesDoPedido } from "./acoes-do-pedido";
import { AvisosDeMovimento, type Movimento } from "./avisos";
import { DivisoriaDeSecao } from "./divisoria";
import { Decorrido } from "./relogio";
import { TabelaDePedidos } from "./tabela";
import { BotaoSelecionar, MarcarPedido, SelecaoDePedidos, type PassoDoPedido } from "./selecao";
import {
  avancarPedidosEmLote,
  desligarAvisos,
  ligarAvisos,
  marcarPedidoComoPago,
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

  const [orders, total, byStatus, openOrders, printDevices, pagosSemPedido, recadoDoSuporte, conversasDoBalcao, printFacilLigado, ultimos, cobranca, expediente] = await Promise.all([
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
    // quem pediu para falar com uma pessoa e ainda esta esperando. Vale
    // para qualquer restaurante com a IA ligada -- a conversa dela
    // acontece no WhatsApp, fora do 100% Delivery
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
  // loja dormindo (fechada, longe de abrir): a tela não se renova sozinha.
  // O <OrdersLive> recarrega a página quando a loja abre.
  const dormindo = expediente ? podeDormir(expediente.openMode, expediente.openingHours) !== null : false;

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
  // Em andamento, a lista vem em três partes: em cima o que ainda está sendo
  // feito, no meio o que saiu com o entregador, embaixo a retirada pronta
  // esperando o cliente. Sem a ordem, uma divisória cairia no meio de outra
  // parte. Nas outras abas a ordem é a de sempre: ali é histórico.
  const hidden = { restaurantId: restaurant.id };
  const secoes = filter === "andamento";
  const lista = secoes ? ordenarPorSecao(orders) : orders;
  const acoes = (o: (typeof lista)[number]) => (
    <AcoesDoPedido
      order={o}
      base={base}
      restaurantId={restaurant.id}
      naoLidas={naoLidas.get(o.id) ?? 0}
      computadorAcordado={printFacilLigado}
      updateAction={updateRestaurantOrder}
      reprintAction={reprintOrder}
      markPrintedAction={markPrinted}
      hidden={hidden}
    />
  );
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

      {/* rede de segurança: se o canal ao vivo cair, a tela ainda se atualiza.
          Com a loja dormindo ela fica parada: renovar a cada 45 s de
          madrugada mantinha o banco da Neon acordado sem pedido nenhum. */}
      {!dormindo && <AutoRefresh seconds={45} background />}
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
        /* O aviso da Lia e o do chat saíram daqui: moram no canto do
           painel, montado no layout, porque dentro desta tela eles não
           existiam na aba Balcão -- e é quem está no balcão que atende.
           As listas também deixaram de ser buscadas neste render; quem
           as traz agora é a mesma pergunta de 30 segundos que já serve o
           sino e o selo, em vez de duas consultas por abertura de tela.

           O do suporte ficou: resposta de chamado não é coisa de balcão
           no meio do movimento, e ele não precisa de relógio. */
        recados={
          <>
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
        {/* As abas como texto com um traço embaixo da escolhida.
            Pedido dele em 20/12/2026: mais limpas e discretas, ocupando
            menos da tela. A escolhida fica escura com o traço laranja; as
            outras em cinza, e o número de cada uma pequeno ao lado. */}
        <nav
          className="-mx-4 min-w-0 flex-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
          aria-label="Filtrar pedidos"
        >
          <div className="flex gap-5 border-b border-line">
            {(Object.keys(FILTERS) as FilterKey[]).map((key) => {
              const ativa = key === filter;
              return (
                <Link
                  key={key}
                  href={href(key)}
                  aria-current={ativa ? "page" : undefined}
                  className={cn(
                    "-mb-px inline-flex h-9 shrink-0 items-center gap-1.5 border-b-2 text-sm font-bold whitespace-nowrap transition-colors",
                    ativa ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink",
                  )}
                >
                  {FILTERS[key].label}
                  <span className={cn("text-xs tabular-nums", ativa ? "text-brand" : "text-faint")}>{countOf(key)}</span>
                </Link>
              );
            })}
          </div>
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
                secoes={secoes}
                action={stepRestaurantOrder}
                hidden={hidden}
                notify={(p) => nextStatusNotice(p, avisos)}
                lojaFechada={lojaFechada}
                relogio={(desde) => <Decorrido desde={desde.toISOString()} />}
                marcar={(p) => <MarcarPedido passo={passoEmLote(p)} />}
                marcarPagoAction={marcarPedidoComoPago}
                detalhe={(p) => (
                  // o mesmo miolo do cartão do celular: itens, endereço,
                  // pagamento, e as ações que não cabem na linha
                  <>
                    <OrderSummary order={p} />
                    <OrderStepActions order={p} action={stepRestaurantOrder} hidden={hidden} notify={nextStatusNotice(p, avisos)} lojaFechada={lojaFechada} />
                    {acoes(p)}
                  </>
                )}
              />
            </div>
          </div>

            <ul className="flex flex-col gap-2 lg:hidden">
              {lista.map((o, i) => (
                <li key={o.id}>
                  {/* As linhas finas separam as três partes da lista: o que
                      ainda está sendo feito, o que está na rua e a retirada
                      pronta esperando o cliente no balcão. */}
                  {secoes && abreSecao(lista, i) && <DivisoriaDeSecao secao={abreSecao(lista, i)!} quantos={contarSecao(lista, abreSecao(lista, i)!)} className="mt-5 mb-2" />}
                  <div className="flex items-start gap-2">
                    <MarcarPedido passo={passoEmLote(o)} className="mt-3" />
                    <div className="min-w-0 flex-1">
                      <OrderDrawer
                        order={o}
                        compacto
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
                                largo
                                confirmar={confirmacaoDoPasso(lojaFechada, passoDaLinha(o)!.to, o.type)}
                              />
                            </form>
                          ) : podeMarcarComoPago(o) ? (
                            // o mesmo cifrão da tabela: Pix pago por fora
                            <BotaoMarcarPago orderId={o.id} hidden={hidden} action={marcarPedidoComoPago} />
                          ) : null
                        }
                      >
                        <OrderStepActions
                          order={o}
                          action={stepRestaurantOrder}
                          hidden={hidden}
                          notify={nextStatusNotice(o, avisos)}
                          lojaFechada={lojaFechada}
                          marcarPagoAction={marcarPedidoComoPago}
                        />
                        {acoes(o)}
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
      <FaixaDeConversas
        restaurantId={restaurant.id}
        conversas={conversasDoBalcao}
        vigiar={aberto && restaurant.iaEnabled && papel !== "STAFF"}
      />
    </div>
  );
}
