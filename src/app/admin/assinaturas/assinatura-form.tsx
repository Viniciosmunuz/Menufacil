"use client";

import { useActionState } from "react";

import { Alert } from "@/components/ui/alert";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MoneyInput, centsToInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";

import { salvarAssinatura, type EstadoDoForm } from "./actions";

export const CICLOS = [
  { dias: 30, nome: "Mensal" },
  { dias: 90, nome: "Trimestral" },
  { dias: 180, nome: "Semestral" },
  { dias: 365, nome: "Anual" },
];

export type AssinaturaDoForm = {
  id: string;
  nome: string;
  nota: string | null;
  valorCents: number;
  cicloDias: number;
  /** já no formato do campo (aaaa-mm-dd): a conversão é do servidor */
  venceEmCampo: string;
};

export function AssinaturaForm({ a, hoje }: { a?: AssinaturaDoForm; hoje: string }) {
  const [state, action] = useActionState<EstadoDoForm, FormData>(salvarAssinatura, {});
  const chave = a?.id ?? "novo";

  return (
    <form action={action} className="flex flex-col gap-4">
      {a && <input type="hidden" name="id" value={a.id} />}
      {state.error && <Alert tone="danger">{state.error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor={`nome-${chave}`}>
          <Input id={`nome-${chave}`} name="nome" defaultValue={a?.nome} required maxLength={80} />
        </Field>
        <Field label="Valor" htmlFor={`valor-${chave}`}>
          <MoneyInput id={`valor-${chave}`} name="valor" defaultValue={a ? centsToInput(a.valorCents) : ""} required />
        </Field>
        <Field label="Ciclo" htmlFor={`ciclo-${chave}`}>
          <Select id={`ciclo-${chave}`} name="cicloDias" defaultValue={String(a?.cicloDias ?? 30)}>
            {CICLOS.map((c) => (
              <option key={c.dias} value={c.dias}>
                {c.nome}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Próximo vencimento" htmlFor={`vence-${chave}`}>
          <Input id={`vence-${chave}`} name="venceEm" type="date" defaultValue={a?.venceEmCampo ?? hoje} required />
        </Field>
      </div>

      <Field label="Nota" htmlFor={`nota-${chave}`}>
        <Textarea id={`nota-${chave}`} name="nota" defaultValue={a?.nota ?? ""} maxLength={300} />
      </Field>

      <div>
        <SubmitButton variant="primary">{a ? "Salvar" : "Adicionar"}</SubmitButton>
      </div>
    </form>
  );
}
