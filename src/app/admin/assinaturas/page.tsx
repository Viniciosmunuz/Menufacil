import { CreditCard, Pencil, Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/panel/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Gaveta } from "@/components/ui/gaveta";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";
import { CICLOS } from "@/lib/labels";
import { requireAdmin } from "@/server/auth/dal";
import { assinaturas, porMes, quandoVence, type AssinaturaNaTela } from "@/server/assinaturas";

import { alternarAtiva, apagarAssinatura, marcarPaga } from "./actions";
import { AssinaturaForm } from "./assinatura-form";

export const metadata: Metadata = { title: "Assinaturas" };

const nomeDoCiclo = (dias: number) => CICLOS.find((c) => c.dias === dias)?.nome ?? `A cada ${dias} dias`;

/** a data no formato que o campo do navegador entende */
const paraOCampo = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const TOM = {
  vencida: { badge: "danger", borda: "border-danger" },
  "vence-logo": { badge: "warning", borda: "border-warning" },
  "em-dia": { badge: "success", borda: "border-line" },
  desligada: { badge: "neutral", borda: "border-line" },
} as const;

/** o que o formulário precisa, com a data já convertida aqui no servidor */
const paraOForm = (a: AssinaturaNaTela) => ({
  id: a.id,
  nome: a.nome,
  nota: a.nota,
  valorCents: a.valorCents,
  cicloDias: a.cicloDias,
  venceEmCampo: paraOCampo(a.venceEm),
});

/**
 * O que a plataforma paga para ficar de pé.
 *
 * Esquecer uma destas não derruba uma tela: derruba o MenuFácil inteiro,
 * para todos os restaurantes ao mesmo tempo, e só se descobre pelo cliente
 * ligando. A tela existe para isso não depender da memória dele.
 */
export default async function AdminAssinaturasPage() {
  await requireAdmin();
  const lista = await assinaturas();
  const mensal = porMes(lista);
  const hoje = paraOCampo(new Date());
  const atencao = lista.filter((a) => a.estado === "vencida" || a.estado === "vence-logo");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Assinaturas"
        description={
          lista.length > 0 ? (
            <>
              <strong className="text-ink">{formatCents(mensal)}</strong> por mês, somando o que está ligado
            </>
          ) : undefined
        }
      />

      {atencao.length > 0 && (
        <Card className={cn("border-l-4", atencao.some((a) => a.estado === "vencida") ? "border-l-danger" : "border-l-warning")}>
          <div className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              {atencao.map((a) => (
                <p key={a.id} className="text-sm">
                  <strong>{a.nome}</strong> {quandoVence(a.dias)} — {formatCents(a.valorCents)}
                </p>
              ))}
            </div>
          </div>
        </Card>
      )}

      {lista.length === 0 ? (
        <EmptyState
          icon={<CreditCard />}
          title="Nenhuma assinatura cadastrada"
        >
          Vercel, uazapi, domínio, Anthropic: o que a plataforma paga para funcionar.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {lista.map((a) => {
            const tom = TOM[a.estado];
            return (
              <Card key={a.id} className={cn("border-l-4", tom.borda.replace("border-", "border-l-"), !a.ativa && "opacity-60")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold">{a.nome}</h2>
                      {a.ativa ? (
                        <Badge tone={tom.badge}>{quandoVence(a.dias)}</Badge>
                      ) : (
                        <Badge tone="neutral">Desligada</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {formatCents(a.valorCents)} · {nomeDoCiclo(a.cicloDias)} ·{" "}
                      {a.venceEm.toLocaleDateString("pt-BR")}
                    </p>
                    {a.nota && <p className="mt-2 text-sm text-muted">{a.nota}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.ativa && (
                      <form action={marcarPaga}>
                        <input type="hidden" name="id" value={a.id} />
                        <SubmitButton variant="secondary" size="sm" pendingText="...">
                          Paguei
                        </SubmitButton>
                      </form>
                    )}
                    <form action={alternarAtiva}>
                      <input type="hidden" name="id" value={a.id} />
                      <SubmitButton variant="ghost" size="sm" pendingText="...">
                        {a.ativa ? "Desligar" : "Ligar"}
                      </SubmitButton>
                    </form>
                  </div>
                </div>

                <Gaveta titulo="Editar" icone={<Pencil />} className="mt-4">
                  <div className="flex flex-col gap-4">
                    <AssinaturaForm a={paraOForm(a)} hoje={hoje} />
                    <form action={apagarAssinatura}>
                      <input type="hidden" name="id" value={a.id} />
                      <ConfirmButton confirmText="Apagar mesmo" size="sm">
                        Apagar
                      </ConfirmButton>
                    </form>
                  </div>
                </Gaveta>
              </Card>
            );
          })}
        </div>
      )}

      <Gaveta titulo="Adicionar assinatura" icone={<Plus />} aberta={lista.length === 0}>
        <AssinaturaForm hoje={hoje} />
      </Gaveta>
    </div>
  );
}
