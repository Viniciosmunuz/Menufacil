import { Mail, MessageCircle } from "lucide-react";
import { Inter } from "next/font/google";
import Link from "next/link";

import { LogoIcon, LogoNome } from "@/components/brand/logo";
import { EMAIL, FUNDO_ESCURO, linkDoWhatsapp, SECOES } from "@/components/venda/conteudo";
import { MenuDoTopo, type LinkDoMenu } from "@/components/venda/menu-topo";
import { formatPhone } from "@/lib/format";
import { WHATSAPP_MENUFACIL } from "@/lib/contato";

// A casca da página principal, de propósito fora do grupo (site).
//
// O resto do site é a parte do cliente que vai comer: topo com busca, menu
// de categorias, seletor de cidade, barra de baixo. Aqui quem chega é dono
// de restaurante, e essa moldura toda contava a história errada -- parecia
// um aplicativo de delivery vendendo comida, quando o que se vende é o
// sistema.
//
// Quem entrou pelo link de um restaurante nunca chega aqui: o proxy manda
// de volta para o restaurante dele antes (ver src/proxy.ts).
//
// O miolo não tem largura própria: as seções da página vão de ponta a ponta
// (o topo e a chamada final são faixas escuras) e cada uma centraliza o seu
// conteúdo.

// As fontes desta página (ver .venda em globals.css). Carregadas aqui, e
// não na raiz, para o painel e o cardápio não baixarem fontes que não usam.
//
// Até 17/12/2026 o texto corrido era a Nunito, a mesma do sistema, e os
// títulos a Bricolage Grotesque. Ele pediu uma fonte "mais profissional":
// a Nunito, arredondada, dava cara de amador numa página que vende. Agora
// a página inteira é a Inter, a de quase todo site de software, com os
// títulos mais fechados. O painel e o cardápio continuam na Nunito.
const inter = Inter({
  variable: "--font-corpo",
  subsets: ["latin"],
});

// A barra do topo leva poucos links: quem chega aqui tem uma pergunta só
// ("isso serve para mim e quanto custa?") e o excesso espalha a atenção. O
// resto continua na página e no rodapé.
const LINKS: LinkDoMenu[] = [
  { href: `#${SECOES.filme}`, label: "Vídeo" },
  { href: `#${SECOES.recursos}`, label: "Soluções" },
  { href: `#${SECOES.lia}`, label: "Lia" },
  { href: `#${SECOES.planos}`, label: "Planos" },
];

export default function HomeLayout({ children }: LayoutProps<"/">) {
  const whatsapp = linkDoWhatsapp();
  const ano = new Date().getFullYear();

  return (
    <div data-fundo={FUNDO_ESCURO} className={`venda ${inter.variable} flex min-h-dvh flex-col overflow-x-clip`}>
      {/* A barra é uma pílula de vidro solta das bordas, no jeito do
          cabeçalho do Template Hotel dele (23/12/2026): fina, cantos todos
          arredondados, fundo quase transparente com desfoque. Continua
          grudada no alto ao rolar, como antes. O -mb deixa o topo da página
          passar por baixo dela em vez de começar depois. */}
      <header className="sticky top-0 z-40 -mb-[4.25rem] px-3 pt-2.5 text-ink sm:px-4 lg:-mb-[4.5rem] lg:pt-3">
        <div className="relative isolate mx-auto flex h-[3.25rem] max-w-6xl items-center gap-2 pr-2 pl-4 sm:pl-5 lg:h-14 lg:pr-2.5 lg:pl-6">
          {/* O vidro fica numa camada à parte: com o desfoque na própria
              barra, o menu do celular (fixed) ficaria preso dentro dela. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 rounded-full border border-white/70 bg-white/55 shadow-[0_8px_28px_-10px_rgb(54_37_32/0.28)] backdrop-blur-xl backdrop-saturate-150"
          />
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2">
            {/* no creme, o símbolo vermelho e o nome marrom (23/12/2026) */}
            <LogoIcon className="h-7 shrink-0 text-brand lg:h-8" title="Menu Fácil" />
            <LogoNome className="h-[1.05rem] text-ink lg:h-[1.2rem]" />
          </Link>

          <MenuDoTopo links={LINKS} whatsapp={whatsapp} />
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Rodapé enxuto, a pedido dele: uma linha com a marca, os mesmos
          links do topo e os dois contatos. Saíram a frase de descrição e a
          lista longa de links -- quem chegou até aqui já passou por todas as
          seções.

          A cidade voltou em 11/12/2026, na linha de baixo em vez de solta:
          quem vende para o vizinho precisa dizer que é do lado. Não há CNPJ
          para pôr ao lado dela, e inventar um é pior do que não ter. */}
      <footer className="bg-(--fundo-topo) text-white">
        <div className="mx-auto max-w-6xl px-5 pt-8 pb-7 sm:px-6 lg:py-9">
          <div className="flex flex-col items-center gap-5 lg:flex-row lg:justify-between lg:gap-6">
            <Link href="/" className="flex w-fit items-center gap-2">
              <LogoIcon className="h-8 shrink-0 text-creme" title="Menu Fácil" />
              <LogoNome className="h-[1.2rem] text-creme" />
            </Link>

            <nav aria-label="Rodapé">
              {/* no celular cada link tem altura de dedo (44 px) */}
              <ul className="flex flex-wrap justify-center gap-x-1 text-sm font-bold text-white/70 lg:gap-x-6 lg:gap-y-2 lg:text-white/60">
                {LINKS.map(({ href, label }) => (
                  <li key={href}>
                    <a href={href} className="flex min-h-11 items-center px-1.5 hover:text-white lg:min-h-0 lg:px-0">
                      {label}
                    </a>
                  </li>
                ))}
                <li>
                  <Link href="/entrar" className="flex min-h-11 items-center px-1.5 hover:text-white lg:min-h-0 lg:px-0">
                    Entrar
                  </Link>
                </li>
              </ul>
            </nav>

            <ul className="flex w-full flex-col items-stretch gap-2 text-sm text-white/75 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-5 lg:text-white/60">
              {whatsapp && (
                <li>
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 hover:text-white sm:border-0 sm:px-0 lg:min-h-0"
                  >
                    <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                    {formatPhone(WHATSAPP_MENUFACIL)}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={`mailto:${EMAIL}`}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 break-all hover:text-white sm:break-normal sm:border-0 sm:px-0 lg:min-h-0"
                >
                  <Mail className="size-4 shrink-0" aria-hidden="true" />
                  {EMAIL}
                </a>
              </li>
            </ul>
          </div>

          <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-white/50 max-lg:leading-relaxed lg:mt-7 lg:text-left lg:text-white/40">
            © {ano} Menu Fácil · Presidente Figueiredo - AM. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
