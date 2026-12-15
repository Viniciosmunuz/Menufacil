import { Banknote, Bike, CalendarDays, ChevronRight, Clock, CreditCard, QrCode, ShoppingBag, Trophy, Users, Wallet, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/panel/page-header";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { competenciaLabel } from "@/lib/cobranca";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/format";
import { requireRestaurantAccess } from "@/server/auth/dal";
import { relatorioDoMes } from "@/server/relatorio";
import { fechamentoDoDia, mesesComVenda, variacao, type LinhaDoFechamento } from "@/server/stats";

import { faixaDePico, GraficoDasHoras } from "./grafico-das-horas";
import { GraficoDoMes } from "./grafico-do-mes";
import { SeletorDeMes } from "./seletor-de-mes";

export const metadata: Metadata = { title: "Relatórios" };

// O relatório do mês, e o caixa do dia.
//
// São as perguntas que o dono faz sentado, não no meio do movimento:
// quanto entrou, que dias renderam, o que mais saiu, quem comprou, como
// pagaram, e quanto tem em cada forma de pagamento para fechar a noite.
//
// Esta tela já existia como "Resumo mensal", escondida atrás de um
// atalho, e o seletor de mês só mandava nos números do alto: os produtos
// mais vendidos eram sempre os últimos 30 dias, de modo que pedir outubro
// mostrava os campeões de novembro. Agora o mês manda em tudo, e cada
// seção tem um nome de âncora, porque os cartões da tela de Início
// apontam para dentro delas.

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "sex, 17/10": o dia da semana é o que o dono lembra, a data confirma */
function rotulo(key: string) {
  const [ano, mes, dia] = key.split("-").map(Number);
  const semana = DIAS[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
  return `${semana}, ${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

const NOME = { PIX: "Pix", CASH: "Dinheiro", CARD: "Cartão" } as const;
const ICONE = { PIX: QrCode, CASH: Banknote, CARD: CreditCard } as const;
const ONDE: Record<LinhaDoFechamento["onde"], string> = {
  "na-conta": "já na conta",
  "a-confirmar": "ainda não confirmado",
  "em-maos": "recebido na entrega",
};

/**
 * Quanto subiu ou caiu contra o mês passado.
 *
 * Só aparece quando há com o que comparar: num mês sem base, "+100%" com
 * um pedido engana mais do que informa. Verde para cima e vermelho para
 * baixo, sem seta -- o sinal já diz.
 */
function Variacao({ agora, antes }: { agora: number; antes: number | undefined }) {
  const pc = antes === undefined ? null : variacao(agora, antes);
  if (pc === null) return null;
  return (
    <span className={cn("font-extrabold tabular-nums", pc < 0 ? "text-danger" : pc > 0 ? "text-success" : "text-muted")}>
      {pc > 0 ? "+" : ""}
      {pc}%
    </span>
  );
}

function Numero({
  icone,
  fundo,
  rotulo: r,
  valor,
  apoio,
}: {
  icone: ReactNode;
  fundo: string;
  rotulo: string;
  valor: string;
  apoio?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-full text-white ${fundo}`}>{icone}</span>
      <div className="min-w-0">
        <p className="text-[0.8rem] leading-tight font-bold text-muted">{r}</p>
        <p className="mt-0.5 text-[1.5rem] leading-none font-extrabold tabular-nums">{valor}</p>
        {apoio && <p className="mt-1 flex items-center gap-1.5 text-[0.7rem] text-muted">{apoio}</p>}
      </div>
    </div>
  );
}

function Secao({
  id,
  icone,
  titulo,
  apoio,
  className,
  children,
}: {
  id: string;
  icone: ReactNode;
  titulo: string;
  apoio: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card id={id} className={cn("flex scroll-mt-6 flex-col gap-4", className)}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">{icone}</span>
        <div className="min-w-0">
          <h2 className="text-lg leading-tight font-extrabold">{titulo}</h2>
          <p className="text-sm text-muted">{apoio}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

/**
 * A barra que mostra a fatia de cada linha dentro do total.
 *
 * "estreita" e para os cartoes de duas colunas: ali a barra larga rouba o
 * espaco do rotulo, e um nome como "Retirada no balcao" quebra em tres
 * linhas e desalinha a linha inteira contra o cartao do lado.
 */
function Fatia({ parte, total, estreita }: { parte: number; total: number; estreita?: boolean }) {
  const pc = total > 0 ? Math.round((parte / total) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className={cn("h-1.5 overflow-hidden rounded-full bg-surface-3", estreita ? "w-10 sm:w-14" : "w-16 sm:w-24")}>
        <span className="block h-full rounded-full bg-brand" style={{ width: `${pc}%` }} />
      </span>
      <span className="w-9 shrink-0 text-right text-xs font-bold text-muted tabular-nums">{pc}%</span>
    </span>
  );
}

/**
 * Quantos produtos aparecem antes da dobra.
 *
 * Onze, e nao um numero redondo: e quanto o cartao de produtos precisa
 * para ficar da altura do de clientes ao lado, que tem o quadro de tres
 * numeros e a frase antes da lista. Medido na tela, nao chutado.
 */
const NA_PRIMEIRA_DOBRA = 11;

/** uma linha do ranking de produtos */
function LinhaDoProduto({ nome, quantidade, centavos, posicao, total }: { nome: string; quantidade: number; centavos: number; posicao: number; total: number }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={
            posicao === 1
              ? "grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-extrabold text-brand-ink"
              : "grid size-6 shrink-0 place-items-center rounded-full bg-surface-3 text-xs font-bold text-muted"
          }
        >
          {posicao}
        </span>
        <span className="min-w-0 truncate text-sm font-semibold">{nome}</span>
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <Fatia parte={quantidade} total={total} />
        <span className="w-20 text-right">
          <span className="block text-sm font-extrabold tabular-nums">{quantidade}x</span>
          <span className="block text-xs text-muted tabular-nums">{formatCents(centavos)}</span>
        </span>
      </span>
    </li>
  );
}

export default async function ResumoPage({ params, searchParams }: PageProps<"/painel/[restaurantId]/resumo">) {
  const { restaurantId } = await params;
  const { mes: mesPedido } = await searchParams;
  const { restaurant } = await requireRestaurantAccess(restaurantId);

  const escopo = { restaurantId: restaurant.id };

  /**
   * O mes pedido na URL, se for um dos que existem.
   *
   * Confere contra a lista em vez de aceitar o texto: `?mes=2026-13` ou
   * um mes de antes de o restaurante abrir devolveriam uma tela vazia
   * que parece defeito. Fora da lista, cai no mes corrente.
   */
  const meses = await mesesComVenda(restaurant.id);
  const competencia = typeof mesPedido === "string" && meses.includes(mesPedido) ? mesPedido : meses[0];

  const [mes, horarios] = await Promise.all([
    relatorioDoMes(restaurant.id, competencia),
    db.restaurant.findUniqueOrThrow({
      where: { id: restaurant.id },
      select: { openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } } },
    }),
  ]);

  // o caixa é do turno, e o turno vem do horário: por isso depois
  const fechamento = await fechamentoDoDia(escopo, horarios.openingHours);
  const base = `/painel/${restaurant.id}`;
  const totalDeItens = mes.produtos.reduce((s, p) => s + p.quantidade, 0);
  const faixa = faixaDePico(mes.porHora, mes.pedidos);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Relatórios"
        description={`Vendas, pedidos, produtos e clientes de ${competenciaLabel(competencia)}.`}
        back={{ href: base, label: "Visão geral" }}
        actions={<SeletorDeMes base={`${base}/resumo`} mes={competencia} meses={meses} />}
      />

      <div id="visao" className="grid scroll-mt-6 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Numero
          icone={<Wallet className="size-5" aria-hidden="true" />}
          fundo="bg-brand"
          rotulo="Faturado no mês"
          valor={formatCents(mes.centavos)}
          apoio={
            mes.anterior ? (
              <>
                <Variacao agora={mes.centavos} antes={mes.anterior?.centavos} />
                <span>contra o mês passado</span>
              </>
            ) : undefined
          }
        />
        <Numero
          icone={<ShoppingBag className="size-5" aria-hidden="true" />}
          fundo="bg-info"
          rotulo="Pedidos no mês"
          valor={String(mes.pedidos)}
          apoio={
            mes.anterior ? (
              <>
                <Variacao agora={mes.pedidos} antes={mes.anterior?.pedidos} />
                <span>contra o mês passado</span>
              </>
            ) : undefined
          }
        />
        <Numero
          icone={<CalendarDays className="size-5" aria-hidden="true" />}
          fundo="bg-success"
          rotulo="Ticket médio"
          valor={mes.pedidos > 0 ? formatCents(mes.ticketCentavos) : "—"}
          apoio={
            mes.anterior ? (
              <>
                <Variacao agora={mes.ticketCentavos} antes={mes.anterior?.ticketCentavos} />
                <span>por pedido</span>
              </>
            ) : undefined
          }
        />
        <Numero
          icone={<Users className="size-5" aria-hidden="true" />}
          fundo="bg-brand"
          rotulo="Clientes no mês"
          valor={String(mes.clientes.pessoas)}
          apoio={
            mes.clientes.pessoas > 0 ? (
              <span>
                {mes.clientes.voltaram} {mes.clientes.voltaram === 1 ? "já pedia antes" : "já pediam antes"}
              </span>
            ) : undefined
          }
        />
      </div>

      <Secao
        id="dias"
        icone={<CalendarDays className="size-5" aria-hidden="true" />}
        titulo="O mês dia a dia"
        apoio="Quanto entrou em cada dia. A barra cinza é dia sem venda."
      >
        {mes.pedidos === 0 ? (
          <p className="text-sm text-muted">Nenhum pedido neste mês.</p>
        ) : (
          <>
            <GraficoDoMes competencia={competencia} dias={mes.porDia} />
            <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
              {/* "que dia saiu mais" e "que dia mais vendeu" são perguntas
                  diferentes, e às vezes a resposta é o mesmo dia */}
              <div>
                <p className="text-[0.8rem] font-bold text-muted">Dia de mais pedidos</p>
                <p className="mt-0.5 font-extrabold">{mes.maisPedidos ? rotulo(mes.maisPedidos.key) : "—"}</p>
                {mes.maisPedidos && (
                  <p className="text-sm text-muted tabular-nums">
                    {mes.maisPedidos.pedidos} {mes.maisPedidos.pedidos === 1 ? "pedido" : "pedidos"}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[0.8rem] font-bold text-muted">Dia que mais vendeu</p>
                <p className="mt-0.5 font-extrabold">{mes.maisVendido ? rotulo(mes.maisVendido.key) : "—"}</p>
                {mes.maisVendido && <p className="text-sm text-muted tabular-nums">{formatCents(mes.maisVendido.centavos)}</p>}
              </div>
            </div>
          </>
        )}
      </Secao>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Secao
          id="produtos"
          icone={<Trophy className="size-5" aria-hidden="true" />}
          titulo="Produtos mais vendidos"
          apoio={`Ranking e faturamento por item em ${competenciaLabel(competencia)}.`}
        >
          {mes.produtos.length === 0 ? (
            <p className="text-sm text-muted">Nenhum produto saiu neste mês.</p>
          ) : (
            <>
              <ol className="flex flex-col divide-y divide-line">
                {mes.produtos.slice(0, NA_PRIMEIRA_DOBRA).map((p, i) => (
                  <LinhaDoProduto key={p.nome} nome={p.nome} quantidade={p.quantidade} centavos={p.centavos} posicao={i + 1} total={totalDeItens} />
                ))}
              </ol>
              {/* o resto abre aqui mesmo, e não em outra tela: o ranking
                  inteiro não existe em lugar nenhum fora desta página, e
                  <details> faz isso sem JavaScript, já aberto para quem
                  manda imprimir ou procura com Ctrl+F */}
              {mes.produtos.length > NA_PRIMEIRA_DOBRA && (
                <details className="group mt-auto">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 pt-1 text-sm font-bold text-brand hover:underline [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">Ver todos os produtos</span>
                    <span className="hidden group-open:inline">Ver menos</span>
                    <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden="true" />
                  </summary>
                  <ol className="flex flex-col divide-y divide-line border-t border-line">
                    {mes.produtos.slice(NA_PRIMEIRA_DOBRA).map((p, i) => (
                      <LinhaDoProduto
                        key={p.nome}
                        nome={p.nome}
                        quantidade={p.quantidade}
                        centavos={p.centavos}
                        posicao={NA_PRIMEIRA_DOBRA + i + 1}
                        total={totalDeItens}
                      />
                    ))}
                  </ol>
                </details>
              )}
            </>
          )}
        </Secao>

        <Secao
          id="clientes"
          icone={<Users className="size-5" aria-hidden="true" />}
          titulo="Clientes do mês"
          apoio="Quem comprou, quem voltou e quem acabou de chegar."
        >
          {mes.clientes.pessoas === 0 ? (
            <p className="text-sm text-muted">Nenhum cliente comprou neste mês.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 rounded-card border border-line bg-surface p-3 text-center">
                <div>
                  <p className="text-xl font-extrabold tabular-nums">{mes.clientes.pessoas}</p>
                  <p className="text-[0.7rem] font-bold text-muted">compraram</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-success tabular-nums">{mes.clientes.voltaram}</p>
                  <p className="text-[0.7rem] font-bold text-muted">voltaram</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-info tabular-nums">{mes.clientes.novas}</p>
                  <p className="text-[0.7rem] font-bold text-muted">são novos</p>
                </div>
              </div>
              {/* a conta que o dono quer de verdade: quanto do movimento do
                  mês veio de freguês, e não de gente que passou uma vez */}
              <p className="text-sm text-muted">
                <span className="font-bold text-ink tabular-nums">{mes.clientes.pedidosDeQuemVoltou}</span> dos {mes.pedidos} pedidos vieram de
                quem já pedia antes deste mês.
              </p>
              <ol className="flex flex-col divide-y divide-line">
                {mes.clientes.maiores.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold">{c.nome}</span>
                        {!c.jaPediaAntes && (
                          <span className="shrink-0 rounded-full bg-info/15 px-1.5 py-0.5 text-[0.6rem] font-extrabold text-info">novo</span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-muted tabular-nums">{c.whatsapp}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-extrabold tabular-nums">
                        {c.pedidos} {c.pedidos === 1 ? "pedido" : "pedidos"}
                      </span>
                      <span className="block text-xs text-muted tabular-nums">{formatCents(c.centavos)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {/* a lista inteira continua na tela de Clientes, com o que
                  cada um mais pede: aqui cabem os oito maiores, e o dono
                  que quer procurar uma pessoa precisa da lista toda */}
              <Link
                href={`${base}/clientes`}
                className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-bold text-brand hover:underline"
              >
                Ver todos os clientes
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </Secao>

        <Secao
          id="pagamento"
          icone={<Wallet className="size-5" aria-hidden="true" />}
          titulo="Como pagaram"
          apoio={`Formas de pagamento em ${competenciaLabel(competencia)}.`}
        >
          {mes.pagamentos.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pagamento neste mês.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {mes.pagamentos.map((p) => {
                const Icone = ICONE[p.method];
                return (
                  <li key={p.method} className="flex items-center gap-3 py-3 first:pt-0">
                    <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-3 text-muted">
                      <Icone className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{NOME[p.method]}</span>
                      <span className="block whitespace-nowrap text-sm text-muted tabular-nums">
                        {p.pedidos} {p.pedidos === 1 ? "pedido" : "pedidos"}
                      </span>
                    </span>
                    <Fatia parte={p.centavos} total={mes.centavos} estreita />
                    <span className="w-24 shrink-0 whitespace-nowrap text-right font-extrabold tabular-nums">{formatCents(p.centavos)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <Secao
          id="entrega"
          icone={<Bike className="size-5" aria-hidden="true" />}
          titulo="Entrega, retirada e cancelados"
          apoio="Como o pedido chegou ao cliente, e o que não chegou."
        >
          {mes.porTipo.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pedido neste mês.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {mes.porTipo.map((t) => (
                <li key={t.tipo} className="flex items-center gap-3 py-3 first:pt-0">
                  <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-3 text-muted">
                    {t.tipo === "DELIVERY" ? <Bike className="size-5" aria-hidden="true" /> : <ShoppingBag className="size-5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{t.tipo === "DELIVERY" ? "Entrega" : "Retirada"}</span>
                    <span className="block whitespace-nowrap text-sm text-muted tabular-nums">
                      {t.pedidos} {t.pedidos === 1 ? "pedido" : "pedidos"}
                    </span>
                  </span>
                  <Fatia parte={t.pedidos} total={mes.pedidos} estreita />
                  <span className="w-24 shrink-0 whitespace-nowrap text-right font-extrabold tabular-nums">{formatCents(t.centavos)}</span>
                </li>
              ))}
            </ul>
          )}

          {/* o cancelado fica fora de todo o resto desta tela, e por isso
              aparece aqui embaixo: não some, mas também não polui o
              faturamento */}
          <div className="flex items-center gap-3 border-t border-line pt-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-3 text-muted">
              <XCircle className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Cancelados</span>
              <span className="block text-sm text-muted">Não entram em nenhum número acima.</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-extrabold tabular-nums">
                {mes.cancelados.pedidos} {mes.cancelados.pedidos === 1 ? "pedido" : "pedidos"}
              </span>
              <span className="block text-xs text-muted tabular-nums">{formatCents(mes.cancelados.centavos)}</span>
            </span>
          </div>
        </Secao>

        {/* As horas em que o movimento chega.

            Fica aqui, logo acima do caixa e na largura dele, porque é a
            pergunta de escala -- quando pôr mais um na cozinha -- e não
            cabe numa das colunas estreitas: vinte e quatro barras lá
            dentro ficariam da grossura de um fio. */}
        <Secao
          id="horarios"
          className="lg:col-span-2"
          icone={<Clock className="size-5" aria-hidden="true" />}
          titulo="Horários de pico"
          apoio={`A que horas os pedidos entram, somando todos os dias de ${competenciaLabel(competencia)}.`}
        >
          {mes.pedidos === 0 ? (
            <p className="text-sm text-muted">Nenhum pedido neste mês.</p>
          ) : (
            <>
              <GraficoDasHoras horas={mes.porHora} />
              <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-[0.8rem] font-bold text-muted">Hora de mais pedidos</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">{mes.horaDePico ? `${mes.horaDePico.hora}h` : "—"}</p>
                  {mes.horaDePico && (
                    <p className="text-sm text-muted tabular-nums">
                      {mes.horaDePico.pedidos} {mes.horaDePico.pedidos === 1 ? "pedido" : "pedidos"} · {formatCents(mes.horaDePico.centavos)}
                    </p>
                  )}
                </div>
                {/* a faixa cheia, e não só o pico: o movimento não começa e
                    acaba na hora campeã, e é a faixa que decide a escala */}
                <div>
                  <p className="text-[0.8rem] font-bold text-muted">Faixa mais movimentada</p>
                  <p className="mt-0.5 font-extrabold tabular-nums">{faixa ? `${faixa.de}h às ${faixa.ate}h` : "—"}</p>
                  {faixa && (
                    <p className="text-sm text-muted tabular-nums">
                      {faixa.parte}% dos pedidos do mês em {faixa.ate - faixa.de + 1} horas
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </Secao>

        <Secao
          id="caixa"
          className="lg:col-span-2"
          icone={<Wallet className="size-5" aria-hidden="true" />}
          titulo="Fechamento do dia"
          apoio="Onde está o dinheiro de hoje. Este é o único bloco que não segue o mês escolhido."
        >
          {fechamento.totalPedidos === 0 ? (
            <p className="text-sm text-muted">Nenhum pedido hoje ainda.</p>
          ) : (
            <>
              <ul className="flex flex-col divide-y divide-line">
                {fechamento.linhas.map((l) => {
                  const Icone = ICONE[l.method];
                  return (
                    <li key={`${l.method}:${l.onde}`} className="flex items-center gap-3 py-3 first:pt-0">
                      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-3 text-muted">
                        <Icone className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{NOME[l.method]}</span>
                        <span className="block text-sm text-muted">
                          {ONDE[l.onde]} · {l.pedidos} {l.pedidos === 1 ? "pedido" : "pedidos"}
                        </span>
                      </span>
                      <span className="shrink-0 font-extrabold tabular-nums">{formatCents(l.centavos)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                <span className="font-extrabold">Total do dia</span>
                <span className="text-xl font-extrabold tabular-nums">{formatCents(fechamento.totalCentavos)}</span>
              </div>
              {/* o que está em mãos é o que alguém vai contar e guardar; o Pix
                  já está na conta e não precisa de conferência de gaveta */}
              <p className="text-sm text-muted">Pedido cancelado e pedido que ainda espera o Pix não entram nesta conta.</p>
            </>
          )}
        </Secao>
      </div>
    </div>
  );
}
