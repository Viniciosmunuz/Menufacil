import { ChevronRight, Crown, MessageSquareText, Moon, ReceiptText, Store, TriangleAlert, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SectionTitle } from "@/components/panel/page-header";
import { StatCard } from "@/components/panel/stat-card";
import { WeekChart } from "@/components/panel/week-chart";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { db } from "@/lib/db";
import { formatCents, formatMinutos, formatWhen, startOfDaysAgo } from "@/lib/format";
import { restaurantStatusLabel, restaurantStatusTone } from "@/lib/labels";
import { assinaturasAVencer, quandoVence } from "@/server/assinaturas";
import { requireAdmin } from "@/server/auth/dal";
import { competenciaDe, receitaPrevista, situacaoDaCobranca } from "@/lib/cobranca";
import { atrasosDaPlataforma, hojeContraOntem, semanaDePedidos, temposPorRestaurante, variacao } from "@/server/stats";

import { SuporteCard } from "./suporte-card";
import { TemposPorRestaurante } from "./tempos-restaurantes";

export const metadata: Metadata = { title: "Visão geral" };

/** quantos dias parado já contam como "sumiu" */
const DIAS_PARADO = 7;

export default async function AdminOverviewPage() {
  await requireAdmin();
  const mes = startOfDaysAgo(30);

  const [dia, semana, tempos, active, inSetup, openLeads, attention, ranking, ativos, comPlano, contas, erros] = await Promise.all([
    hojeContraOntem(),
    semanaDePedidos(),
    // um por restaurante: a média da plataforma não diz em qual casa ligar
    temposPorRestaurante(mes),
    db.restaurant.count({ where: { status: "ACTIVE" } }),
    db.restaurant.count({ where: { status: { in: ["DRAFT", "PENDING_REVIEW"] } } }),
    db.restaurantLead.count({ where: { handled: false } }),
    // aguardando aprovação primeiro, depois os em implantação mais recentes
    db.restaurant.findMany({
      where: { status: { in: ["PENDING_REVIEW", "DRAFT"] } },
      orderBy: [{ status: "desc" }, { updatedAt: "desc" }],
      take: 6,
      select: { id: true, name: true, city: true, status: true, _count: { select: { products: true } } },
    }),
    // Quem mais vendeu no mês: é isso que diz onde a plataforma está de pé.
    //
    // Só o delivery. O pedido de mesa usa o mesmo Order, mas é dinheiro que
    // nunca passou pelo link -- somá-lo aqui faria um restaurante de salão
    // cheio parecer um campeão de delivery.
    db.order.groupBy({
      by: ["restaurantId"],
      where: { origin: { not: "SALAO" }, status: { not: "CANCELED" }, createdAt: { gte: mes } },
      _count: { _all: true },
      _sum: { totalCents: true },
      orderBy: { _sum: { totalCents: "desc" } },
      take: 5,
    }),
    // No ar, com a data do último pedido: quem parou precisa de uma ligação.
    //
    // Aqui o pedido de mesa conta, ao contrário do ranking acima. A pergunta
    // é outra: lá é "quem vendeu mais pelo link", aqui é "quem parou de usar
    // o sistema" -- e um restaurante de salão cheio não parou. Filtrá-lo
    // poria na lista de ligações quem está usando todo dia.
    db.restaurant.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        city: true,
        orders: { where: { status: { not: "CANCELED" } }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      },
    }),
    // a cobrança do mês, de todo mundo que tem plano
    db.restaurant.findMany({
      where: { plan: { not: null } },
      select: {
        id: true,
        name: true,
        plan: true,
        billingDay: true,
        payments: { where: { competencia: competenciaDe() }, take: 1, select: { amountCents: true, paidAt: true } },
      },
    }),
    // o que a plataforma paga e esta perto de vencer: esquecer uma destas
    // derruba o MenuFacil inteiro, nao uma tela
    assinaturasAVencer(),
    // o que quebrou e ainda nao foi consertado: um count, no mesmo lote
    db.erroDoSistema.count({ where: { resolvido: false } }),
  ]);

  // o atraso se mede contra a régua de cada casa, que só existe depois
  // dos tempos -- por isso fora do Promise.all de cima
  const atrasos = await atrasosDaPlataforma(tempos);

  // quem está esperando ajuda: o cartão do suporte mostra o número e, no
  // computador, quem são os mais antigos
  const chamados = await db.supportTicket.findMany({
    where: { status: "ABERTO" },
    orderBy: { createdAt: "asc" },
    select: { id: true, assunto: true, createdAt: true, restaurant: { select: { name: true } } },
  });

  // quem já pagou, quem ainda vai vencer e quem passou do dia
  const cobrancas = comPlano.map((r) => ({ ...r, situacao: situacaoDaCobranca(r, r.payments[0] ?? null) }));
  const emAtraso = cobrancas.filter((c) => c.situacao.estado === "vencido");
  const recebido = cobrancas.reduce((s, c) => (c.situacao.estado === "pago" ? s + c.situacao.centavos : s), 0);
  const previsto = receitaPrevista(comPlano);

  // o ranking pode trazer restaurante que já saiu do ar: os nomes vêm dos
  // ids que ele devolveu, não só dos que estão ativos agora
  const doRanking = await db.restaurant.findMany({
    where: { id: { in: ranking.map((r) => r.restaurantId) } },
    select: { id: true, name: true },
  });
  const nomes = new Map(doRanking.map((r) => [r.id, r.name]));
  const limite = startOfDaysAgo(DIAS_PARADO).getTime();
  const parados = ativos
    .map((r) => ({ id: r.id, name: r.name, city: r.city, ultimo: r.orders[0]?.createdAt ?? null }))
    .filter((r) => !r.ultimo || r.ultimo.getTime() < limite)
    .sort((a, b) => (a.ultimo?.getTime() ?? 0) - (b.ultimo?.getTime() ?? 0));

  return (
    <div className="flex flex-col gap-5">
      {/* O cabeçalho saiu inteiro.

          Trazia "MenuFácil · plataforma", "Visão geral", "Como a
          plataforma está hoje" e a data por extenso -- quatro linhas que
          ninguém lê duas vezes, empurrando o primeiro número para baixo. O
          botão de novo restaurante foi junto: ele já mora na aba
          Restaurantes, que é onde se procura por ele. */}
      {/* Em cima de tudo, inclusive da venda de hoje.

          O celular apita quando o erro acontece, mas o apito se perde:
          fica atrás de outra notificação, ou chega enquanto ele dirige.
          Esta é a primeira tela que ele abre, e até agora ela não dizia
          uma palavra sobre produção quebrada -- só a aba Erros dizia, e só
          para quem foi até lá. */}
      {erros > 0 && (
        <Link
          href="/admin/erros"
          className="flex items-center gap-3 rounded-card border border-danger/40 bg-danger/5 px-4 py-3 hover:border-danger/60"
        >
          <TriangleAlert className="size-5 shrink-0 text-danger" aria-hidden="true" />
          <span className="min-w-0 flex-1 font-bold">
            {erros === 1 ? "1 erro aberto em produção" : `${erros} erros abertos em produção`}
          </span>
          <ChevronRight className="size-5 shrink-0 text-danger" aria-hidden="true" />
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Restaurantes ativos"
          value={active}
          icon={<Store />}
          tom="success"
          href="/admin/restaurantes?status=ACTIVE"
          hint={`${inSetup} em implantação`}
        />
        <StatCard
          label="Pedidos hoje"
          value={dia.hoje}
          icon={<ReceiptText />}
          tom="info"
          href="/admin/pedidos"
          variacao={variacao(dia.hoje, dia.ontem)}
          hint={`Ontem, até agora: ${dia.ontem}`}
        />
        <StatCard
          label="Vendido hoje"
          value={formatCents(dia.centavosHoje)}
          icon={<Wallet />}
          variacao={variacao(dia.centavosHoje, dia.centavosOntem)}
          hint="Soma de todos os restaurantes"
        />
        <StatCard
          label="Contatos novos"
          value={openLeads}
          icon={<MessageSquareText />}
          tom="warning"
          href="/admin/contatos"
          hint="Restaurantes interessados"
        />
        <StatCard
          label="Mensalidades do mês"
          value={formatCents(recebido)}
          icon={<Wallet />}
          href="/admin/restaurantes"
          hint={previsto > recebido ? `de ${formatCents(previsto)} previstos` : "tudo recebido"}
        />
        {/* no celular completa a linha das mensalidades; no computador ocupa
            as três colunas que sobravam ao lado delas */}
        <SuporteCard
          className="xl:col-span-3"
          abertos={chamados.map((c) => ({ id: c.id, restaurante: c.restaurant.name, assunto: c.assunto, createdAt: c.createdAt }))}
        />
      </div>

      {/* Pedido parado em alguma casa.

          A régua é a de cada restaurante, não uma da plataforma: "25
          minutos" é ótimo numa pizzaria e péssimo num lanche. Serve para o
          telefonema -- é o tipo de coisa que o dono agradece e que nenhum
          relatório de fim de mês pega. */}
      {atrasos.length > 0 && (
        <section>
          <SectionTitle description="Parados além do que a própria casa costuma levar. Vale uma ligação.">
            Pedidos atrasados agora
          </SectionTitle>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {atrasos.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/admin/restaurantes/${a.id}`}
                  className="flex items-center gap-3 rounded-card border border-warning/40 bg-warning/5 px-4 py-3 hover:border-warning/60"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-control bg-warning/15 text-warning">
                    <TriangleAlert className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{a.nome}</span>
                    <span className="block truncate text-sm text-muted">
                      {a.quantos === 1 ? "1 pedido parado" : `${a.quantos} pedidos parados`} · o #{a.pior.numero} há{" "}
                      {formatMinutos(a.pior.minutos)}, contra {formatMinutos(a.pior.normal)} de normal
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-warning" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Atraso aparece e para por aí: nada aqui tira restaurante do ar.
          Derrubar quem está vendendo por um erro de cadastro custaria muito
          mais do que o atraso. */}
      {emAtraso.length > 0 && (
        <section>
          <SectionTitle description="Passaram do dia de vencimento. O restaurante continua no ar.">
            Mensalidade em atraso
          </SectionTitle>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {emAtraso.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/restaurantes/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger/5 px-4 py-3 hover:border-danger/50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{c.name}</span>
                    <span className="block text-sm text-danger">
                      {c.situacao.estado === "vencido" &&
                        `venceu dia ${c.situacao.vence} · ${c.situacao.diasEmAtraso} ${c.situacao.diasEmAtraso === 1 ? "dia" : "dias"}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-extrabold tabular-nums">
                      {c.situacao.estado === "vencido" && formatCents(c.situacao.centavos)}
                    </span>
                    <ChevronRight className="size-4 text-muted" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* O outro lado da cobranca: o que a plataforma paga para ficar de pe.
          Aparece aqui porque esta e a tela que ele abre todo dia -- a de
          Assinaturas so se abre quando ja lembrou. */}
      {contas.length > 0 && (
        <section>
          <SectionTitle description="Contas da plataforma. Sem elas, o MenuFácil para para todos.">
            Assinaturas vencendo
          </SectionTitle>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {contas.map((c) => (
              <li key={c.id}>
                <Link
                  href="/admin/assinaturas"
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-card border px-4 py-3",
                    c.dias < 0
                      ? "border-danger/30 bg-danger/5 hover:border-danger/50"
                      : "border-warning/30 bg-warning/5 hover:border-warning/50",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{c.nome}</span>
                    <span className={cn("block text-sm", c.dias < 0 ? "text-danger" : "text-warning")}>
                      {quandoVence(c.dias)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="font-extrabold tabular-nums">{formatCents(c.valorCents)}</span>
                    <ChevronRight className="size-4 text-muted" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <WeekChart dias={semana} titulo="Pedidos e vendas" descricao="Últimos sete dias, somando todos os restaurantes." />

      <TemposPorRestaurante lista={tempos} />

      {attention.length > 0 && (
        <section>
          <SectionTitle description="Aguardando aprovação ou ainda em implantação.">Precisa de atenção</SectionTitle>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {attention.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/admin/restaurantes/${r.id}`}
                  className="group flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3.5 hover:border-line-strong"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold">{r.name}</span>
                    <span className="block truncate text-sm text-muted">
                      {r.city ?? "Cidade não informada"} · {r._count.products} produto{r._count.products === 1 ? "" : "s"}
                    </span>
                  </span>
                  <Badge tone={restaurantStatusTone[r.status]}>{restaurantStatusLabel[r.status]}</Badge>
                  <ChevronRight className="size-5 shrink-0 text-faint group-hover:text-ink" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <Crown className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg leading-tight font-extrabold">Quem mais vendeu</h2>
              <p className="text-sm text-muted">Nos últimos 30 dias.</p>
            </div>
          </div>
          {ranking.length === 0 ? (
            <p className="mt-3 text-muted">Nenhum pedido no período.</p>
          ) : (
            <ol className="mt-4 flex flex-col divide-y divide-line">
              {ranking.map((r, i) => (
                <li key={r.restaurantId} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={
                        i === 0
                          ? "grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-extrabold text-brand-ink"
                          : "grid size-7 shrink-0 place-items-center rounded-full bg-surface-3 text-sm text-muted"
                      }
                    >
                      {i + 1}
                    </span>
                    <Link href={`/admin/restaurantes/${r.restaurantId}`} className="min-w-0 truncate font-semibold hover:text-brand">
                      {nomes.get(r.restaurantId) ?? "Restaurante removido"}
                    </Link>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <span className="block font-extrabold tabular-nums">{formatCents(r._sum.totalCents ?? 0)}</span>
                    <span className="block text-muted tabular-nums">{r._count._all} pedidos</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className={parados.length > 0 ? "border-warning/40" : undefined}>
          <div className="flex items-start gap-3">
            <span
              className={
                parados.length > 0
                  ? "grid size-10 shrink-0 place-items-center rounded-full bg-warning/12 text-warning"
                  : "grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-faint"
              }
            >
              <Moon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg leading-tight font-extrabold">Parados</h2>
              <p className="text-sm text-muted">No ar, mas sem pedido há mais de {DIAS_PARADO} dias.</p>
            </div>
          </div>
          {parados.length === 0 ? (
            <p className="mt-3 text-muted">Nenhum. Todos os restaurantes no ar venderam esta semana.</p>
          ) : (
            <ul className="mt-4 flex flex-col divide-y divide-line">
              {parados.slice(0, 6).map((r) => (
                <li key={r.id} className="py-3">
                  <Link href={`/admin/restaurantes/${r.id}`} className="group flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold group-hover:text-brand">{r.name}</span>
                      <span className="block truncate text-sm text-muted">{r.city ?? "Cidade não informada"}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm text-muted">
                      {r.ultimo ? `Último: ${formatWhen(r.ultimo)}` : "Nunca vendeu"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
