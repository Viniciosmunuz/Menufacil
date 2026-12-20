import { Banknote, Bike, CreditCard, QrCode } from "lucide-react";
import Image from "next/image";
import { Fragment } from "react";

import { BotaoMarcarPago } from "@/components/panel/botao-marcar-pago";
import { StepButton, type StatusNotice } from "@/components/panel/step-button";

import { DivisoriaDeSecao } from "./divisoria";
import { LinhaDePedido } from "./linha";
import type { OrderOrigin, OrderStatus, OrderType, PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { podeMarcarComoPago } from "@/lib/baixa-manual";
import { formatCents, formatTime } from "@/lib/format";
import { orderStatusCurtoNoPainel, orderStatusLabel } from "@/lib/labels";
import { doisPrimeirosNomes } from "@/lib/nome-curto";
import { abreSecao, contarSecao } from "@/lib/secoes-da-lista";
import { FINAL_ORDER_STATUSES, confirmacaoDoPasso, nextOrderStep, pagamentoConfirmado } from "@/lib/order-flow";

// A lista de pedidos em tabela, no computador.
//
// A mesma informação dos cartões do celular, em colunas: no monitor do
// balcão cabem sete pedidos de uma vez sem rolar, e comparar dois é olhar
// duas linhas em vez de abrir dois cartões.
//
// O celular continua com os cartões. Sete colunas em 390px não viram
// tabela, viram sopa.

/** a cor de cada status, nos tons que o painel já usa */
const COR: Record<OrderStatus, string> = {
  // esperando o restaurante: laranja é a cor do que pede a mão dele
  NEW: "bg-brand-soft text-brand",
  PAID: "bg-brand-soft text-brand",
  PAYMENT_SENT: "bg-brand-soft text-brand",
  CONFIRMED: "bg-brand-soft text-brand",
  // esperando o cliente pagar: nada a fazer no balcão ainda
  AWAITING_PAYMENT: "bg-warning/12 text-warning",
  // andando na cozinha
  PREPARING: "bg-info/12 text-info",
  // retirada pronta, esperando o cliente: a quarta cor, verde-água, para
  // não se confundir com o azul do preparo nem com o verde do em rota
  READY: "bg-agua/12 text-agua",
  // na rua, com o entregador: verde, como no cartão do celular
  OUT_FOR_DELIVERY: "bg-success/12 text-success",
  // terminou
  COMPLETED: "bg-success/12 text-success",
  CANCELED: "bg-surface-3 text-muted",
};

/**
 * A tarja na ponta esquerda do cartão, na mesma cor do selo do status.
 *
 * É o que dá para ler de longe, sem chegar perto do monitor: a fila inteira
 * se lê pela faixa de cor, e o nome do status só quando se para num pedido.
 */
const BARRA: Record<OrderStatus, string> = {
  NEW: "[&>td:first-child]:border-l-brand",
  PAID: "[&>td:first-child]:border-l-brand",
  PAYMENT_SENT: "[&>td:first-child]:border-l-brand",
  CONFIRMED: "[&>td:first-child]:border-l-brand",
  AWAITING_PAYMENT: "[&>td:first-child]:border-l-warning",
  PREPARING: "[&>td:first-child]:border-l-info",
  READY: "[&>td:first-child]:border-l-agua",
  OUT_FOR_DELIVERY: "[&>td:first-child]:border-l-success",
  COMPLETED: "[&>td:first-child]:border-l-success",
  CANCELED: "[&>td:first-child]:border-l-line-strong",
};

/** saiu do restaurante: o que falta é o entregador chegar */
const emRota = (p?: { status: OrderStatus }) => p?.status === "OUT_FOR_DELIVERY";

/** o próximo passo deste pedido, ou nada quando ele já terminou */
const passo = (p: Pedido) =>
  FINAL_ORDER_STATUSES.includes(p.status) ? null : nextOrderStep(p.status, p.type, p.paymentMethod, p.origin, pagamentoConfirmado(p.payment));

// A forma de pagamento da linha, cada uma com a sua cor.
//
// Pedido dele em 20/12/2026: Pix azul, dinheiro verde e cartão numa cor
// que lembre cartão sem ser nenhuma das duas -- o roxo (uva), o mesmo
// tom do painel. Antes o dinheiro ficava sem cor e parecia apagado ao
// lado dos outros.
const PAGAMENTO: Record<PaymentMethod, { nome: string; icone: typeof QrCode; cor: string }> = {
  PIX: { nome: "Pix", icone: QrCode, cor: "bg-info/10 text-info" },
  CARD: { nome: "Cartão", icone: CreditCard, cor: "bg-uva/12 text-uva" },
  CASH: { nome: "Dinheiro", icone: Banknote, cor: "bg-success/10 text-success" },
};

type Pedido = {
  id: string;
  number: number;
  customerName: string;
  customerWhatsapp: string | null;
  status: OrderStatus;
  type: OrderType;
  paymentMethod: PaymentMethod;
  origin?: OrderOrigin | null;
  /** anotado pela IA na conversa, não digitado pelo cliente no cardápio */
  feitoPelaIa?: boolean;
  totalCents: number;
  createdAt: Date;
  payment?: { status: PaymentStatus } | null;
};

// genérico porque o aviso para o cliente é montado com o pedido inteiro,
// e a tabela só conhece o pedaço que ela mostra
export function TabelaDePedidos<T extends Pedido>({
  pedidos,
  action,
  hidden,
  notify,
  lojaFechada,
  relogio,
  detalhe,
  marcar,
  marcarPagoAction,
  secoes,
}: {
  pedidos: T[];
  action: (formData: FormData) => Promise<void>;
  hidden?: Record<string, string>;
  /** o aviso que vai para o cliente no próximo passo de cada pedido */
  notify: (p: T) => StatusNotice | null;
  /** loja fechada: o passo que avisa o cliente pede confirmação antes */
  lojaFechada?: boolean;
  /** o contador de tempo; vem de fora porque é componente de navegador */
  relogio: (desde: Date) => React.ReactNode;
  /** o que aparece quando a linha abre: o mesmo resumo do cartão antigo */
  detalhe: (p: T) => React.ReactNode;
  /** a caixinha da seleção em lote, quando ela está ligada */
  marcar?: (p: T) => React.ReactNode;
  /** o cifrão do pedido que espera o Pix (da Lia ou do cardápio): o cliente pagou por fora */
  marcarPagoAction?: (formData: FormData) => Promise<void>;
  /** a lista vem separada em preparo, em rota e retiradas (aba Em andamento) */
  secoes?: boolean;
}) {
  return (
    // Cada pedido no seu próprio cartão, com um vão entre eles -- como na
    // lista do celular. Numa tabela corrida o olho escorrega de uma linha
    // para a outra; separados, cada pedido é um bloco que se lê inteiro.
    //
    // Sem cabeçalho à vista: com os cartões separados, "Pedido / Cliente /
    // Valor" nomeava o que o próprio conteúdo já diz -- um número com
    // cerquilha, um nome, um preço em reais. Os nomes continuam no HTML,
    // escondidos, porque o leitor de tela precisa deles para dizer de que
    // coluna é cada célula.
    <div>
      <table className="w-full border-separate border-spacing-y-2">
        <thead className="sr-only">
          <tr>
            <th scope="col">Pedido</th>
            <th scope="col">Cliente</th>
            <th scope="col">Pagamento</th>
            <th scope="col">Valor</th>
            <th scope="col">Horário</th>
            <th scope="col">Status</th>
            <th scope="col">Ações</th>
          </tr>
        </thead>

        <tbody>
          {pedidos.map((p, i) => {
            const forma = PAGAMENTO[p.paymentMethod];
            const Icone = forma.icone;

            return (
              <Fragment key={p.id}>
                {/* As mesmas divisórias dos cartões do celular: em cima o
                    que a cozinha e o balcão têm de fazer, no meio o que
                    espera o entregador chegar, embaixo a retirada pronta
                    esperando o cliente. Sem elas, quem olha a tabela às 20h
                    lê o selo de linha em linha para saber qual é qual. */}
                {secoes && abreSecao(pedidos, i) && (
                  <tr>
                    <td colSpan={7} className="px-4 pt-5 pb-2">
                      <DivisoriaDeSecao secao={abreSecao(pedidos, i)!} quantos={contarSecao(pedidos, abreSecao(pedidos, i)!)} />
                    </td>
                  </tr>
                )}
                <LinhaDePedido
                  colunas={7}
                  barra={BARRA[p.status]}
                  rotulo={`o pedido #${p.number}`}
                  acoes={
                    // Só o passo do dia a dia: aceitar, pronto, saiu para
                    // entrega. Cancelar não entra aqui -- é decisão de parar e
                    // olhar o pedido, não de tocar de passagem numa linha de
                    // tabela, onde o dedo erra de alvo.
                    passo(p) ? (
                      <form action={action}>
                        <input type="hidden" name="orderId" value={p.id} />
                        <input type="hidden" name="from" value={p.status} />
                        <input type="hidden" name="to" value={passo(p)!.to} />
                        {Object.entries(hidden ?? {}).map(([nome, valor]) => (
                          <input key={nome} type="hidden" name={nome} value={valor} />
                        ))}
                        <StepButton
                          label={passo(p)!.label}
                          notify={notify(p)}
                          size="sm"
                          largo
                          confirmar={confirmacaoDoPasso(lojaFechada, passo(p)!.to, p.type)}
                        />
                      </form>
                    ) : marcarPagoAction && podeMarcarComoPago(p) ? (
                      // sem passo nenhum (o Pix ainda não caiu), o lugar do
                      // botão fica com o cifrão: o cliente pagou por fora
                      <BotaoMarcarPago orderId={p.id} hidden={hidden} action={marcarPagoAction} />
                    ) : null
                  }
                  detalhe={detalhe(p)}
                >
                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-3">
                      {marcar?.(p)}
                      <div className="min-w-0">
                        <p className="font-extrabold tabular-nums">#{p.number}</p>
                        {/* Embaixo do número, só há quanto tempo o pedido está com
                            o restaurante; o horário em que foi feito foi para a
                            coluna do lado. Pedido dele em 20/12/2026: o tempo
                            de espera é o que se procura primeiro. Entrega ou
                            retirada, e o telefone do cliente, saíram da linha:
                            quem precisa abre o olho e vê no pedido aberto. */}
                        <p className="text-xs text-muted">{relogio(p.createdAt)}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-1.5">
                      {/* Só os dois primeiros nomes, numa largura fixa: os
                          nomes começam e terminam no mesmo lugar, e o selo da
                          Lia cai sempre na mesma altura. Pedido dele em
                          20/12/2026; o nome inteiro fica no pedido aberto e
                          no title. */}
                      <p className="w-44 truncate font-bold" title={p.customerName}>
                        {doisPrimeirosNomes(p.customerName)}
                      </p>
                      {/* o pedido que a IA anotou na conversa: o dono não
                          digitou, e o cliente também não. Vale saber antes
                          de ligar perguntando. */}
                      {/* o rosto dela, como na lista do balcão: o mesmo
                          sinal nas duas telas se aprende uma vez */}
                      {p.feitoPelaIa && (
                        <span
                          title="Pedido anotado pela Lia"
                          className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-full border border-brand/40 bg-brand-soft"
                        >
                          <Image
                            src="/atendente-ia.webp"
                            alt="Pedido anotado pela Lia"
                            width={40}
                            height={40}
                            className="size-full object-cover"
                          />
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    {/* Todas da mesma largura, a do "Dinheiro", como os botões
                        de passo: de linha em linha a coluna fica alinhada, em
                        vez de um selo pequeno, um grande, um pequeno. */}
                    <span className={cn("inline-flex w-24 items-center justify-center gap-1.5 rounded-full py-1 text-xs font-bold", forma.cor)}>
                      <Icone className="size-3.5" aria-hidden="true" />
                      {forma.nome}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right align-middle font-extrabold tabular-nums">
                    {formatCents(p.totalCents)}
                  </td>

                  <td className="px-4 py-3 align-middle text-sm text-muted tabular-nums">{formatTime(p.createdAt)}</td>

                  <td className="px-4 py-3 align-middle">
                    {/* Todos os selos com a mesma largura mínima, como os botões
                        de passo e as formas de pagamento: pedido dele em
                        20/12/2026, para a coluna não ficar um pequeno, um
                        grande. O em rota ganhou o nome ao lado da motinha --
                        sozinha, ela era o único selo sem texto e o mais
                        estreito da coluna. Os nomes compridos viram curtos
                        (ver `orderStatusCurtoNoPainel`), e o inteiro fica no
                        title e para o leitor de tela. */}
                    <span
                      title={orderStatusLabel[p.status]}
                      className={cn("inline-flex min-w-24 items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold whitespace-nowrap", COR[p.status])}
                    >
                      {emRota(p) && <Bike className="size-4" aria-hidden="true" />}
                      <span aria-hidden="true">{orderStatusCurtoNoPainel[p.status]}</span>
                      <span className="sr-only">{orderStatusLabel[p.status]}</span>
                    </span>
                  </td>

                </LinhaDePedido>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
