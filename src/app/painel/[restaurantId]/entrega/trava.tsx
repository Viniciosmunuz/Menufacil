"use client";

import { Lock } from "lucide-react";
import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/submit-button";

import { abrirPagamentos, type EntregaState } from "./actions";

// A porta da tela de Pagamentos.
//
// Ocupa a tela toda em vez de ser uma janela por cima: janela some com um
// toque fora dela, e o que estaria atrás já teria sido desenhado e
// enviado para o navegador. Aqui não há nada atrás -- o servidor não lê o
// caixa do mês enquanto a senha não vem.
//
// Três linhas e um campo. O selo diz do que se trata antes de qualquer
// palavra, e o nome da tela fica na linha miúda de cima, para não repetir
// o cabeçalho que esta trava substitui.

export function Trava({ restaurantId, admin }: { restaurantId: string; admin: boolean }) {
  const [state, action] = useActionState<EntregaState, FormData>(abrirPagamentos, {});

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-8">
      <div className="w-full max-w-xs text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
          <Lock className="size-7" aria-hidden="true" />
        </span>

        <p className="mt-5 text-[0.7rem] font-extrabold tracking-widest text-faint uppercase">Pagamentos</p>
        <h1 className="mt-1 text-xl leading-tight font-extrabold">Digite a senha</h1>
        <p className="mt-1.5 text-sm text-muted">
          {admin ? "A sua, de admin, ou a de um dono daqui." : "A mesma senha de entrar no painel."}
        </p>

        <form action={action} className="mt-6 flex flex-col gap-3">
          <input type="hidden" name="restaurantId" value={restaurantId} />
          {/* o navegador não guarda nem oferece esta senha: o computador do
              balcão é de todo mundo, e senha salva aqui anula a trava */}
          <input
            name="senha"
            type="password"
            autoComplete="off"
            autoFocus
            required
            aria-label="Senha"
            placeholder="••••••••"
            className="h-12 w-full rounded-control border border-line bg-surface-2 text-center text-lg tracking-widest outline-none placeholder:tracking-[0.3em] placeholder:text-faint focus:border-brand focus:bg-surface"
          />
          <SubmitButton className="h-12 w-full">Abrir</SubmitButton>
          {/* o erro embaixo do botão, e não entre o campo e ele: ali empurra
              o botão para baixo bem na hora em que a pessoa vai tocar nele */}
          {state.error && <p className="text-sm font-semibold text-danger">{state.error}</p>}
        </form>
      </div>
    </div>
  );
}
