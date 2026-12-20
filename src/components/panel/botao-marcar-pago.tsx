"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

// O botão "Pix pago por fora", no pedido que espera o Pix do Mercado Pago
// (da Lia ou do cardápio).
//
// O cliente pagou por fora (o Pix do Mercado Pago deu problema e o
// atendente mandou a chave na mão) e quem está no balcão dá baixa aqui, sem
// refazer o pedido.
//
// Começou como um cifrão pequeno ao lado do passo. Pedido dele em
// 20/12/2026: virou um botão do mesmo tamanho dos de passo ("Aceitar
// pedido", "Entregue"), com o texto escrito para quem olha o painel
// entender sem adivinhar o desenho -- mas contornado em verde, e não cheio
// em laranja, porque não é o passo do dia a dia.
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
  className,
}: {
  orderId: string;
  hidden?: Record<string, string>;
  action: (formData: FormData) => Promise<void>;
  size?: "sm" | "md";
  /** classes do formulário, para quem monta a grade (o pedido aberto no celular) */
  className?: string;
}) {
  const [perguntando, setPerguntando] = useState(false);

  return (
    <form action={action} className={cn("flex", className)}>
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
        // a mesma largura dos botões de passo da lista, da largura de
        // tablet em diante; no celular ocupa a meia linha dele
        <button
          type="button"
          onClick={() => setPerguntando(true)}
          title="Marcar como pago (Pix recebido por fora)"
          className={cn(
            "inline-flex w-full items-center justify-center rounded-control border border-success/50 font-bold whitespace-nowrap text-success transition-colors hover:bg-success/10 sm:w-auto sm:min-w-44",
            size === "md" ? "h-11 px-5 text-[0.95rem]" : "h-9 px-3.5 text-sm",
          )}
        >
          Pix pago por fora
        </button>
      )}
    </form>
  );
}
