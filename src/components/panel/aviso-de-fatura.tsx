"use client";

import { CalendarClock, X } from "lucide-react";
import { useSyncExternalStore } from "react";

import { competenciaLabel, type SituacaoDaCobranca } from "@/lib/cobranca";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";

// A mensalidade que está para vencer, na tela em que o restaurante passa o
// dia.
//
// O cartão de atraso vive na tela de Resumo e só aparece depois do
// vencimento -- quando o aviso já virou cobrança. Este chega antes, onde o
// balcão está: uma linha fina no alto dos pedidos, sem cor de alarme
// enquanto houver prazo.
//
// O X fecha, mas só até o aparelho fechar o aplicativo: a dispensa fica na
// sessão, não no aparelho. Quem fechou de manhã, no meio de um pedido,
// torna a ver amanhã -- é um lembrete de conta a pagar, e some sozinho
// quando o pagamento é registrado.
//
// Quantos dias antes: uma semana. Menos que isso não dá tempo de resolver
// num fim de semana, e mais que isso vira paisagem.
const DIAS = 7;

const CHAVE = "mf_fatura_dispensada";

// A dispensa fica na sessão do aparelho, e quem a lê é o React: sem isto, o
// primeiro desenho (que acontece no servidor) não sabe o que foi fechado, e
// o aviso piscava antes de sumir.
const ouvintes = new Set<() => void>();
const avisarOuvintes = () => ouvintes.forEach((f) => f());
const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => void ouvintes.delete(f);
};
const lerDispensada = () => {
  try {
    return sessionStorage.getItem(CHAVE);
  } catch {
    return null;
  }
};

export function AvisoDeFatura({ situacao }: { situacao: SituacaoDaCobranca }) {
  const mostrar =
    (situacao.estado === "a-vencer" && situacao.faltam <= DIAS) || situacao.estado === "vencido";
  // o que identifica este aviso: muda de mês e muda quando vence de vez,
  // e aí ele volta mesmo que tenha sido fechado
  const chave = mostrar ? `${situacao.competencia}:${situacao.estado}` : null;

  const dispensada = useSyncExternalStore(assinar, lerDispensada, () => null);

  if (!mostrar || !chave || dispensada === chave) return null;

  const fechar = () => {
    try {
      sessionStorage.setItem(CHAVE, chave);
    } catch {
      // navegador sem sessionStorage: o aviso volta na próxima tela
    }
    avisarOuvintes();
  };

  const vencido = situacao.estado === "vencido";
  const quando = vencido
    ? `venceu dia ${situacao.vence}`
    : situacao.faltam === 0
      ? `vence hoje, dia ${situacao.vence}`
      : `vence dia ${situacao.vence}, em ${situacao.faltam} ${situacao.faltam === 1 ? "dia" : "dias"}`;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-control border px-3 py-2 text-sm",
        vencido ? "border-danger/40 bg-danger/5 text-danger" : "border-line bg-surface-2 text-muted",
      )}
    >
      <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate">
        <span className="font-bold">{formatCents(situacao.centavos)}</span> de {competenciaLabel(situacao.competencia)}, {quando}.
      </p>
      <button
        type="button"
        onClick={fechar}
        className="grid size-7 shrink-0 place-items-center rounded-control hover:bg-surface-3"
        aria-label="Fechar aviso"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
