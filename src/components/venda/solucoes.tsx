"use client";

import { Check } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/cn";

import { SOLUCOES, type Solucao } from "./conteudo";
import { Celular, Notebook, TELAS, ViaImpressa } from "./mockups";

// "Delivery, salão e balcão no mesmo cardápio": as abas com as soluções.
//
// Cada aba mostra, lado a lado, o que aquela parte do sistema faz (todas
// as frases à vista) e as telas reais dela nos aparelhos.
//
// Até 17/12/2026 as frases passavam sozinhas, uma por vez, cada uma com uma
// foto de banco de imagens. Ele achou que dava cara de amador e pediu para
// tirar as fotos: agora só aparece o sistema, e nada troca sozinho.

/** as telas de cada aba, montadas no palco */
function Palco({ id }: { id: Solucao["id"] }) {
  switch (id) {
    case "delivery":
      return (
        <div className="absolute top-7 left-1/2 w-[11.5rem] -translate-x-1/2 sm:top-9 sm:w-[13.5rem]">
          <Celular tela={TELAS.cardapio} sizes="14rem" />
        </div>
      );
    case "salao":
      return (
        <>
          <div className="absolute top-8 left-[7%] w-[44%] max-w-[12rem] -rotate-3 sm:left-[16%]">
            <Celular tela={TELAS.salao} sizes="12rem" />
          </div>
          <div className="absolute top-16 right-[7%] w-[42%] max-w-[11.5rem] rotate-3 sm:right-[16%]">
            <Celular tela={TELAS.comanda} sizes="12rem" />
          </div>
        </>
      );
    case "impressao":
      return (
        <div className="absolute top-6 left-1/2 w-[12.5rem] -translate-x-1/2 -rotate-2 sm:top-8 sm:w-[14rem]">
          <ViaImpressa />
        </div>
      );
    case "painel":
      return (
        <>
          <div className="absolute top-9 left-[5%] w-[80%] sm:left-[8%] sm:w-[72%]">
            <Notebook tela={TELAS.computador} sizes="(min-width: 768px) 32rem, 80vw" />
          </div>
          <div className="absolute top-20 right-[5%] w-[30%] max-w-[9rem] sm:right-[9%]">
            <Celular tela={TELAS.painel} sizes="9rem" />
          </div>
        </>
      );
  }
}

export function Solucoes() {
  const [aba, setAba] = useState(0);
  const atual = SOLUCOES[aba];
  const Icone = atual.icon;

  return (
    <div>
      <div
        role="tablist"
        aria-label="Partes do sistema"
        className="mx-auto flex w-full max-w-md gap-0.5 rounded-full border border-line bg-bg p-1 sm:w-auto sm:max-w-none sm:justify-center sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0"
      >
        {SOLUCOES.map((s, i) => {
          const Icon = s.icon;
          const ativa = i === aba;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              aria-controls="solucao-painel"
              onClick={() => setAba(i)}
              className={cn(
                "flex h-9 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-1 text-[0.78rem] font-semibold transition-colors sm:h-10 sm:flex-none sm:px-4 sm:text-[0.88rem]",
                ativa
                  ? "border-ink bg-ink text-white"
                  : "border-transparent bg-transparent text-muted hover:text-ink sm:border-line sm:bg-bg sm:hover:border-line-strong",
              )}
            >
              <Icon className="hidden size-4 sm:block" aria-hidden="true" />
              <span className="sm:hidden">{s.curto ?? s.nome}</span>
              <span className="hidden sm:inline">{s.nome}</span>
            </button>
          );
        })}
      </div>

      <div
        id="solucao-painel"
        role="tabpanel"
        className="mx-auto mt-8 grid max-w-5xl overflow-hidden rounded-[1.25rem] border border-line bg-bg shadow-[0_30px_60px_-45px_rgb(29_32_38/0.45)] sm:mt-10 md:grid-cols-[0.95fr_1.05fr]"
      >
        <div className="p-7 sm:p-9">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
            <Icone className="size-5" aria-hidden="true" />
          </span>
          <h3 className="mt-5 text-[1.4rem] leading-tight font-bold">{atual.titulo}</h3>
          <ul className="mt-6 flex flex-col gap-4">
            {atual.frases.map((f) => (
              <li key={f} className="flex items-start gap-3 text-[0.98rem] leading-snug text-ink/85">
                <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                  <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <div
          aria-hidden="true"
          className="relative h-[22rem] border-t border-line bg-[radial-gradient(90%_70%_at_80%_100%,rgb(249_104_11/0.16),transparent_65%),linear-gradient(160deg,#f7f1e9,#efe5d8)] sm:h-[26rem] md:h-auto md:min-h-[27rem] md:border-t-0 md:border-l"
        >
          <Palco id={atual.id} />
        </div>
      </div>
    </div>
  );
}
