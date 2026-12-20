import { Banknote, Bike, ChevronDown, CreditCard, MapPin, MessageSquare, QrCode, StickyNote, Store, User } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import type { Prisma } from "@/generated/prisma/client";
import type { PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";
import { formatCents, formatPhone, formatWhen } from "@/lib/format";
import { orderStatusCurtoNoPainel, orderStatusLabel, orderStatusToneNoPainel, paymentStatusLabel } from "@/lib/labels";
import { doisPrimeirosNomes } from "@/lib/nome-curto";
import { paymentHint, paymentText } from "@/lib/payment";

import { AcaoNaLinha } from "./acao-na-linha";
import type { EditableOrder } from "./order-actions";

// Resumo de um pedido (itens, valores, cliente, entrega, pagamento) e a
// gaveta da lista, iguais no admin e no painel do restaurante.

export const orderSummarySelect = {
  id: true,
  number: true,
  code: true,
  customerName: true,
  customerWhatsapp: true,
  origin: true,
  feitoPelaIa: true,
  dineIn: true,
  type: true,
  status: true,
  notes: true,
  deliveryStreet: true,
  deliveryNumber: true,
  deliveryComplement: true,
  deliveryNeighborhood: true,
  deliveryReference: true,
  // o pino que o cliente mandou: vira o link que abre o mapa
  destinoLat: true,
  destinoLng: true,
  subtotalCents: true,
  deliveryFeeCents: true,
  totalCents: true,
  createdAt: true,
  updatedAt: true,
  paymentMethod: true,
  items: {
    orderBy: { id: "asc" },
    select: {
      id: true,
      productName: true,
      optionsText: true,
      quantity: true,
      totalCents: true,
      notes: true,
      // a seção do cardápio vai na via impressa: nome de prato se repete
      // entre seções, e a cozinha estava trocando um pelo outro
      product: { select: { category: { select: { name: true } } } },
    },
  },
  payment: { select: { status: true, cardType: true, changeForCents: true } },
  // a mesa e o garçom, quando o pedido veio do salão: é o que vai no topo
  // da comanda, no lugar do nome e do endereço de quem pede pelo link
  comanda: { select: { mesa: { select: { numero: true, tipo: true, nome: true } }, garcom: { select: { name: true } } } },
} satisfies Prisma.OrderSelect;

export type OrderSummaryData = Prisma.OrderGetPayload<{ select: typeof orderSummarySelect }>;

/** dados que o formulário "Editar" começa preenchidos */
export function editableOrder(o: OrderSummaryData): EditableOrder {
  return {
    id: o.id,
    type: o.type,
    status: o.status,
    customerName: o.customerName,
    customerWhatsapp: formatPhone(o.customerWhatsapp),
    street: o.deliveryStreet ?? "",
    number: o.deliveryNumber ?? "",
    complement: o.deliveryComplement ?? "",
    neighborhood: o.deliveryNeighborhood ?? "",
    reference: o.deliveryReference ?? "",
    notes: o.notes ?? "",
  };
}

/** o selo do pagamento, nos tons que o painel já usa */
const TOM_DO_PAGAMENTO: Record<PaymentStatus, "success" | "warning" | "danger" | "neutral" | "brand"> = {
  CONFIRMED: "success",
  PENDING: "warning",
  PROOF_SENT: "brand",
  REJECTED: "danger",
  EXPIRED: "danger",
  CANCELED: "danger",
  REFUNDED: "neutral",
};

const ICONE_DO_PAGAMENTO: Record<PaymentMethod, typeof QrCode> = { PIX: QrCode, CARD: CreditCard, CASH: Banknote };

/**
 * Uma linha do quadro de informações: o desenho à esquerda, o nome
 * pequeno em cima e o conteúdo embaixo. O desenho é o que o olho acha de
 * longe -- o pino é o endereço, a pessoa é o cliente --, sem precisar ler
 * o nome de cada bloco.
 */
function Linha({ icone: Icone, titulo, children }: { icone: typeof QrCode; titulo: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-3.5 py-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted">
        <Icone className="size-4" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <h4 className="text-xs font-bold tracking-wide text-faint uppercase">{titulo}</h4>
        {children}
      </div>
    </div>
  );
}

// Dois quadros com a mesma moldura: o que o cliente pediu, com a conta, e
// para quem, para onde e como paga.
//
// Antes eram blocos de texto soltos em duas colunas já no celular, e o
// endereço quebrava em quatro linhas estreitas ao lado do nome. Agora no
// celular os dois quadros vêm um embaixo do outro, cada informação numa
// linha da largura toda; no computador, lado a lado.
//
// No pagamento, a situação virou um selo colorido -- verde quando o
// dinheiro entrou --, e a frase de baixo só fica laranja quando pede algo
// de quem está no balcão (levar troco, levar a maquininha, esperar o Pix).
// Pago e confirmado, ela vira uma linha verde, sem gritar.
export function OrderSummary({ order: o }: { order: OrderSummaryData }) {
  const delivery = o.type === "DELIVERY";
  const choice = { method: o.paymentMethod, cardType: o.payment?.cardType, changeForCents: o.payment?.changeForCents, status: o.payment?.status };
  const hint = paymentHint(choice, o.type, o.totalCents, o.origin);
  const pago = o.payment?.status === "CONFIRMED" || o.origin === "TOTEM";
  const itens = o.items.reduce((soma, i) => soma + i.quantity, 0);
  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 md:gap-4">
      <section className="overflow-hidden rounded-control border border-line">
        <h3 className="px-3.5 pt-3 text-xs font-bold tracking-wide text-faint uppercase">
          Itens <span className="tabular-nums">· {itens}</span>
        </h3>
        <ul className="flex flex-col divide-y divide-line/70 px-3.5 text-sm">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="font-bold tabular-nums">{i.quantity}x</span> {i.productName}
                {i.optionsText && <span className="block font-semibold text-brand">{i.optionsText}</span>}
                {i.notes && <span className="block text-muted">Obs.: {i.notes}</span>}
              </span>
              <span className="shrink-0 tabular-nums">{formatCents(i.totalCents)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-1 border-t border-line bg-surface-2/50 px-3.5 py-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="tabular-nums">{formatCents(o.subtotalCents)}</dd>
          </div>
          {delivery && (
            <div className="flex justify-between">
              <dt className="text-muted">Taxa de entrega</dt>
              <dd className="tabular-nums">{o.deliveryFeeCents > 0 ? formatCents(o.deliveryFeeCents) : "Grátis"}</dd>
            </div>
          )}
          <div className="mt-1 flex justify-between text-base font-extrabold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatCents(o.totalCents)}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col divide-y divide-line overflow-hidden rounded-control border border-line">
        <Linha icone={User} titulo="Cliente">
          <p className="font-bold">{o.customerName}</p>
          {o.customerWhatsapp ? (
            <a
              href={`https://wa.me/${o.customerWhatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-fit font-semibold text-brand hover:underline"
            >
              {formatPhone(o.customerWhatsapp)}
            </a>
          ) : (
            /* pedido do totem: ninguém digita telefone no balcão */
            <p className="text-muted">Pedido feito no totem</p>
          )}
          {o.feitoPelaIa && <p className="font-bold text-brand">Anotado pela IA no WhatsApp</p>}
        </Linha>

        <Linha icone={delivery ? MapPin : Store} titulo={delivery ? "Entrega em" : o.origin === "TOTEM" ? "No totem" : "Retirada"}>
          <p className={delivery ? "font-semibold" : undefined}>
            {delivery
              ? `${o.deliveryStreet}, ${o.deliveryNumber} - ${o.deliveryNeighborhood}`
              : o.origin === "TOTEM"
                ? o.dineIn
                  ? "Comer no local"
                  : "Para viagem"
                : "No restaurante"}
          </p>
          {o.deliveryComplement && <p className="text-muted">{o.deliveryComplement}</p>}
          {o.deliveryReference && <p className="text-muted">Ref.: {o.deliveryReference}</p>}
          {/* O pino do cliente, quando ele mandou um.

              Um toque e o mapa do celular abre já com o destino -- é o
              que resolve o endereço que ninguém acha pelo nome: ramal
              sem placa, condomínio, casa sem número. O endereço escrito
              fica acima e continua valendo, porque pino cai no vizinho. */}
          {delivery && o.destinoLat != null && o.destinoLng != null && (
            <a
              href={`https://maps.google.com/?q=${o.destinoLat},${o.destinoLng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex w-fit items-center gap-1 font-bold text-brand underline-offset-2 hover:underline"
            >
              <MapPin className="size-4" aria-hidden="true" />
              Abrir no mapa
            </a>
          )}
        </Linha>

        <Linha icone={ICONE_DO_PAGAMENTO[o.paymentMethod]} titulo="Pagamento">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{paymentText(choice)}</span>
            <Badge tone={o.payment ? TOM_DO_PAGAMENTO[o.payment.status] : "neutral"}>
              {o.payment ? paymentStatusLabel[o.payment.status] : "Sem registro"}
            </Badge>
          </p>
          {hint && <p className={pago ? "text-success" : "font-bold text-brand"}>{hint}</p>}
        </Linha>

        {o.notes && (
          <Linha icone={StickyNote} titulo="Observações">
            <p>{o.notes}</p>
          </Linha>
        )}
      </section>
    </div>
  );
}

/**
 * Linha da lista, que abre como gaveta com o resumo e as ações dentro.
 *
 * O que o balcão precisa ler de relance é sempre o mesmo: qual pedido, de
 * quem, em que pé está e quanto deu. Por isso o número e o nome ficam na
 * primeira linha, grandes, e o estado, o tipo e a hora na segunda, menores.
 * No computador tudo isso cabe numa linha só.
 *
 * A data só aparece quando o pedido não é de hoje, e o bairro entra quando
 * é entrega: numa lista de nomes parecidos, é o que diz para onde vai.
 */
export function OrderDrawer({
  order: o,
  prefix,
  /** mensagens do cliente esperando resposta (100% Delivery) */
  naoLidas = 0,
  /** o botão do próximo passo, na própria linha, sem abrir o pedido */
  acao,
  compacto,
  children,
}: {
  order: OrderSummaryData;
  prefix?: string;
  naoLidas?: number;
  acao?: ReactNode;
  /**
   * A linha do painel do restaurante: só os dois primeiros nomes do
   * cliente, e sem a linha de baixo (entrega, bairro, hora). Pedido dele em
   * 20/12/2026: no celular isso tudo está no pedido aberto, e a lista fica
   * com o que se procura de relance. O admin continua com a linha inteira.
   */
  compacto?: boolean;
  children: ReactNode;
}) {
  const delivery = o.type === "DELIVERY";
  // no totem, "retirada" não diz nada: o que o balcão precisa saber é se a
  // pessoa vai comer ali ou levar
  const comoSai = delivery ? "Entrega" : o.origin === "TOTEM" ? (o.dineIn ? "Comer no local" : "Para viagem") : "Retirada";
  const meta = [prefix, comoSai, delivery ? o.deliveryNeighborhood : null, formatWhen(o.createdAt)]
    .filter(Boolean)
    .join(" · ");

  return (
    <details className="drawer group rounded-card border border-line bg-surface open:border-line-strong">
      <summary className="flex cursor-pointer list-none items-start gap-3 rounded-card px-4 py-3.5 hover:bg-surface-2/60 sm:items-center sm:gap-4 sm:px-5 [&::-webkit-details-marker]:hidden">
        {/* Largura mínima, e não fixa.

            A coluna existe para os nomes começarem todos na mesma
            altura -- sem ela a lista fica serrilhada. Mas 56px fixos
            foram dimensionados para quatro dígitos, e o número recomeça
            todo dia: na prática é "#4" ocupando 22px e sobrando o
            resto, bem no lugar onde o nome do cliente é cortado.

            Com o mínimo, "#4" e "#99" alinham igual e o espaço que
            sobrava vai para o nome. Num dia de 1200 pedidos a coluna
            cresce sozinha e a lista segue legível, que é o que a
            largura fixa não fazia. */}
        <span className="mt-0.5 shrink-0 font-extrabold tabular-nums text-muted sm:mt-0 sm:min-w-10">#{o.number}</span>

        <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
          {/* Com o botão do passo na linha o espaço aperta, e aí o nome
              também cede: antes ele era o único que não cedia, e o selo
              acabava passando por cima do total. Cada um corta um pouco. */}
          <span className="min-w-0 truncate font-bold sm:max-w-56" title={compacto ? o.customerName : undefined}>
            {compacto ? doisPrimeirosNomes(o.customerName) : o.customerName}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-auto sm:flex-nowrap">
            {/* O mesmo selo da tabela do computador: todos com a mesma
                largura mínima, e o em rota com o nome ao lado da motinha
                (pedido dele em 20/12/2026). */}
            <Badge tone={orderStatusToneNoPainel[o.status]} className="min-w-24 shrink-0 justify-center gap-1.5">
              {o.status === "OUT_FOR_DELIVERY" && <Bike className="size-4" aria-hidden="true" />}
              <span aria-hidden="true" title={orderStatusLabel[o.status]}>
                {orderStatusCurtoNoPainel[o.status]}
              </span>
              <span className="sr-only">{orderStatusLabel[o.status]}</span>
            </Badge>
            {/* quem está no balcão precisa saber na hora que ninguém anotou este pedido */}
            {o.origin === "TOTEM" && <Badge tone="brand">Totem</Badge>}
            {/* Ninguém do restaurante anotou: foi a Lia, na conversa com
                este número.

                O rosto dela no lugar do selo escrito. A linha do pedido é
                disputada -- nome, bairro, hora, total e os outros selos --
                e "Feito pela IA" gastava metade da largura para dizer o
                que a cara dela diz sozinha. Quem trabalha nesta tela
                aprende o rosto no primeiro dia; quem não aprendeu lê o
                `title` ao passar o mouse. */}
            {o.feitoPelaIa && (
              <span
                title="Pedido anotado pela Lia"
                className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-full border border-brand/40 bg-brand-soft"
              >
                <Image
                  src="/atendente-ia.webp"
                  alt="Pedido anotado pela Lia"
                  width={48}
                  height={48}
                  className="size-full object-cover"
                />
              </span>
            )}
            {/* no 100% Delivery o cliente fala por aqui, não pelo WhatsApp:
                sem este selo, a mensagem dele ficaria sem resposta dentro de
                um pedido fechado na lista */}
            {naoLidas > 0 && (
              <Badge tone="brand">
                <MessageSquare className="size-3.5" aria-hidden="true" />
                {naoLidas}
              </Badge>
            )}
            {!compacto && <span className="truncate text-sm text-muted">{meta}</span>}
          </span>
        </span>

        <span className="mt-0.5 shrink-0 font-extrabold tabular-nums sm:mt-0">{formatCents(o.totalCents)}</span>
        {/* O mesmo botão que a tabela do computador tem na linha. Fica de
            fora do celular de verdade: em 390px a linha já está cheia, e lá
            o passo continua dentro da gaveta, com espaço para o dedo. */}
        {acao && <AcaoNaLinha className="hidden shrink-0 sm:block">{acao}</AcaoNaLinha>}
        <ChevronDown
          className="mt-0.5 size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 sm:mt-0"
          aria-hidden="true"
        />
      </summary>
      <div className="flex flex-col gap-5 border-t border-line px-4 py-4 sm:px-5">
        <OrderSummary order={o} />
        {children}
      </div>
    </details>
  );
}
