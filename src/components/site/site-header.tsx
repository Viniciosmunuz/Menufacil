import Link from "next/link";

import { Logo } from "@/components/brand/logo";

import { CartIconLink } from "./cart-icon";
import { MobileMenu } from "./mobile-menu";

// Topo das páginas do site que não são o link de um restaurante (sobre,
// contato, favoritos, carrinho). Quem entrou pelo link vê o topo do
// restaurante, que é outro componente.
//
// A busca e o seletor de cidade saíram com a lista de restaurantes, em
// 07/12/2026: os dois só serviam para filtrar aquela lista.
export function SiteHeader() {
  return (
    <header className="z-30 border-b border-line bg-bg/90 backdrop-blur lg:sticky lg:top-0">
      <div className="mx-auto flex max-w-[90rem] items-center gap-2 px-4 py-3 sm:gap-3 lg:px-6">
        <MobileMenu />
        <Link href="/" className="min-w-0 shrink" aria-label="Menu Fácil: início">
          <Logo />
        </Link>
        <CartIconLink className="ml-auto" />
      </div>
    </header>
  );
}
