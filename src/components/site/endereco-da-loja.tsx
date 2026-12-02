"use client";

import { MapPin } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/cn";

// O alfinete do endereço, na linha do nome do restaurante.
//
// Era uma dupla -- alfinete e relógio -- numa linha própria abaixo do
// nome. Em 02/12/2026 ele tirou o relógio e pediu os dois restantes (este
// e o Instagram) na linha do nome, para a linha de baixo acabar e o
// cardápio subir. Com o relógio foram embora os horários da semana; quem
// diz se dá para pedir agora é o selo de aberto/fechado em cima da foto.
//
// O arroba saiu de dentro deste painel: ele virou ícone próprio ao lado,
// porque um atalho que leva para fora não precisa de um toque antes.
//
// O painel abre com `w-full` de propósito. Ele é irmão do nome dentro de
// um flex que quebra linha, então a largura cheia o joga para a linha
// seguinte em vez de espremê-lo ao lado do nome.
//
// E com `order-last`, porque sem isso ele quebrava a linha no meio dos
// ícones: nasce aqui, logo depois do botão que o abre (que é a ordem certa
// para quem ouve a tela), mas o Instagram vem depois dele no código e ia
// parar embaixo do painel. A ordem visual conserta isso sem trocar a do
// código.
export function EnderecoDaLoja({ endereco, pagamento }: { endereco: string | null; pagamento: string }) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-label="Endereço e pagamento"
        title="Endereço e pagamento"
        className={cn(
          "mb-1 grid size-9 shrink-0 place-items-center rounded-full border transition-colors [&_svg]:size-4",
          aberto ? "border-brand bg-brand text-brand-ink" : "border-line-strong bg-transparent text-brand hover:border-brand/60",
        )}
      >
        <MapPin aria-hidden="true" />
      </button>

      {aberto && (
        <div className="order-last mt-2 flex w-full flex-col gap-3 rounded-card border border-line bg-surface px-4 py-4 text-sm text-muted">
          {endereco && (
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              {endereco}
            </p>
          )}
          <p>
            <span className="font-bold text-ink">Pagamento:</span> {pagamento}.
          </p>
        </div>
      )}
    </>
  );
}
