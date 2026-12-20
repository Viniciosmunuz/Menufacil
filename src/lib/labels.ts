import type { OrderStatus, PaymentStatus, RestaurantStatus } from "@/generated/prisma/enums";

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  PENDING: "A receber",
  PROOF_SENT: "Comprovante enviado",
  CONFIRMED: "Confirmado",
  REJECTED: "Recusado",
  EXPIRED: "Venceu sem pagar",
  REFUNDED: "Estornado",
  CANCELED: "Cancelado",
};

export const restaurantStatusLabel: Record<RestaurantStatus, string> = {
  DRAFT: "Em implantação",
  PENDING_REVIEW: "Aguardando aprovação",
  ACTIVE: "Ativo",
  INACTIVE: "Desativado",
  BLOCKED: "Bloqueado",
};

export const restaurantStatusTone: Record<RestaurantStatus, "info" | "success" | "warning" | "danger" | "neutral"> = {
  DRAFT: "info",
  PENDING_REVIEW: "warning",
  ACTIVE: "success",
  INACTIVE: "neutral",
  BLOCKED: "danger",
};

export const orderStatusLabel: Record<OrderStatus, string> = {
  NEW: "Novo",
  AWAITING_PAYMENT: "Aguardando pagamento",
  PAID: "Pago",
  PAYMENT_SENT: "Pagamento enviado",
  CONFIRMED: "Confirmado",
  PREPARING: "Em preparo",
  READY: "Pronto",
  OUT_FOR_DELIVERY: "Saiu para entrega",
  COMPLETED: "Concluído",
  CANCELED: "Cancelado",
};

/** pedidos que ainda precisam de atenção do restaurante */
export const OPEN_ORDER_STATUSES: OrderStatus[] = [
  "NEW",
  "AWAITING_PAYMENT",
  "PAID",
  "PAYMENT_SENT",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
];

export const RESTAURANT_STATUSES = Object.keys(restaurantStatusLabel) as RestaurantStatus[];

export function isRestaurantStatus(value: unknown): value is RestaurantStatus {
  return typeof value === "string" && value in restaurantStatusLabel;
}

export const ORDER_STATUSES = Object.keys(orderStatusLabel) as OrderStatus[];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && value in orderStatusLabel;
}

export const orderStatusTone: Record<OrderStatus, "info" | "success" | "warning" | "danger" | "neutral" | "brand" | "agua"> = {
  NEW: "brand",
  AWAITING_PAYMENT: "warning",
  // pago e ninguem olhou ainda: e o que mais precisa de atencao na lista
  PAID: "brand",
  PAYMENT_SENT: "warning",
  CONFIRMED: "info",
  PREPARING: "info",
  READY: "success",
  // na rua, com o entregador: verde, a cor de quem ja saiu daqui
  OUT_FOR_DELIVERY: "success",
  COMPLETED: "neutral",
  CANCELED: "danger",
};

/**
 * As cores do status no painel do restaurante.
 *
 * Iguais às de fora, menos uma: a retirada pronta. Pedido dele em
 * 20/12/2026 -- novo em laranja, em preparo em azul, em rota em verde, e a
 * retirada pronta numa quarta cor, para não se confundir com nenhuma das
 * três. Ficou o verde-água (agua). Na página do cliente continua como
 * sempre: lá "pronto" verde quer dizer "pode vir buscar".
 */
export const orderStatusToneNoPainel: Record<OrderStatus, (typeof orderStatusTone)[OrderStatus]> = {
  ...orderStatusTone,
  READY: "agua",
};

/**
 * O nome curto do status, no selo da lista de pedidos do painel.
 *
 * Pedido dele em 20/12/2026: todos os selos com o mesmo tamanho, numa
 * linha só. "Aguardando pagamento" e "Pagamento enviado" não cabiam na
 * largura dos outros, então no selo viram "Aguardando" e "Comprovante" --
 * a cor âmbar já diz que é dinheiro que falta. "Saiu para entrega" vira
 * "Em rota", o nome da seção. O nome inteiro continua no `title` e para o
 * leitor de tela.
 */
export const orderStatusCurtoNoPainel: Record<OrderStatus, string> = {
  ...orderStatusLabel,
  AWAITING_PAYMENT: "Aguardando",
  PAYMENT_SENT: "Comprovante",
  OUT_FOR_DELIVERY: "Em rota",
};

/**
 * De quanto em quanto tempo uma assinatura da plataforma se repete.
 *
 * Mora aqui, e não no formulário, porque as duas pontas precisam dela: o
 * formulário monta o seletor e a lista traduz o número em palavra. E a
 * lista é um Server Component -- se a constante morasse no arquivo
 * `"use client"` do formulário, ela chegaria ao servidor como referência
 * de cliente em vez de array, e o `.find` quebraria a tela inteira.
 */
export const CICLOS = [
  { dias: 30, nome: "Mensal" },
  { dias: 90, nome: "Trimestral" },
  { dias: 180, nome: "Semestral" },
  { dias: 365, nome: "Anual" },
];
