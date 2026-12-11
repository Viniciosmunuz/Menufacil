"use client";

import { BookOpen, Heart, Home, Info, MessageCircle, MessagesSquare, ReceiptText, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

import { cartCount, useCart } from "./cart-store";
import { abrirChat, useChat } from "./chat-store";
import { useDigitando } from "./digitando";

export const SITE_LINKS = [
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/sobre", label: "Sobre nós", icon: Info },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const itemClasses = (active: boolean) =>
  cn(
    "flex h-12 w-full items-center gap-3 rounded-control px-4 font-bold transition-colors",
    active ? "bg-brand-soft text-brand" : "text-muted hover:bg-surface-2 hover:text-ink",
  );

/** menu do site: lateral no computador, gaveta no celular */
export function SiteNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Menu do site">
      {SITE_LINKS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={itemClasses(active)}>
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** barra de baixo do celular; no link de um restaurante, só leva a ele */
export function BottomNav({ store }: { store?: { slug: string } | null }) {
  const pathname = usePathname();
  const cart = useCart();
  // conversa do pedido do 100% Delivery: quando existe, ela toma o último
  // lugar da barra. É onde o polegar já está, e é o lugar em que a pessoa
  // procura quando quer falar com o restaurante -- antes a conversa ficava
  // no meio da página do pedido, e quem queria falar tinha de ir caçar
  const chat = useChat();
  // com o teclado aberto a barra sobe para o meio da tela no iPhone: sai
  const teclado = useDigitando();
  // A página de venda é uma chegada de fora, do Instagram, e fala com o dono
  // do restaurante, não com quem vai pedir comida. Ali a barra só tiraria a
  // atenção do botão de contato.
  const venda = pathname === "/";
  // o cardápio de onde a pessoa veio: o restaurante do link, ou o do
  // carrinho. Sem nenhum dos dois não há cardápio nenhum para abrir -- a
  // lista de restaurantes saiu do site --, e o item não entra na barra.
  const menuSlug = store?.slug ?? cart.restaurant?.slug ?? null;
  // No site geral o carrinho fica no topo. No link do restaurante o topo
  // some no celular, e o carrinho vem para cá, onde o polegar alcança.
  const itensNoCarrinho = cartCount(cart);
  const carrinho = {
    href: "/carrinho",
    label: "Carrinho",
    icon: ShoppingCart,
    active: pathname === "/carrinho",
    badge: itensNoCarrinho || undefined,
    badgeLabel: "itens",
  };
  const orders = { href: "/meus-pedidos", label: "Pedidos", icon: ReceiptText, active: pathname === "/meus-pedidos" || pathname.startsWith("/pedido/") };

  type Item = {
    href?: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    badge?: number;
    /** o que o número do selo conta, para o leitor de tela */
    badgeLabel?: string;
    external?: boolean;
    /** abre alguma coisa em cima da tela em vez de navegar */
    aoTocar?: () => void;
  };

  const conversa: Item = { label: "Chat", icon: MessagesSquare, active: chat.aberto, aoTocar: abrirChat, badge: chat.naoLidas || undefined };
  const cardapio: Item[] = menuSlug
    ? [{ href: `/restaurante/${menuSlug}`, label: "Cardápio", icon: BookOpen, active: pathname.startsWith("/restaurante") }]
    : [];

  const items: Item[] = store
    ? [
        ...cardapio,
        orders,
        carrinho,
        // a conversa do pedido, quando existe, entra depois do carrinho
        ...(chat.ativo ? [conversa] : []),
      ]
    : [
        ...cardapio,
        orders,
        carrinho,
        chat.ativo ? conversa : { href: "/contato", label: "Contato", icon: MessageCircle, active: pathname === "/contato" },
      ];

  if (venda || teclado) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Navegação principal"
    >
      <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col">
        {items.map(({ href, label, icon: Icon, active, badge, badgeLabel = "novas", external, aoTocar }) => {
          // 72px de altura. Eram 56, e o toque errava: 56 é o mínimo que
          // passa na régua de acessibilidade, não o tamanho em que se acerta
          // de primeira com o celular na mão e o pedido para fazer. A barra
          // de navegação do Material tem 80, e os aplicativos que o dono usa
          // o dia inteiro ficam por aí -- 72 é esse tamanho sem a barra
          // comer a tela num celular pequeno.
          const classes = cn("flex h-18 w-full flex-col items-center justify-center gap-1 text-xs font-bold", active ? "text-brand" : "text-muted");
          const dentro = (
            <>
              {/* a pílula atrás do ícone: é o que diz em que aba se está sem
                  depender só da cor, que some na luz do sol */}
              <span
                className={cn(
                  "relative grid h-8 w-16 place-items-center rounded-full transition-colors",
                  active ? "bg-brand-soft" : "bg-transparent",
                )}
              >
                <Icon className="size-6" aria-hidden="true" />
                {badge !== undefined && (
                  <span className="absolute top-0 right-2 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[0.7rem] font-extrabold text-brand-ink tabular-nums">
                    {badge}
                  </span>
                )}
              </span>
              {label}
              {badge !== undefined && badge > 0 && (
                <span className="sr-only">
                  ({badge} {badgeLabel})
                </span>
              )}
            </>
          );
          return (
            <li key={label}>
              {aoTocar ? (
                <button type="button" onClick={aoTocar} aria-expanded={active} className={classes}>
                  {dentro}
                </button>
              ) : (
                <Link
                  href={href ?? "/"}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  aria-current={active ? "page" : undefined}
                  className={classes}
                >
                  {dentro}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
