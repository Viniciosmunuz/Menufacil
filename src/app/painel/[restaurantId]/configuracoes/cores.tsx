import { Check } from "lucide-react";

import { cn } from "@/lib/cn";
import { TEMAS } from "@/lib/temas";

import { salvarTema } from "../restaurante/actions";

/**
 * A escolha da paleta.
 *
 * Uma amostra por tema, do tamanho de um cartão: o dono reconhece a cor
 * pelo olho, não pelo nome. Clicar já salva -- não há botão Salvar porque
 * não há nada para preencher, e a escolha aparece na tela inteira no mesmo
 * instante.
 *
 * Vale para o painel e para o cardápio do cliente, que é o que o dono quer
 * quando pede "as cores da minha marca".
 */
export function Cores({ restaurantId, atual }: { restaurantId: string; atual: string }) {
  return (
    <form action={salvarTema} className="flex flex-wrap gap-3">
      <input type="hidden" name="restaurantId" value={restaurantId} />
      {TEMAS.map((t) => {
        const escolhido = t.chave === atual;
        return (
          <button
            key={t.chave}
            type="submit"
            name="tema"
            value={t.chave}
            aria-pressed={escolhido}
            className={cn(
              "flex min-w-56 flex-1 basis-56 items-center gap-3 rounded-card border p-3 text-left",
              escolhido ? "border-brand ring-2 ring-brand" : "border-line hover:border-line-strong",
            )}
          >
            {/* A amostra não usa os tokens de propósito: ela mostra as cores
                do tema que o dono ainda NÃO escolheu, e token nenhum teria
                esse valor na tela em que ela está sendo desenhada. */}
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-control border border-line"
              style={{ background: t.amostra.fundo }}
            >
              <span className="flex size-8 items-center justify-center rounded-md" style={{ background: t.amostra.cartao }}>
                <span className="size-4 rounded-full" style={{ background: t.amostra.acao }} />
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-extrabold">
                {t.nome}
                {escolhido && <Check className="size-4 text-brand" aria-hidden="true" />}
              </span>
              <span className="block text-sm text-muted">{t.descricao}</span>
            </span>
          </button>
        );
      })}
    </form>
  );
}
