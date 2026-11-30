import { createHash } from "node:crypto";

import { Bike, Eye, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { LogoIcon } from "@/components/brand/logo";
import { CartPanel } from "@/components/site/cart-panel";
import { ChatIa } from "@/components/site/chat-ia";
import { FavoriteButton } from "@/components/site/favorites";
import { BackButton } from "@/components/site/restaurant-actions";
import { InfoDoRestaurante } from "@/components/site/info-do-restaurante";
import { RestaurantMenu } from "@/components/site/restaurant-menu";
import { cn } from "@/lib/cn";
import { enquadramentoDaCapa } from "@/lib/enquadrar-capa";
import { formatCents } from "@/lib/format";
import { soRetirada } from "@/lib/opening-hours";
import { WEEKDAYS, localClock, openStatusLabel } from "@/lib/opening-hours";
import { SHARE_LOGO_SIZE, appUrl } from "@/lib/site";
import { areasDeEntrega, getPublicRestaurant, maisPedidos, maisVendidos } from "@/server/public/restaurants";
import { iaNoCardapioLigada } from "@/server/ia/chat";
import { lockedStore } from "@/server/public/store";

export async function generateMetadata({ params }: PageProps<"/restaurante/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicRestaurant(slug, false);
  if (!data) return { title: "Restaurante" };
  const r = data.restaurant;
  // prévia do link no WhatsApp: logo pequena ao lado e uma frase curta
  const version = r.logoUrl ? createHash("sha1").update(r.logoUrl).digest("hex").slice(0, 8) : null;
  const image = version
    ? { url: `${appUrl()}/api/restaurantes/${r.slug}/logo?v=${version}`, width: SHARE_LOGO_SIZE, height: SHARE_LOGO_SIZE }
    : { url: `${appUrl()}/apple-icon.png`, width: 180, height: 180 };
  return {
    title: r.name,
    description: `Cardápio e pedidos de ${r.name} no MenuFácil.`,
    openGraph: { title: r.name, description: "Veja o cardápio e faça seu pedido.", images: [image] },
    twitter: { card: "summary" },
  };
}

/**
 * Uma informação da casa (tempo, entrega, retirada, mínimo): ícone e texto,
 * sem contorno. Com a bolinha em volta parecia botão, e não é -- o contorno
 * fica só para o que se toca, as bolinhas de endereço e horários.
 */
function Chip({ icon: Icon, children }: { icon: typeof Bike; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 shrink-0 items-center gap-1 text-[0.8rem] font-semibold text-ink/80">
      <Icon className="size-3.5 text-brand" aria-hidden="true" />
      {children}
    </span>
  );
}

export default async function RestaurantPage({ params, searchParams }: PageProps<"/restaurante/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await getPublicRestaurant(slug, sp.previa === "1");
  if (!data) notFound();
  const { restaurant: r, isPreview, open } = data;

  // Com bairros cadastrados a taxa deixa de ser uma só: aqui, antes de o
  // cliente dizer onde mora, o honesto é anunciar a mais barata como
  // "a partir de".
  const areas = await areasDeEntrega(r.id);

  // O atendente automático no cardápio, se o dono ligou a chave deste
  // restaurante. Desligado, nada disso chega ao navegador.
  const comIa = await iaNoCardapioLigada(r.id);
  /**
   * O que o selo da entrega diz, em poucas palavras.
   *
   * Com bairros cadastrados a taxa deixa de ser uma só. Antes isso
   * virava "Entrega a partir de R$ 3,00", que é comprido e ainda esconde
   * o teto: quem mora longe descobria o valor de verdade só no fim do
   * pedido. Agora vai a faixa inteira -- "Entrega R$ 3,00 a R$ 10,00" --,
   * que cabe na linha da logo e não esconde nada.
   *
   * Com os bairros todos no mesmo preço, as duas pontas são iguais e o
   * selo volta a ser um valor só.
   */
  const taxas = areas.map((a) => a.feeCents);
  const menorTaxa = taxas.length ? Math.min(...taxas) : r.deliveryFeeCents;
  const maiorTaxa = taxas.length ? Math.max(...taxas) : r.deliveryFeeCents;
  const taxaAnunciada =
    menorTaxa === 0 && maiorTaxa === 0
      ? "Grátis"
      : menorTaxa === maiorTaxa
        ? formatCents(menorTaxa)
        : `${formatCents(menorTaxa)} a ${formatCents(maiorTaxa)}`;
  // o selo "Mais pedido" dos pratos que mais saíram no mês
  const campeoes = await maisPedidos(r.id);
  // a seção "Mais pedidos": o sistema escolhe pelas vendas do mês, e os
  // pratos que o dono fixou vêm antes (isso o cardápio já sabe)
  const vendidos = await maisVendidos(r.id);
  // entrou pelo link do restaurante: nada que leve aos outros (voltar, favoritos)
  const standalone = (await lockedStore())?.slug === r.slug;

  const status = openStatusLabel(r.openMode, r.openingHours);
  const place = [r.street && `${r.street}${r.number ? `, ${r.number}` : ""}`, r.neighborhood, [r.city, r.state].filter(Boolean).join(" - ")]
    .filter(Boolean)
    .join(" · ");
  const today = localClock().weekday;
  // as categorias de sabores de pizza não aparecem soltas: elas são o
  // catálogo que o cliente escolhe dentro da pizza montada
  const categories = r.menuCategories.filter((c) => c.products.length > 0 && !c.pizzaFlavors);
  const pizzaFlavors = r.menuCategories
    .filter((c) => c.pizzaFlavors)
    .flatMap((c) =>
      c.products.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        priceCents: p.promoPriceCents ?? p.priceCents,
        available: p.available,
        // o primeiro grupo de opções do sabor é a tabela de tamanhos
        sizes: (p.optionGroups[0]?.options ?? []).map((o) => ({ name: o.name, priceCents: o.priceCents, available: o.available })),
        categoryId: c.id,
        categoryName: c.name,
      })),
    );
  // Catálogo de acompanhamentos: as seções que o restaurante marcou como
  // acompanhamento. Diferente dos sabores de pizza, elas NÃO saem do
  // cardápio -- quem quer só um arroz continua pedindo um arroz. Esta lista
  // é a mesma seção servindo de opção dentro dos pratos que a aceitam.
  const addons = r.menuCategories
    .filter((c) => c.addons)
    .flatMap((c) =>
      c.products.map((p) => ({ id: p.id, name: p.name, priceCents: p.promoPriceCents ?? p.priceCents, available: p.available })),
    );
  // entrega pausada agora: o cliente precisa saber antes de montar o
  // carrinho, não só no checkout, senão escolhe tudo contando com entrega
  const entregaPausada = soRetirada(r.pickupOnlyUntil);
  const canOrder = open && !isPreview;
  const closedMessage = isPreview
    ? "Prévia: o restaurante ainda não está no ar."
    : !open
      ? `O restaurante está fechado agora${status.detail ? ` e ${status.detail}` : ""}.`
      : null;

  return (
    <div className="flex flex-col">
      {isPreview && (
        <div className="mb-4 flex items-center gap-2 rounded-card border border-info/40 bg-info/10 px-4 py-3 text-sm font-bold text-info">
          <Eye className="size-4 shrink-0" aria-hidden="true" />
          Prévia: só quem gerencia o restaurante vê esta página enquanto ele não está no ar.
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {/* Capa de ponta a ponta no celular, baixa como a de perfil do
              LinkedIn: é moldura, não vitrine. A vitrine agora é a seção
              Destaques, logo abaixo das abas -- e por isso a capa voltou a
              ser só a foto do restaurante. */}
          <section className="-mx-4 -mt-4 lg:mx-0 lg:mt-0">
            {/* Sete de largura para dois de altura no celular: 111px num
                aparelho de 390, um pouco mais que os 88 fixos de antes,
                que deixavam a foto uma tira. Em proporção, e não em
                pixel, para a foto sair com o mesmo corte em todo
                celular. No computador ela continua alta, porque lá sobra
                tela. */}
            <div className="relative aspect-[7/2] overflow-hidden bg-surface-2 sm:aspect-auto sm:h-40 lg:h-48 lg:rounded-card lg:border lg:border-line">
              {r.coverUrl ? (
                <Image
                  src={r.coverUrl}
                  alt=""
                  fill
                  priority
                  sizes="(min-width: 1024px) 60rem, 100vw"
                  className="object-cover"
                  style={enquadramentoDaCapa(r)}
                />
              ) : (
                <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_70%_30%,rgb(249_104_11/0.25),transparent_60%)]">
                  <LogoIcon className="h-16 opacity-50" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-bg/30" aria-hidden="true" />
              <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                {standalone ? <span /> : <BackButton />}
                {/* Sem o botão de compartilhar: saiu em 27/11/2026, a
                    pedido dele. Quem quer mandar o cardápio para alguém
                    copia o endereço da barra. */}
                <div className="flex items-center gap-2">
                  {/* O aberto/fechado em cima da capa.
                      
                      Ele morava no fim da linha da logo. Subiu em
                      30/11/2026 porque ele achou mais organizado assim
                      -- e é: embaixo, disputava a linha com a entrega,
                      a retirada e os dois botões, e aqui ocupa o canto
                      que o botão de compartilhar desocupou.
                      
                      Fundo com desfoque atrás: o selo pousa em cima de
                      foto, e foto clara comia o texto claro. */}
                  <span
                    className={cn(
                      // Miúdo: 22px de altura e letra de 11px. Pousado na
                      // capa ele não precisa gritar -- quem olha a foto
                      // vê o verde ou o cinza antes de ler a palavra.
                      "inline-flex h-[1.375rem] items-center gap-1 rounded-full pr-2.5 pl-2 text-[0.69rem] font-bold shadow-sm backdrop-blur-sm",
                      open ? "bg-success/90 text-white" : "bg-bg/80 text-muted ring-1 ring-black/5",
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full", open ? "animate-pulse bg-white" : "bg-faint")}
                      aria-hidden="true"
                    />
                    {open ? "Aberto" : "Fechado"}
                    {/* O "abre às 18:00" só na tela grande: no celular
                        ele dobrava a largura do selo em cima da foto, e
                        o horário inteiro está a um toque na bolinha do
                        calendário. */}
                    {status.detail && (
                      <span className="hidden font-semibold opacity-75 sm:inline">· {status.detail}</span>
                    )}
                  </span>
                  {!standalone && <FavoriteButton slug={r.slug} name={r.name} />}
                </div>
              </div>
            </div>

            {/* A logo com 80px, avançando metade sobre a capa. Com 64 ela
                sumia: é o rosto da casa, e o cliente reconhece o lugar por
                ela antes de ler o nome. */}
            <div className="relative -mt-10 px-4 lg:-mt-12 lg:px-6">
              <div className="flex items-end justify-between gap-3">
                <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-bg bg-surface-3 shadow-lg lg:size-24">
                  {r.logoUrl ? (
                    <Image src={r.logoUrl} alt={`Logo de ${r.name}`} fill sizes="96px" className="object-cover" />
                  ) : (
                    <LogoIcon className="h-11" />
                  )}
                </span>
                {/* A entrega e as bolinhas na mesma linha da logo.

                    Era uma linha própria, abaixo do nome, enquanto aqui
                    sobrava um vão branco do tamanho dela ao lado da
                    logo. Juntando, o cardápio sobe uma linha inteira --
                    e na primeira tela de celular isso é um prato a mais
                    à mostra. */}
                <span className="mb-1 flex min-w-0 flex-1 items-center justify-end gap-2">
              <InfoDoRestaurante
                naLinha
                selos={
                  <>
                    {/* Só a motinha com o valor, e a retirada. O tempo
                        de entrega e o pedido mínimo saíram em
                        30/11/2026, a pedido dele: nesta linha agora
                        cabe o essencial, e o resto está a um toque nas
                        bolinhas do lado. */}
                    {r.deliveryEnabled && !entregaPausada && (
                      <Chip icon={Bike}>
                        {/* Só a motinha e o valor: a palavra "Entrega"
                            é o que o desenho da moto já diz, e numa
                            linha disputada ela custava espaço sem
                            acrescentar nada. Fica para quem ouve a
                            tela, que não vê o ícone. */}
                        <span className="sr-only">Entrega </span>
                        {taxaAnunciada}
                      </Chip>
                    )}
                    {r.pickupEnabled && <Chip icon={ShoppingBag}>Retirada</Chip>}
                  </>
                }
                endereco={place || null}
                pagamento={
                  [r.pixKey && "Pix", r.acceptsCard && "cartão (crédito ou débito)", r.acceptsCash && "dinheiro"]
                    .filter(Boolean)
                    .join(", ")
                    .replace(/, ([^,]*)$/, " ou $1") || "combine com o restaurante"
                }
                instagram={r.instagram}
                horarios={r.openingHours.map((h) => ({
                  dia: WEEKDAYS[h.weekday],
                  texto: h.closed ? "Fechado" : `${h.opensAt} às ${h.closesAt}`,
                  hoje: h.weekday === today,
                }))}
              />
                </span>
              </div>

              <h1 className="mt-1.5 text-xl leading-tight font-extrabold tracking-tight sm:text-4xl">{r.name}</h1>

              {/* junto do aberto/fechado, que é onde o cliente olha para
                  saber se dá para pedir agora */}
              {entregaPausada && open && !isPreview && (
                <p className="mt-4 rounded-card border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-semibold text-warning">
                  No momento só estamos aceitando pedidos para retirada no balcão.
                </p>
              )}
            </div>
          </section>

          <div className="lg:px-6">
            {categories.length === 0 ? (
              <p className="mt-10 text-center text-muted">O cardápio ainda está sendo montado.</p>
            ) : (
              <RestaurantMenu
                restaurant={{ id: r.id, slug: r.slug, name: r.name }}
                categories={categories}
                pizzaFlavors={pizzaFlavors}
                addons={addons}
                canOrder={canOrder}
                closedMessage={closedMessage}
                maisPedidos={campeoes}
                maisVendidos={vendidos}
                // a seção Destaques só existe ligada, e com banner ligado
                banners={r.destaquesLigados ? r.banners : []}
                // o último pedido deste celular, de volta ao carrinho num toque
                pedirDeNovo
              />
            )}
          </div>
        </div>

        <aside className="sticky top-[5.75rem] hidden lg:block">
          <CartPanel restaurantId={r.id} minOrderCents={r.minOrderCents} closed={!canOrder} />
        </aside>
      </div>

      {/* O atendente só existe onde o dono ligou a chave. Quem decide é o
          servidor: desligada, o componente nem chega ao navegador. */}
      {comIa && <ChatIa slug={r.slug} nome={r.name} aberto={open} />}
    </div>
  );
}
