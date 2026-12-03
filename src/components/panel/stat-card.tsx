import { TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";

// Os números do alto da visão geral.
//
// Duas formas da mesma coisa, e a tela escolhe pela largura.
//
// **No computador**, um cartão por número, com ícone: há espaço de sobra
// na linha, e o ícone separa dinheiro de pedido de gente num relance.
//
// **No celular**, um bloco só, com os números em duas colunas separadas
// por fios. Em cartões soltos, seis números custavam duas telas de
// rolagem antes de chegar em qualquer lista -- e eles existem justamente
// para serem lidos de uma vez, na hora em que a tela abre. O que foi
// cortado ali é moldura e ícone, não informação: seis bordas, seis
// sombras, seis blocos de respiro e seis ícones de 36px, que numa coluna
// de meia tela já não separavam nada.

/**
 * A cor do ícone.
 *
 * Com quatro ou cinco cartões lado a lado, tudo laranja vira uma parede: o
 * olho não separa um número do outro e acaba lendo todos ou nenhum. Um tom
 * por assunto -- dinheiro, pedido, tempo, gente -- devolve a diferença sem
 * pintar a tela inteira.
 */
const TONS = {
  brand: "bg-brand-soft text-brand",
  info: "bg-info/12 text-info",
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  // as duas sem recado, para os cartões que não falam de dinheiro nem de
  // erro: ver o globals.css
  agua: "bg-agua/12 text-agua",
  uva: "bg-uva/12 text-uva",
} as const;

export type Numero = {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  hint?: string;
  href?: string;
  /** quanto mudou contra ontem, em porcento; null quando não dá para comparar */
  variacao?: number | null;
  tom?: keyof typeof TONS;
};

function Variacao({ variacao, longo }: { variacao: number; longo?: boolean }) {
  const subiu = variacao > 0;
  return (
    <p className={cn("flex items-start gap-1 text-xs font-bold", subiu ? "text-success" : "text-danger")}>
      {subiu ? (
        <TrendingUp className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <TrendingDown className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {subiu ? "+" : ""}
        {variacao}% que ontem
        {/* a metade final só aparece com espaço: numa coluna de meia tela,
            "que ontem" já diz contra o que se está comparando */}
        {longo && <span className="hidden sm:inline"> a esta hora</span>}
      </span>
    </p>
  );
}

/** o número sozinho, sem moldura: o miolo das células do celular */
function Celula({ n }: { n: Numero }) {
  const miolo = (
    <>
      <p className="text-sm font-semibold text-muted">{n.label}</p>
      <p className="mt-0.5 text-xl font-extrabold tabular-nums">{n.value}</p>
      {typeof n.variacao === "number" && n.variacao !== 0 && <Variacao variacao={n.variacao} />}
      {n.hint && <p className="text-xs text-faint">{n.hint}</p>}
    </>
  );

  if (!n.href) return <div>{miolo}</div>;
  // o bloco inteiro é o alvo do toque, e não só a linha do número
  return (
    <Link href={n.href} className="block -mx-2 rounded-control px-2 active:bg-surface-2">
      {miolo}
    </Link>
  );
}

export function StatCard({ label, value, icon, hint, href, variacao, tom = "brand" }: Numero) {
  const miolo = (
    <>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-full [&_svg]:size-5", TONS[tom])}>{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{value}</p>
        {typeof variacao === "number" && variacao !== 0 && <Variacao variacao={variacao} longo />}
        {hint && <p className="mt-0.5 text-xs text-faint">{hint}</p>}
      </div>
    </>
  );

  const fora = "flex items-start gap-4";

  if (!href) return <Card className={fora}>{miolo}</Card>;

  return (
    <Link
      href={href}
      className={cn(fora, "rounded-card border border-line bg-surface p-6 transition-colors hover:border-line-strong")}
    >
      {miolo}
    </Link>
  );
}

/**
 * Os números do alto, na forma certa para a largura da tela.
 *
 * `extra` é o cartão do suporte, que não é um número e por isso não cabe
 * na grade: no computador ele ocupa a sobra da linha, e no celular vai
 * inteiro abaixo do bloco.
 */
export function StatGrid({ numeros, extra }: { numeros: Numero[]; extra?: ReactNode }) {
  return (
    <>
      {/* celular: um bloco só, duas colunas.
          Num número ímpar, o último ocupa a linha inteira em vez de deixar
          meia linha vazia ao lado dele. */}
      <Card className="grid grid-cols-2 gap-x-4 gap-y-5 sm:hidden [&>*:last-child:nth-child(odd)]:col-span-2">
        {numeros.map((n) => (
          <Celula key={n.label} n={n} />
        ))}
      </Card>

      {/* computador: um cartão por número */}
      <div className="hidden gap-4 sm:grid sm:grid-cols-2 xl:grid-cols-4">
        {numeros.map((n) => (
          <StatCard key={n.label} {...n} />
        ))}
        {extra}
      </div>

      <div className="sm:hidden">{extra}</div>
    </>
  );
}
