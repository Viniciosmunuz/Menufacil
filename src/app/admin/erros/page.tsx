import { CircleCheck, RotateCcw, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/panel/page-header";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/server/auth/dal";

import { limparResolvidos, reabrirErro, resolverErro } from "./actions";

export const metadata: Metadata = { title: "Erros" };

/** quanto tempo faz, em palavras curtas: "agora", "12 min", "3 h", "2 d" */
function faz(quando: Date) {
  const min = Math.round((Date.now() - quando.getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

/**
 * O que quebrou em produção, agrupado pela causa.
 *
 * O celular é o alarme; esta tela é onde se conserta. Ela é do admin e
 * só dele: o dono do restaurante nunca vê nada disto.
 */
export default async function AdminErrosPage({ searchParams }: PageProps<"/admin/erros">) {
  await requireAdmin();
  const sp = await searchParams;
  const verResolvidos = sp.ver === "resolvidos";

  const [erros, abertos, resolvidos] = await Promise.all([
    db.erroDoSistema.findMany({
      where: { resolvido: verResolvidos },
      orderBy: { ultimaEm: "desc" },
      take: 100,
    }),
    db.erroDoSistema.count({ where: { resolvido: false } }),
    db.erroDoSistema.count({ where: { resolvido: true } }),
  ]);

  // os restaurantes citados, para mostrar o nome em vez do id
  const ids = [...new Set(erros.flatMap((e) => (e.restaurantId ? [e.restaurantId] : [])))];
  const nomes = new Map(
    ids.length === 0
      ? []
      : (await db.restaurant.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [
          r.id,
          r.name,
        ]),
  );

  const abas = [
    { href: "/admin/erros", label: "Abertos", count: abertos, active: !verResolvidos },
    { href: "/admin/erros?ver=resolvidos", label: "Resolvidos", count: resolvidos, active: verResolvidos },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Erros"
        description="O que quebrou em produção, uma linha por causa. O celular avisa; aqui se conserta."
      />

      <nav className="flex flex-wrap items-center gap-2" aria-label="Filtrar erros">
        {abas.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            aria-current={a.active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-bold",
              a.active ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            {a.label}
            <span className="tabular-nums opacity-70">{a.count}</span>
          </Link>
        ))}

        {verResolvidos && resolvidos > 0 && (
          <form action={limparResolvidos} className="ml-auto">
            <ConfirmButton
              confirmText={resolvidos === 1 ? "Sim, excluir" : `Sim, excluir os ${resolvidos}`}
              variant="outline"
              size="sm"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Limpar resolvidos
            </ConfirmButton>
          </form>
        )}
      </nav>

      {erros.length === 0 ? (
        <EmptyState
          icon={verResolvidos ? <CircleCheck /> : <ShieldCheck />}
          title={verResolvidos ? "Nada resolvido ainda" : "Nenhum erro aberto"}
        >
          {verResolvidos
            ? "O que você marcar como resolvido aparece aqui."
            : "O sistema não registrou nenhuma falha. Quando registrar, ela aparece aqui e apita no seu celular."}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {erros.map((e) => (
            <li key={e.id} className="rounded-card border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <TriangleAlert
                    className={cn("mt-0.5 size-5 shrink-0", verResolvidos ? "text-faint" : "text-danger")}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    {/* a mensagem crua, inteira e selecionável: é o que se
                        copia para procurar no código */}
                    <p className="font-bold break-words">{e.mensagem}</p>
                    <p className="mt-0.5 text-sm break-all text-muted">
                      {e.rota ?? "sem rota"} · {e.origem}
                      {e.restaurantId && ` · ${nomes.get(e.restaurantId) ?? e.restaurantId}`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {e.vezes > 1 && <Badge tone={e.vezes >= 20 ? "danger" : "warning"}>{e.vezes}×</Badge>}
                  <form action={verResolvidos ? reabrirErro : resolverErro}>
                    <input type="hidden" name="id" value={e.id} />
                    <SubmitButton variant="outline" size="sm" pendingText="...">
                      {verResolvidos ? (
                        <>
                          <RotateCcw className="size-4" aria-hidden="true" />
                          Reabrir
                        </>
                      ) : (
                        <>
                          <CircleCheck className="size-4" aria-hidden="true" />
                          Resolvido
                        </>
                      )}
                    </SubmitButton>
                  </form>
                </div>
              </div>

              <p className="mt-2 text-xs text-faint tabular-nums">
                última há {faz(e.ultimaEm)} · {formatDateTime(e.ultimaEm)}
                {e.vezes > 1 && ` · primeira ${formatDateTime(e.primeiraEm)}`}
              </p>

              {e.pilha && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-bold text-muted hover:text-ink">
                    Ver onde aconteceu
                  </summary>
                  <pre className="mt-2 overflow-x-auto rounded-control bg-surface-2 p-3 text-xs leading-relaxed text-muted">
                    {e.pilha}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
