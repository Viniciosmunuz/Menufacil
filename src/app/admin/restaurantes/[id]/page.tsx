import { ExternalLink, History, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader, SectionTitle } from "@/components/panel/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describeAudit } from "@/lib/audit-labels";
import { competenciaDe, competenciasSeguidas, situacaoDaCobranca } from "@/lib/cobranca";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { restaurantStatusLabel, restaurantStatusTone } from "@/lib/labels";
import { requireAdmin } from "@/server/auth/dal";
import { resumoDoFullDelivery } from "@/server/pagamentos/relatorio";
import { tamanhoDoCardapio } from "@/server/restaurants/clonar-cardapio";
import { activationChecklist } from "@/server/restaurants/checklist";
import { resumoDaExclusao } from "@/server/restaurants/delete";
import { saudeDoRestaurante } from "@/server/restaurants/saude";

import { BasicsForm } from "./basics-form";
import { ClonarCardapioPanel } from "./clonar-cardapio-panel";
import { CobrancaPanel } from "./cobranca-panel";
import { SaudePanel } from "./saude-panel";
import { DeletePanel } from "./delete-panel";
import { FeaturesPanel } from "./features-panel";
import { FullDeliveryPanel } from "./full-delivery-panel";
import { IaPanel } from "./ia-panel";
import { cotacaoParaOTeto, gastoDoRestaurante } from "@/server/ia/gasto";
import { emCentavosDeReal } from "@/server/ia/gasto-regras";
import { OwnersPanel } from "./owners-panel";
import { StatusPanel } from "./status-panel";

export async function generateMetadata({ params }: PageProps<"/admin/restaurantes/[id]">): Promise<Metadata> {
  await requireAdmin();
  const { id } = await params;
  const r = await db.restaurant.findUnique({ where: { id }, select: { name: true } });
  return { title: r?.name ?? "Restaurante" };
}

export default async function AdminRestaurantPage({ params, searchParams }: PageProps<"/admin/restaurantes/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;

  const restaurant = await db.restaurant.findUnique({
    where: { id },
    include: {
      // Dono e garçom moram na mesma tabela de vínculos, separados pelo
      // papel: OWNER entra no painel inteiro, STAFF é a conta de salão que
      // só lança pedido na mesa. Sem o filtro, os dois apareciam
      // misturados em "Acesso do dono" -- e um CPF com endereço
      // ".garcom" na lista de donos assusta sem motivo.
      owners: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          nivel: true,
          user: {
            select: { id: true, name: true, email: true, phone: true, mustChangePassword: true, lastLoginAt: true },
          },
        },
      },
      _count: { select: { products: true, orders: true, menuCategories: true } },
      // o segredo do webhook e o id da Kapso nunca descem para a tela
      atendenteIa: {
        select: {
          ativo: true,
          fazPedidos: true,
          zapiChannelId: true,
          uazapiBaseUrl: true,
          uazapiInstancia: true,
          // só se existe, nunca o valor: o token é credencial e não
          // desce para o navegador
          uazapiToken: true,
          linkDeConexao: true,
          numeroExibido: true,
          phoneNumberId: true,
          tetoDiarioCentavos: true,
        },
      },
    },
  });
  if (!restaurant) notFound();

  // o gasto estimado da Lia, para o limite do dia (ver `gasto-regras.ts`)
  const [gastoIa, cotacaoIa] = await Promise.all([gastoDoRestaurante(restaurant.id), cotacaoParaOTeto()]);

  // Dono e garçom moram na mesma tabela de vínculos, separados pelo papel:
  // OWNER entra no painel inteiro, STAFF é a conta de salão que só lança
  // pedido na mesa. Sem separar, os dois apareciam misturados em "Acesso
  // do dono" -- e um CPF com endereço ".garcom" na lista de donos assusta
  // sem motivo.
  const donos = restaurant.owners.filter((o) => o.role === "OWNER");
  const garcons = restaurant.owners.filter((o) => o.role === "STAFF");

  const [checklist, logs, resumoExclusao, fullDelivery, saude, mensalidades, cardapioDaqui, cardapiosDosOutros] = await Promise.all([
    activationChecklist(id),
    db.auditLog.findMany({
      where: { restaurantId: id },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { actor: { select: { name: true, role: true } } },
    }),
    resumoDaExclusao(id),
    resumoDoFullDelivery(id),
    saudeDoRestaurante(id),
    db.restaurantPayment.findMany({
      where: { restaurantId: id },
      orderBy: { competencia: "desc" },
      take: 6,
      select: { competencia: true, amountCents: true, paidAt: true, note: true },
    }),
    tamanhoDoCardapio(id),
    // Os outros restaurantes que têm cardápio, para copiar de um deles.
    // Quem não tem produto fica de fora: oferecer um restaurante vazio
    // na lista é oferecer um clique que não faz nada.
    db.restaurant.findMany({
      where: { id: { not: id }, products: { some: {} } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { products: true, menuCategories: true } },
      },
    }),
  ]);

  const doMes = mensalidades.find((m) => m.competencia === competenciaDe()) ?? null;
  const situacao = situacaoDaCobranca(restaurant, doMes);
  // O primeiro mês em aberto, que é o que a tela oferece para registrar.
  // Quem pagou seis meses adiantados tem este mês quitado e continua
  // podendo pagar o sétimo: sem isto, o formulário sumia junto com a
  // dívida e não havia por onde adiantar mais nada.
  const pagas = new Set(mensalidades.map((m) => m.competencia));
  const emAberto = competenciasSeguidas(competenciaDe(), 24).find((c) => !pagas.has(c)) ?? competenciaDe();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/admin/restaurantes", label: "Restaurantes" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {restaurant.name}
            <Badge tone={restaurantStatusTone[restaurant.status]}>{restaurantStatusLabel[restaurant.status]}</Badge>
          </span>
        }
        description={[restaurant.city, restaurant.state].filter(Boolean).join(" - ")}
        actions={
          <>
            <Link href={`/painel/${restaurant.id}`} className={buttonClasses("primary")}>
              <Settings2 className="size-4" aria-hidden="true" />
              Gerenciar restaurante
            </Link>
            {/* só o ícone, ao lado de gerenciar: é um atalho para conferir a
                página, não uma segunda decisão -- escrito e numa linha
                própria ele pesava tanto quanto o botão principal */}
            {restaurant.status === "ACTIVE" && (
              <Link
                href={`/restaurante/${restaurant.slug}`}
                target="_blank"
                aria-label="Ver no site"
                title="Ver no site"
                className="grid size-11 shrink-0 place-items-center rounded-control border border-line bg-surface-2 text-ink hover:bg-surface-3"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
              </Link>
            )}
          </>
        }
      />

      {sp.dono === "existente" && (
        <Alert tone="info">
          O e-mail do dono já tinha conta: ele foi ligado a este restaurante e entra com a senha que já usa.
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <CobrancaPanel
            restaurantId={restaurant.id}
            plan={restaurant.plan}
            billingDay={restaurant.billingDay}
            mensalidadeCents={restaurant.mensalidadeCents}
            situacao={situacao}
            emAberto={emAberto}
            historico={mensalidades}
          />

          <SaudePanel saude={saude} cemPorCento={restaurant.fullDeliveryEnabled} />

          <StatusPanel
            restaurantId={restaurant.id}
            status={restaurant.status}
            checklist={checklist.items}
            ready={checklist.ready}
          />
          <BasicsForm
            restaurant={{
              id: restaurant.id,
              name: restaurant.name,
              slug: restaurant.slug,
              city: restaurant.city,
              state: restaurant.state,
              featured: restaurant.featured,
            }}
          />
          {resumoExclusao && <DeletePanel resumo={resumoExclusao} />}
        </div>

        <div className="flex flex-col gap-6">
          <OwnersPanel
            restaurantId={restaurant.id}
            owners={donos.map(({ user }) => ({
              ...user,
              lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
            }))}
            garcons={garcons.map((g) => ({
              id: g.user.id,
              nome: g.user.name,
              nivel: g.nivel,
              lastLoginAt: g.user.lastLoginAt?.toISOString() ?? null,
            }))}
          />

          <FeaturesPanel
            restaurantId={restaurant.id}
            features={{
              printEnabled: restaurant.printEnabled,
              totemEnabled: restaurant.totemEnabled,
              fullDeliveryEnabled: restaurant.fullDeliveryEnabled,
              salaoEnabled: restaurant.salaoEnabled,
              entregadorEnabled: restaurant.entregadorEnabled,
              iaEnabled: restaurant.iaEnabled,
            }}
          />

          <ClonarCardapioPanel
            restaurantId={restaurant.id}
            temCardapio={cardapioDaqui}
            outros={cardapiosDosOutros.map((r) => ({
              id: r.id,
              name: r.name,
              produtos: r._count.products,
              categorias: r._count.menuCategories,
            }))}
          />

          <IaPanel
            restaurantId={restaurant.id}
            estado={
              restaurant.atendenteIa
                ? {
                    ativo: restaurant.atendenteIa.ativo,
                    fazPedidos: restaurant.atendenteIa.fazPedidos,
                    zapiChannelId: restaurant.atendenteIa.zapiChannelId,
                    phoneNumberId: restaurant.atendenteIa.phoneNumberId,
                    uazapiBaseUrl: restaurant.atendenteIa.uazapiBaseUrl,
                    uazapiInstancia: restaurant.atendenteIa.uazapiInstancia,
                    temUazapi: Boolean(restaurant.atendenteIa.uazapiToken),
                    linkDeConexao: restaurant.atendenteIa.linkDeConexao,
                    numeroExibido: restaurant.atendenteIa.numeroExibido,
                    // Conectado é ter WhatsApp por *algum* caminho. Olhar só
                    // o número da Kapso escondia os passos "Ligar a IA" e
                    // "Pedidos pela IA" de quem está na Z-API -- justamente
                    // de quem saiu da Kapso por causa do bloqueio da Meta.
                    conectado: Boolean(
                      restaurant.atendenteIa.phoneNumberId ||
                        restaurant.atendenteIa.zapiChannelId ||
                        restaurant.atendenteIa.uazapiToken,
                    ),
                    liberada: restaurant.iaEnabled,
                    tetoDiarioCentavos: restaurant.atendenteIa.tetoDiarioCentavos,
                    gastoHojeCentavos: emCentavosDeReal(gastoIa.hojeMicro, cotacaoIa),
                    gastoMesCentavos: emCentavosDeReal(gastoIa.mesMicro, cotacaoIa),
                  }
                : {
                    // nunca conectado: o quadro continua aparecendo, porque
                    // é dele que sai a conexão
                    ativo: false,
                    fazPedidos: false,
                    zapiChannelId: null,
                    phoneNumberId: null,
                    uazapiBaseUrl: null,
                    uazapiInstancia: null,
                    temUazapi: false,
                    linkDeConexao: null,
                    numeroExibido: null,
                    conectado: false,
                    liberada: restaurant.iaEnabled,
                    tetoDiarioCentavos: null,
                    gastoHojeCentavos: 0,
                    gastoMesCentavos: 0,
                  }
            }
          />

          {/* o quadro do 100% Delivery só aparece depois de o recurso ser
              liberado uma vez: para quem nunca usou, seria uma caixa de
              zeros em toda tela de restaurante */}
          {fullDelivery && (fullDelivery.liberado || fullDelivery.pedidos.total > 0) && (
            <FullDeliveryPanel restaurantId={restaurant.id} resumo={fullDelivery} />
          )}

          <Card>
            <SectionTitle>Resumo</SectionTitle>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-faint">Categorias do cardápio</dt>
                <dd className="text-lg font-extrabold tabular-nums">{restaurant._count.menuCategories}</dd>
              </div>
              <div>
                <dt className="text-faint">Produtos</dt>
                <dd className="text-lg font-extrabold tabular-nums">{restaurant._count.products}</dd>
              </div>
              <div>
                <dt className="text-faint">Pedidos</dt>
                <dd className="text-lg font-extrabold tabular-nums">{restaurant._count.orders}</dd>
              </div>
              <div>
                <dt className="text-faint">Cadastrado em</dt>
                <dd className="font-bold">{formatDateTime(restaurant.createdAt)}</dd>
              </div>
              {restaurant.activatedAt && (
                <div className="col-span-2">
                  <dt className="text-faint">Publicado pela primeira vez</dt>
                  <dd className="font-bold">{formatDateTime(restaurant.activatedAt)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card>
            <SectionTitle description="Tudo o que foi feito neste restaurante, por quem.">
              <span className="flex items-center gap-2">
                <History className="size-5 text-faint" aria-hidden="true" />
                Histórico
              </span>
            </SectionTitle>
            {logs.length === 0 ? (
              <p className="text-sm text-muted">Nada registrado ainda.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {logs.map((log) => {
                  const { title, detail } = describeAudit(log.action, log.details);
                  return (
                    <li key={log.id} className="border-l-2 border-line pl-3 text-sm">
                      <p className="font-bold">{title}</p>
                      {detail && <p className="text-muted">{detail}</p>}
                      <p className="text-xs text-faint">
                        {formatDateTime(log.createdAt)} · {log.actor ? `${log.actor.name}${log.actor.role === "ADMIN" ? " (admin)" : ""}` : "sistema"}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
