"use client";

import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { LinkSobDemanda as Link } from "@/components/ui/link-sob-demanda";
import { cn } from "@/lib/cn";

/**
 * A COR DO MENU: uma só, o laranja da marca.
 *
 * Em 30/11/2026 cada seção chegou a ter um tom no ícone. No mesmo dia
 * ele mandou uma folha de referência com tudo laranja e pediu
 * "exatamente assim" -- e está certo: a cor por assunto é o que o miolo
 * dos cartões faz (ver `@/lib/tons`), e repetir isso no menu deixava a
 * tela com duas conversas de cor ao mesmo tempo.
 *
 * Aqui o que separa a seção aberta das outras não é mais a cor do
 * ícone, e sim o fundo: a aberta ganha o véu laranja e o filete na
 * borda.
 *
 * As formas chegaram a ser desenhadas à mão, na régua da folha. Ele
 * olhou e preferiu as de sempre: "quero os antigos, só que com a cor
 * nova". Eram as do lucide, e voltaram -- o que ficou da rodada foi o
 * laranja.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  /** marca ativo só na rota exata (usado no "Início" do painel) */
  exact?: boolean;
  /**
   * O título do grupo a que o item pertence no menu lateral ("Menu
   * principal", "Gestão"). Itens seguidos com o mesmo grupo ficam juntos
   * sob um título só; sem grupo, o menu é uma lista corrida, como no admin.
   */
  grupo?: string;
  /**
   * O nome curto, para a barra de baixo do celular: "Visão geral" e
   * "Cardápio digital" não cabem embaixo de um ícone.
   */
  curto?: string;
};

/** junta os itens seguidos do mesmo grupo, na ordem em que aparecem */
function emGrupos(items: NavItem[]) {
  const grupos: { titulo?: string; itens: NavItem[] }[] = [];
  for (const item of items) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === item.grupo) ultimo.itens.push(item);
    else grupos.push({ titulo: item.grupo, itens: [item] });
  }
  return grupos;
}

/**
 * O item clicado se acende na hora, antes de a tela nova chegar.
 *
 * Uma tela do painel leva de meio a um segundo para vir do servidor, e
 * até aqui nada no menu dizia que o clique pegou. No navegador a aba
 * girando dava esse recado; dentro do Menu Fácil PC, que não tem aba,
 * o menu ficava mudo e o clique parecia perdido.
 *
 * É o mesmo véu laranja do item ativo, posto por baixo do ícone e do
 * nome (daí o `isolate` e o `-z-10`): quem toca vê a marca sair do
 * lugar antigo e chegar no novo, sem nada rodando nem piscando.
 */
function AvisoDeEspera({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 bg-brand-soft", className)} />;
}

function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * O menu lateral. Compacto, fica só com os ícones.
 *
 * O salão pede a tela inteira: o mapa de mesas e o cardápio lado a lado
 * disputam cada centímetro, e dezessete rem de rótulos repetidos custam
 * uma coluna de mesas. Os ícones ficam, porque sair dali tem de continuar
 * sendo um toque.
 */
export function SidebarNav({ items, compacto = false }: { items: NavItem[]; compacto?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex min-h-0 flex-col overflow-y-auto [scrollbar-width:thin]" aria-label="Menu do painel">
      {emGrupos(items).map((grupo, n) => (
        <div
          key={grupo.titulo ?? n}
          // do segundo grupo em diante, uma linha fina separa um do outro
          className={cn("flex flex-col gap-1.5", n > 0 && "mt-4 border-t border-line pt-4")}
        >
          {/* O título do grupo ("Menu principal", "Gestão") saía escrito
              aqui. Saiu em 15/11/2026, a pedido dele: a linha entre um
              grupo e o outro já diz que são duas coisas. */}
          {grupo.itens.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={compacto ? item.label : undefined}
                className={cn(
                  "relative isolate flex h-11 shrink-0 items-center rounded-control transition-colors duration-200 [&_svg]:size-5 [&_svg]:shrink-0",
                  compacto ? "justify-center px-0" : "gap-3.5 px-3.5 text-[0.95rem] leading-none",
                  active
                    ? // o item da tela em que se está: fundo laranja bem suave,
                      // ícone e texto no laranja, e o filete na borda esquerda
                      "bg-brand-soft font-bold text-brand before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-brand"
                    : // o ícone fica laranja também parado, como na folha;
                      // quem muda é o fundo. O texto continua cinza, senão
                      // a coluna inteira vira laranja e nada se destaca.
                      "font-medium text-muted hover:bg-surface-2 [&_svg]:text-brand",
                )}
              >
                <AvisoDeEspera className="rounded-control" />
                {item.icon}
                {compacto ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

// No celular o menu vira uma faixa de abas que rola para o lado.
export function TabsNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      aria-label="Menu do painel"
    >
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative isolate flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold [&_svg]:size-4",
              active
                ? "border-brand bg-brand-soft text-brand"
                : "border-line bg-surface text-muted [&_svg]:text-brand",
            )}
          >
            <AvisoDeEspera className="rounded-full" />
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
