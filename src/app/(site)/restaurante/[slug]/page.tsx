import { createHash } from "node:crypto";

import { Eye } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { LogoIcon } from "@/components/brand/logo";
import { CartPanel } from "@/components/site/cart-panel";
import { FavoriteButton } from "@/components/site/favorites";
import { EnderecoDaLoja } from "@/components/site/endereco-da-loja";
import { BackButton } from "@/components/site/restaurant-actions";
import { RestaurantMenu } from "@/components/site/restaurant-menu";
import { cn } from "@/lib/cn";
import { enquadramentoDaCapa } from "@/lib/enquadrar-capa";
import { classeDoTema } from "@/lib/temas";
import { soRetirada } from "@/lib/opening-hours";
import { openStatusLabel } from "@/lib/opening-hours";
import { SHARE_LOGO_SIZE, appUrl } from "@/lib/site";
import { getPublicRestaurant, maisPedidos, maisVendidos } from "@/server/public/restaurants";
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
 * O desenho do Instagram.
 *
 * Mora aqui porque o lucide-react não traz mais ícone de marca -- eles
 * saíram da biblioteca, e `import { Instagram }` não existe mais. É a
 * mesma forma de sempre (moldura arredondada, lente e o pontinho), com
 * traço de 2 e `currentColor`, para combinar com os outros ícones da
 * tela em vez de destoar deles.
 */
function IconeInstagram({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default async function RestaurantPage({ params, searchParams }: PageProps<"/restaurante/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await getPublicRestaurant(slug, sp.previa === "1");
  if (!data) notFound();
  const { restaurant: r, isPreview, open } = data;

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
    // A classe tambem aqui, e nao so na casca: na previa do admin a loja
    // ainda nao esta ACTIVE, o `lockedStore` devolve nulo e a casca cai no
    // tema da marca. Repetida, a classe nao custa nada.
    <div className={cn("flex flex-col", classeDoTema(r.tema))}>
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
              {/* O NOME AO LADO DA LOGO, e não embaixo.

                  Pedido dele em 01/12/2026, com uma referência na mão: a
                  logo e o nome formam um bloco só, que é como se lê o
                  letreiro de uma casa -- o desenho e o nome juntos. Antes
                  o nome caía numa linha própria e a logo dividia a sua com
                  os selos, então o rosto da casa ficava ao lado de "R$
                  3,00" e o nome, sozinho, parecia legenda da foto.

                  Não custa altura: são as mesmas duas linhas de antes, com
                  o conteúdo trocado de lugar.

                  `items-end` para o nome pousar na base da logo, e nome
                  comprido quebra em duas linhas em vez de ser cortado --
                  nome de restaurante cortado no meio é o único jeito de
                  essa linha dar errado. */}
              <div className="flex flex-wrap items-end gap-3">
                <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-bg bg-surface-3 shadow-lg lg:size-24">
                  {r.logoUrl ? (
                    <Image src={r.logoUrl} alt={`Logo de ${r.name}`} fill sizes="96px" className="object-cover" />
                  ) : (
                    <LogoIcon className="h-11" />
                  )}
                </span>
                {/* Duas linhas no máximo, e aí ele para de crescer.

                    O nome está alinhado pela base da logo, então um nome
                    comprido cresce para CIMA -- e para cima é a foto da
                    capa. Até duas linhas ele fica na beirada, que o
                    degradê já clareia; da terceira em diante entraria no
                    meio da foto, e texto escuro sobre foto escura não se
                    lê. Nome que precise de três linhas passa dos 40
                    caracteres, o que nenhum restaurante nosso tem. */}
                <h1 className="mb-1 line-clamp-2 min-w-0 flex-1 text-xl leading-tight font-extrabold tracking-tight sm:text-4xl">
                  {r.name}
                </h1>
                {/* O alfinete do endereço, de volta à direita do nome.

                    Pedido dele em 02/12/2026: dos dois que havia embaixo,
                    fica este e sai o relógio. O endereço e a forma de
                    pagamento abrem num painel logo abaixo, que é por isso
                    que esta linha quebra (`flex-wrap`).

                    Endereço vazio não some com o painel: a forma de
                    pagamento sozinha já vale o toque. */}
                <EnderecoDaLoja
                  endereco={place || null}
                  pagamento={
                    [r.pixKey && "Pix", r.acceptsCard && "cartão (crédito ou débito)", r.acceptsCash && "dinheiro"]
                      .filter(Boolean)
                      .join(", ")
                      .replace(/, ([^,]*)$/, " ou $1") || "combine com o restaurante"
                  }
                />
                {/* O Instagram, ao lado dele.

                    O arroba da casa, que o dono já tem cadastrado no
                    painel. Saiu de dentro do painel do endereço, onde era
                    uma linha de texto: um atalho que leva para fora não
                    precisa de um toque antes.

                    Casa sem arroba cadastrado não mostra nada aqui. */}
                {r.instagram && (
                  <a
                    href={`https://instagram.com/${r.instagram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram de ${r.name}`}
                    title={`@${r.instagram}`}
                    className="mb-1 grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-brand transition-colors hover:border-brand/60 [&_svg]:size-4"
                  >
                    <IconeInstagram />
                  </a>
                )}
              </div>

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
    </div>
  );
}
