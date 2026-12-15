"use client";

import { useState } from "react";
import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

import { definirTaxaDeServico, type SalaoFormState } from "./actions";

// A taxa de serviço da casa.
//
// Uma chave e um número, porque é essa a decisão: a casa cobra ou não
// cobra, e quanto. Ligada, toda mesa que abrir daqui em diante já nasce
// com a taxa na conta, com o percentual escrito na comanda e no papel.
//
// Mexer aqui não toca em mesa aberta. Quem já está sentado fica com a
// taxa que pegou ao sentar -- mudar a conta de quem está comendo é o tipo
// de surpresa que o cliente descobre na hora de pagar.

export function TaxaForm({ restaurantId, atual, maximo }: { restaurantId: string; atual: number; maximo: number }) {
  const [state, action] = useActionState<SalaoFormState, FormData>(definirTaxaDeServico, {});
  const [liga, setLiga] = useState(atual > 0);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="restaurantId" value={restaurantId} />

      <label className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-extrabold">Cobrar taxa de serviço</span>
          <span className="block text-sm text-muted">Só nas mesas. Quem senta no balcão não paga.</span>
        </span>
        <input
          type="checkbox"
          name="liga"
          checked={liga}
          onChange={(e) => setLiga(e.target.checked)}
          className="size-6 shrink-0 accent-[var(--color-brand)]"
        />
      </label>

      {liga && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-24">
            <Input
              type="number"
              name="percent"
              min={1}
              max={maximo}
              defaultValue={atual > 0 ? atual : 10}
              aria-label="Taxa de serviço, em porcento"
              className="h-12 text-center text-lg font-extrabold tabular-nums"
            />
          </div>
          <span className="text-lg font-extrabold">%</span>
        </div>
      )}

      <div>
        <SubmitButton variant="secondary" pendingText="Salvando...">
          Salvar
        </SubmitButton>
      </div>

      {state.error && <Alert tone="danger">{state.error}</Alert>}
      {state.ok && state.message && <Alert tone="success">{state.message}</Alert>}
    </form>
  );
}
