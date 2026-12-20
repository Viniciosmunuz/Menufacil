import type { OrderOrigin, OrderStatus, PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";

// Baixa na mão do Pix de um pedido da Lia.
//
// Pedido dele em 20/12/2026: a Lia anota o pedido, manda o Pix do Mercado
// Pago, e às vezes o Pix dá problema -- o QR não abre, o banco do cliente
// recusa, vence antes de ele conseguir. O atendente então manda a chave
// Pix do restaurante na mão, o cliente paga por fora, e o pedido ficava
// parado em "aguardando pagamento" para sempre: o Mercado Pago nunca vai
// confirmar um dinheiro que não passou por ele. O jeito era refazer o
// pedido inteiro.
//
// O cifrãozinho ao lado do passo resolve isso, e só para esse caso.

/** situações do pagamento em que ainda dá para dar baixa: tudo menos pago e estornado */
const PAGAMENTO_EM_ABERTO: PaymentStatus[] = ["PENDING", "PROOF_SENT", "EXPIRED", "REJECTED", "CANCELED"];

/**
 * Este pedido pode ser marcado como pago no painel?
 *
 * Só o pedido anotado pela Lia, com Pix do Mercado Pago (o do 100%
 * Delivery), que ainda está esperando o pagamento. Os outros já têm o
 * caminho deles: o Pix manual do pedido do WhatsApp tem o "Confirmar
 * pagamento" no próprio passo, e cartão e dinheiro se acertam na entrega.
 *
 * O Pix que venceu ou foi recusado entra de propósito: é exatamente o caso
 * de o cliente ter pago por fora depois que o QR deu problema.
 */
export function podeMarcarComoPago(pedido: {
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  origin?: OrderOrigin | null;
  feitoPelaIa?: boolean | null;
  payment?: { status: PaymentStatus } | null;
}) {
  return (
    pedido.feitoPelaIa === true &&
    pedido.origin === "FULL_DELIVERY" &&
    pedido.paymentMethod === "PIX" &&
    pedido.status === "AWAITING_PAYMENT" &&
    !!pedido.payment &&
    PAGAMENTO_EM_ABERTO.includes(pedido.payment.status)
  );
}

export { PAGAMENTO_EM_ABERTO };
