import { ExternalLink, MessagesSquare } from "lucide-react";
import Link from "next/link";

import { BotaoImprimir } from "@/components/panel/botao-imprimir";
import { OrderActions, type UpdateAction } from "@/components/panel/order-actions";
import { editableOrder, type OrderSummaryData } from "@/components/panel/order-summary";
import { buttonClasses } from "@/components/ui/button";

// Os botões do fim do pedido aberto: Editar, Conversa, Imprimir e Abrir
// pedido. Iguais no cartão do celular e na linha aberta da tabela.
//
// No celular eles formam uma grade de dois por linha, todos do mesmo
// tamanho e no mesmo estilo. Antes o Editar ficava sozinho numa linha e os
// outros três espremidos na de baixo, em outro estilo, e o olho não sabia
// se eram do mesmo grupo. Com número ímpar de botões, o último ocupa a
// linha inteira, para a grade não ficar com um buraco no canto.
//
// No computador cabem todos numa linha só.

export function AcoesDoPedido({
  order: o,
  base,
  restaurantId,
  naoLidas = 0,
  computadorAcordado,
  updateAction,
  reprintAction,
  markPrintedAction,
  hidden,
}: {
  order: OrderSummaryData;
  /** o endereço da lista de pedidos: /painel/<id>/pedidos */
  base: string;
  restaurantId: string;
  /** mensagens do cliente esperando resposta (100% Delivery) */
  naoLidas?: number;
  computadorAcordado: boolean;
  updateAction: UpdateAction;
  reprintAction: (formData: FormData) => Promise<void>;
  markPrintedAction: (formData: FormData) => Promise<void>;
  hidden: Record<string, string>;
}) {
  return (
    <div
      className={
        "grid grid-cols-2 gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap sm:items-center " +
        "[&>*]:w-full sm:[&>*]:w-auto [&>*>a]:w-full [&>*>button]:w-full " +
        "[&>*:last-child:nth-child(odd)]:col-span-2"
      }
    >
      <OrderActions order={editableOrder(o)} updateAction={updateAction} hidden={hidden} />
      {/* no 100% Delivery o cliente fala por aqui, e não pelo WhatsApp: sem
          um caminho na lista, a mensagem dele só seria vista por quem
          abrisse o pedido por outro motivo */}
      {o.origin === "FULL_DELIVERY" && (
        <Link href={`${base}/${o.id}#conversa`} className={buttonClasses(naoLidas > 0 ? "primary" : "secondary", "sm")}>
          <MessagesSquare className="size-4" aria-hidden="true" />
          {naoLidas > 0 ? `Responder (${naoLidas})` : "Conversa"}
        </Link>
      )}
      {/* Com o Menu Fácil PC ligado, quem tem a impressora é ele: o botão
          destrava a via e ela sai no balcão. Abrir a via aqui só imprimiria
          no aparelho de quem tocou -- e quem toca costuma estar no celular,
          longe da bobina. */}
      <BotaoImprimir
        base={base}
        restaurantId={restaurantId}
        orderId={o.id}
        numero={o.number}
        computadorAcordado={computadorAcordado}
        reprintAction={reprintAction}
        markPrintedAction={markPrintedAction}
        variante="secondary"
      />
      <Link href={`${base}/${o.id}`} className={buttonClasses("secondary", "sm")}>
        <ExternalLink className="size-4" aria-hidden="true" />
        Abrir pedido
      </Link>
    </div>
  );
}
