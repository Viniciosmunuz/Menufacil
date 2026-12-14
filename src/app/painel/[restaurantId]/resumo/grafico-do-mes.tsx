import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";

import type { DiaDoRelatorio } from "@/server/relatorio";

/**
 * O mês dia a dia.
 *
 * O gráfico dos sete dias não servia aqui: ele escreve o valor em cima de
 * cada ponto, e trinta e um valores lado a lado viram um borrão. Num mês
 * a pergunta também é outra -- não "quanto foi na terça", e sim "onde
 * estão os picos" --, e para isso a barra responde melhor que a curva.
 *
 * Sem JavaScript: é desenho, não ferramenta. O valor de cada dia vive no
 * `title`, que o dedo alcança segurando e o mouse mostra parado.
 */

/** os dias do mês, inclusive os sem venda: o buraco é informação */
export function todosOsDias(competencia: string, vendidos: DiaDoRelatorio[]) {
  const [ano, mes] = competencia.split("-").map(Number);
  const quantos = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const porKey = new Map(vendidos.map((d) => [d.key, d]));
  return Array.from({ length: quantos }, (_, i) => {
    const key = `${competencia}-${String(i + 1).padStart(2, "0")}`;
    return porKey.get(key) ?? { key, pedidos: 0, centavos: 0 };
  });
}

export function GraficoDoMes({ competencia, dias }: { competencia: string; dias: DiaDoRelatorio[] }) {
  const todos = todosOsDias(competencia, dias);
  const maior = Math.max(...todos.map((d) => d.centavos), 1);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-32 items-end gap-[2px] sm:h-40">
        {todos.map((d) => {
          const dia = Number(d.key.slice(-2));
          const altura = d.centavos === 0 ? 2 : Math.max(4, Math.round((d.centavos / maior) * 100));
          return (
            <span
              key={d.key}
              title={`Dia ${dia}: ${d.pedidos} ${d.pedidos === 1 ? "pedido" : "pedidos"}, ${formatCents(d.centavos)}`}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <span
                className={cn("w-full rounded-t-sm", d.centavos === 0 ? "bg-line" : "bg-brand")}
                style={{ height: `${altura}%` }}
              />
            </span>
          );
        })}
      </div>

      {/* de cinco em cinco: trinta e um números embaixo não se leem */}
      <div className="flex gap-[2px]" aria-hidden="true">
        {todos.map((d) => {
          const dia = Number(d.key.slice(-2));
          return (
            <span key={d.key} className="min-w-0 flex-1 text-center text-[0.6rem] leading-none font-bold text-faint tabular-nums">
              {dia === 1 || dia % 5 === 0 ? dia : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}
