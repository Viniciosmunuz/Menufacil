"use client";

import { CircleDollarSign } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

// O cifrãozinho ao lado do passo, no pedido que espera o Pix do Mercado Pago (da Lia ou do cardápio).
//
// O cliente pagou por fora (o Pix do Mercado Pago deu problema e o
// atendente mandou a chave na mão) e quem está no balcão dá baixa aqui, sem
// refazer o pedido. Pequeno de propósito: é o caso raro, e não pode
// disputar o olho com o botão do dia a dia.
//
// Dois toques, como o "Cancelar pedido": o primeiro só pergunta. Baixa de
// pagamento não se desfaz por aqui, e o pedido vai direto para a cozinha.

function Confirmar({ size }: { size: "sm" | "md" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size={size} disabled={pending} autoFocus>
      {pending ? "Aguarde..." : "Sim, já foi pago"}
    </Button>
  );
}

export function BotaoMarcarPago({
  orderId,
  hidden,
  action,
  size = "sm",
}: {
  orderId: string;
  hidden?: Record<string, string>;
  action: (formData: FormData) => Promise<void>;
  size?: "sm" | "md";
}) {
  const [perguntando, setPerguntando] = useState(false);

  return (
    <form action={action} className="inline-flex">
      <input type="hidden" name="orderId" value={orderId} />
      {Object.entries(hidden ?? {}).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      {perguntando ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <Confirmar size={size} />
          <Button variant="ghost" size={size} onClick={() => setPerguntando(false)}>
            Voltar
          </Button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setPerguntando(true)}
          title="Marcar como pago (Pix recebido por fora)"
          aria-label="Marcar como pago"
          className={cn(
            "grid shrink-0 place-items-center rounded-control border border-success/40 text-success transition-colors hover:bg-success/12",
            size === "md" ? "size-11" : "size-9",
          )}
        >
          <CircleDollarSign className="size-4" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
