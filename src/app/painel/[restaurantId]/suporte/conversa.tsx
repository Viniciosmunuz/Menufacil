"use client";

import { Send } from "lucide-react";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";

import { responderNoChamado, type SuporteFormState } from "./actions";

// A conversa de um chamado, no painel do dono.
//
// Mesma forma da conversa da Lia e da do pedido: o que vem do MenuFácil
// à esquerda, o que o restaurante escreveu à direita. Quem já usou o
// WhatsApp sabe ler isto sem ninguém explicar.

export type Fala = { id: string; autor: "DONO" | "MENUFACIL"; texto: string; quando: string };

export function Conversa({ restaurantId, ticketId, falas }: { restaurantId: string; ticketId: string; falas: Fala[] }) {
  const [estado, responder] = useActionState<SuporteFormState, FormData>(responderNoChamado, {});

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {falas.map((f) => (
          <div
            key={f.id}
            className={cn(
              "max-w-[85%] whitespace-pre-wrap rounded-control px-3 py-2 text-sm",
              f.autor === "MENUFACIL" ? "self-start bg-brand-soft text-ink" : "self-end bg-surface-2",
            )}
          >
            {f.texto}
          </div>
        ))}
      </div>

      <form action={responder} className="flex flex-col gap-2">
        <input type="hidden" name="restaurantId" value={restaurantId} />
        <input type="hidden" name="ticketId" value={ticketId} />
        <Textarea name="texto" rows={2} maxLength={2000} placeholder="Escreva uma resposta" aria-label="Resposta" />
        {estado.error && <Alert tone="danger">{estado.error}</Alert>}
        <div>
          <SubmitButton pendingText="Enviando...">
            <Send className="size-4" aria-hidden="true" />
            Responder
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
