import { CreditCard, ExternalLink, KeyRound, Pencil, Sparkles, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/panel/page-header";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { TIME_ZONE, formatCents } from "@/lib/format";
import { CICLOS } from "@/lib/labels";
import { NOMES, SALDO_NO_CONSOLE, cotacaoDoDolar, dolares, emReais, gastoDaIa, totalDoBalde } from "@/server/anthropic";
import { assinaturas, porMes } from "@/server/assinaturas";
import { requireAdmin } from "@/server/auth/dal";
import { db } from "@/lib/db";
import { COTACAO_RESERVA, diaDe, emCentavosDeReal, inicioDoMes } from "@/server/ia/gasto-regras";

export const metadata: Metadata = { title: "Custo" };

const nomeDoCiclo = (dias: number) => CICLOS.find((c) => c.dias === dias)?.nome ?? `A cada ${dias} dias`;

/**
 * Quanto a plataforma custa este mês.
 *
 * Duas naturezas de conta, que antes viviam em telas separadas e nunca se
 * somavam:
 *
 * - **O fixo**, que chega igual todo mês e some do pensamento justamente
 *   por isso: Vercel, uazapi, domínio.
 * - **A Lia**, que varia com o uso e é a única que cresce quando o negócio
 *   cresce.
 *
 * Separadas, cada número parecia pequeno. A pergunta que importa -- "quanto
 * o MenuFácil me custa para ficar de pé?" -- só existe na soma, e ele
 * fazia essa soma de cabeça.
 *
 * O anual entra rateado por trinta dias, e não cheio: o domínio custa
 * R$ 40 uma vez por ano, e jogá-lo inteiro no mês do vencimento faria o
 * custo mentir onze meses por ano.
 */
export default async function AdminCustoPage() {
  await requireAdmin();

  const hoje = diaDe(new Date());
  const [lista, ia, cotacao, gastos, atendentes] = await Promise.all([
    assinaturas(),
    gastoDaIa(),
    cotacaoDoDolar(),
    // o gasto da Lia por restaurante no mês (ver `gasto-regras.ts`)
    db.iaGastoDia.findMany({
      where: { dia: { gte: inicioDoMes(hoje) } },
      select: { restaurantId: true, dia: true, microdolares: true },
    }),
    db.atendenteIa.findMany({
      where: { restaurant: { iaEnabled: true } },
      select: { restaurantId: true, tetoDiarioCentavos: true, restaurant: { select: { name: true } } },
    }),
  ]);
  const ligadas = lista.filter((a) => a.ativa);
  const fixoCents = porMes(lista);
  const iaCents = cotacao ? emReais(ia.noMes, cotacao.valor) : null;
  const total = iaCents === null ? null : fixoCents + iaCents;

  const porModelo = new Map<string, number>();
  for (const b of ia.baldes ?? [])
    for (const r of b.results) {
      const nome = r.model ? (NOMES[r.model] ?? r.model) : "Outros (busca, ferramentas)";
      porModelo.set(nome, (porModelo.get(nome) ?? 0) + Number(r.amount || 0));
    }
  const modelos = [...porModelo.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const dias = (ia.baldes ?? []).filter((b) => totalDoBalde(b) > 0).reverse();
  // a que mês tudo isto se refere: o fixo é o deste mês, e o gasto da Lia
  // é contado do dia 1 até hoje
  const mes = new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: TIME_ZONE });

  // por restaurante: hoje, o mês e o limite do dia, o que mais gasta primeiro
  const taxa = cotacao?.valor ?? COTACAO_RESERVA;
  const porRestaurante = atendentes
    .map((a) => {
      const dele = gastos.filter((g) => g.restaurantId === a.restaurantId);
      const hojeMicro = dele.find((g) => g.dia === hoje)?.microdolares ?? 0;
      const mesMicro = dele.reduce((s, g) => s + g.microdolares, 0);
      return {
        id: a.restaurantId,
        nome: a.restaurant.name,
        hoje: emCentavosDeReal(hojeMicro, taxa),
        mes: emCentavosDeReal(mesMicro, taxa),
        teto: a.tetoDiarioCentavos,
      };
    })
    .sort((x, y) => y.mes - x.mes);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Custo" description={mes} />

      {/* A soma é o cartão, e não mais uma linha de legenda debaixo do
          título. Fixo e Lia viviam em dois cartões do mesmo tamanho, cada
          um com o seu número grande, e o total -- que é a pergunta que faz
          abrir esta tela -- era o menor texto da página. Aqui eles viram as
          duas parcelas de um número só. */}
      <Card className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-bold text-muted">Total do mês</p>
          <p className="text-4xl font-extrabold tracking-tight text-brand tabular-nums sm:text-5xl">
            {total === null ? (
              <>
                {formatCents(fixoCents)} <span className="text-2xl text-muted sm:text-3xl">+ {dolares(ia.noMes)}</span>
              </>
            ) : (
              formatCents(total)
            )}
          </p>
        </div>
        {/* as duas naturezas, porque é a comparação que diz o que fazer:
            cortar fixo é negociar uma vez, cortar a IA é mexer no código */}
        <div className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-muted">
              <CreditCard className="size-4 text-faint" aria-hidden="true" />
              Fixo
            </p>
            <p className="text-xl font-extrabold tabular-nums sm:text-2xl">{formatCents(fixoCents)}</p>
            <p className="text-xs text-faint">
              {ligadas.length} assinatura{ligadas.length === 1 ? "" : "s"}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-muted">
              <Sparkles className="size-4 text-faint" aria-hidden="true" />
              Lia
            </p>
            <p className="text-xl font-extrabold tabular-nums sm:text-2xl">
              {iaCents === null ? dolares(ia.noMes) : formatCents(iaCents)}
            </p>
            <p className="text-xs text-faint">
              {dolares(ia.noMes)}
              {cotacao && ` · dólar a ${cotacao.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`}
            </p>
          </div>
        </div>
      </Card>

      {ia.semChave && (
        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <KeyRound className="size-5 text-brand" aria-hidden="true" />
            Falta a chave de administrador
          </h2>
          <p className="text-sm text-muted">
            Sem ela o gasto da Lia aparece como zero, e o total fica só com o fixo. Crie uma Admin API key no Console da
            Anthropic (Settings, Admin keys) e cadastre na Vercel com o nome{" "}
            <code className="font-bold text-ink">ANTHROPIC_ADMIN_KEY</code>. Não é a mesma chave que a IA usa.
          </p>
        </Card>
      )}

      {ia.erro && <Alert tone="danger">A Anthropic não devolveu o relatório: {ia.erro}</Alert>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">O fixo</h2>
            <Link
              href="/admin/assinaturas"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              Mexer
            </Link>
          </div>
          {ligadas.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma assinatura ligada.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {ligadas.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-bold">{a.nome}</span>{" "}
                    <span className="text-muted">· {nomeDoCiclo(a.cicloDias)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold tabular-nums">{formatCents(a.valorCents)}</span>
                    {/* o que ela pesa por mês, que num anual não é o preço */}
                    {a.cicloDias !== 30 && (
                      <span className="block text-xs text-faint tabular-nums">
                        {formatCents(porMes([a]))} por mês
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">A Lia, por modelo</h2>
            <a
              href={SALDO_NO_CONSOLE}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
            >
              <Wallet className="size-3.5" aria-hidden="true" />
              Saldo
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
          {modelos.length === 0 ? (
            <p className="text-sm text-muted">Nada gasto neste mês ainda.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {modelos.map(([nome, valor]) => (
                <li key={nome} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate font-bold">{nome}</span>
                  <span className="shrink-0 tabular-nums">{dolares(valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* O gasto estimado da Lia em cada restaurante, com o limite do dia.
          O limite se muda na página do restaurante, no quadro da IA. */}
      {porRestaurante.length > 0 && (
        <Card className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-extrabold">A Lia por restaurante</h2>
            <p className="text-sm text-muted">Estimado pelo que cada resposta leu e escreveu. O limite muda na página do restaurante.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="py-2 pr-3 font-bold">Restaurante</th>
                  <th className="py-2 pr-3 text-right font-bold">Hoje</th>
                  <th className="py-2 pr-3 text-right font-bold">Mês</th>
                  <th className="py-2 text-right font-bold">Limite por dia</th>
                </tr>
              </thead>
              <tbody>
                {porRestaurante.map((r) => (
                  <tr key={r.id} className="border-b border-line">
                    <td className="py-2 pr-3">
                      <Link href={`/admin/restaurantes/${r.id}`} className="font-bold hover:text-brand">
                        {r.nome}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatCents(r.hoje)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatCents(r.mes)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {r.teto == null ? (
                        <span className="text-muted">Sem limite</span>
                      ) : (
                        <span className={r.hoje >= r.teto ? "font-bold text-danger" : ""}>{formatCents(r.teto)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {dias.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">A Lia, dia a dia</h2>
          <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
            {dias.map((b) => (
              <li key={b.starting_at} className="flex items-center justify-between gap-3 border-b border-line py-2 text-sm">
                <span className="font-bold tabular-nums">
                  {b.starting_at.slice(8, 10)}/{b.starting_at.slice(5, 7)}
                </span>
                <span className="tabular-nums">{dolares(totalDoBalde(b))}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
