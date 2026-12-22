import { ArrowRight, Check, ChevronDown, CirclePlay, Mic } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { LogoIcon } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { linkWhatsappMenuFacil } from "@/lib/contato";

import { CadastroRapido } from "./contato-rapido";
import {
  BENEFICIOS,
  BENEFICIOS_TEXTO,
  COMO_FUNCIONA,
  COMO_FUNCIONA_TEXTO,
  DEPOIMENTOS,
  DUVIDAS,
  FINAL,
  LIA,
  PLANOS,
  PLANOS_TEXTO,
  SECOES,
  SELOS_DO_TOPO,
  SOLUCOES_TEXTO,
  TOPO,
  type Plano,
} from "./conteudo";
import { Celular, TELAS } from "./mockups";
import { Solucoes as AbasDeSolucoes } from "./solucoes";

// A página do MenuFácil: é a home e é a página de venda, porque são a mesma
// coisa. Quem chega aqui é dono de restaurante, quase sempre pelo Instagram
// e pelo celular.
//
// Em 17/12/2026 ele achou a página poluída e pediu ela mais objetiva,
// bonita e "na mesma escala". O que mudou:
//
//  - o vídeo subiu para o topo, grande, logo abaixo do título: é a melhor
//    prova de que o sistema funciona, e estava escondido no meio da página;
//  - saíram o teste de 7 dias, a esteira de promessas, os aparelhos do
//    topo, o "antes e depois" e a faixa de Totem e Salão sob consulta (o
//    Totem não é mais oferecido e o Salão entrou no plano Delivery);
//  - um botão principal por bloco, e um só desenho para título, cartão,
//    espaçamento e botão em todas as seções (ver Secao e Titulo abaixo).
//
// Nada foi inventado para encher: nenhum cliente, número ou depoimento
// aparece sem existir, e o que a Lia promete é o que ela já faz.
//
// Os textos que mudam com o tempo (preço, plano, links, perguntas) estão em
// conteudo.ts.

/** a largura do conteúdo, com a margem do celular */
function Miolo({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-6", className)}>{children}</div>;
}

/**
 * Uma seção da página: o mesmo respiro em cima e embaixo em todas, para a
 * página andar num ritmo só. `tom` pinta a faixa de creme e alterna o
 * fundo sem precisar de linha separando.
 */
function Secao({
  id,
  tom = "claro",
  children,
}: {
  id?: string;
  tom?: "claro" | "creme";
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("scroll-mt-20 py-16 sm:py-28", tom === "creme" && "bg-surface/60")}>
      <Miolo>{children}</Miolo>
    </section>
  );
}

function BotaoDoForm({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <a href={`#${SECOES.cadastro}`} className={buttonClasses("primary", "lg", className)}>
      {children}
    </a>
  );
}

/** o cabeçalho de toda seção: o mesmo tamanho de título e de apoio em todas */
function Titulo({ children, destaque, sub }: { children: ReactNode; destaque?: string; sub?: string }) {
  return (
    <div className="surge mx-auto mb-10 max-w-2xl text-center sm:mb-14">
      <h2 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
        {children}
        {destaque && (
          <>
            {" "}
            <span className="text-brand">{destaque}</span>
          </>
        )}
      </h2>
      {sub && <p className="mx-auto mt-4 max-w-xl text-[1.05rem] leading-relaxed text-pretty text-muted sm:text-lg">{sub}</p>}
    </div>
  );
}

/** a lista com o sinal laranja, a mesma na Lia e nos planos */
function ListaDeCheck({ itens, className }: { itens: string[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-3", className)}>
      {itens.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[0.98rem] leading-snug">
          <Check className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={3} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── 1. topo e vídeo ──────────────────────────────────────────────────

/**
 * A onda vermelha que corta o fundo do topo, como na referência: uma faixa
 * larga atrás dos celulares e um filete fino lá em cima, à direita.
 */
function OndaDoTopo() {
  // dois desenhos: o celular é alto e estreito, o computador largo e baixo,
  // e uma onda só esticada nos dois ficava torta num deles
  return (
    <>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full lg:hidden"
        viewBox="0 0 400 1000"
        preserveAspectRatio="none"
      >
        <path d="M-20 860 C 100 790, 230 720, 420 610 L 420 760 C 270 800, 120 870, -20 930 Z" fill="url(#onda-topo)" />
        <path d="M335 0 C 360 45, 380 80, 420 110" fill="none" stroke="#b43e2c" strokeOpacity="0.8" strokeWidth="2" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        viewBox="0 0 1440 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <path d="M-40 700 C 300 640, 700 560, 1000 470 C 1180 415, 1330 340, 1480 250 L 1480 470 C 1250 560, 1000 640, 700 700 C 400 755, 150 780, -40 800 Z" fill="url(#onda-topo)" />
        <path d="M1130 0 C 1230 70, 1330 120, 1480 150" fill="none" stroke="#b43e2c" strokeOpacity="0.8" strokeWidth="2.5" />
      </svg>
      <svg aria-hidden="true" className="absolute size-0">
        <defs>
          <linearGradient id="onda-topo" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#b43e2c" stopOpacity="0.15" />
            <stop offset="0.55" stopColor="#b43e2c" stopOpacity="0.9" />
            <stop offset="1" stopColor="#d4553f" stopOpacity="0.95" />
          </linearGradient>
        </defs>
      </svg>
    </>
  );
}

/**
 * Os dois celulares inclinados: o cardápio do cliente à esquerda e o painel
 * do restaurante à direita, um passando por cima do outro. São capturas
 * reais do sistema com a marca nova (mockups.tsx), não telas desenhadas.
 * No celular eles ficam cortados embaixo pela faixa dos selos.
 */
function CelularesDoTopo() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[21rem] w-full max-w-[24rem] overflow-hidden min-[400px]:h-[23rem] sm:h-[26rem] sm:max-w-[28rem] lg:h-[34rem] lg:max-w-none lg:overflow-visible"
    >
      <div className="absolute top-[11%] left-[2%] w-[47%] -rotate-[7deg]">
        <Celular tela={TELAS.cardapio} sizes="(min-width: 1024px) 15rem, 12rem" />
      </div>
      <div className="absolute top-0 right-[2%] w-[47%] -rotate-[4deg]">
        <Celular tela={TELAS.painel} sizes="(min-width: 1024px) 15rem, 12rem" priority />
      </div>
    </div>
  );
}

/** a faixa com os três selos, no pé do topo */
function SelosDoTopo() {
  return (
    <ul className="relative z-10 -mt-6 grid grid-cols-3 rounded-2xl border border-white/12 bg-[#241815]/95 py-3.5 shadow-[0_24px_50px_-24px_rgb(0_0_0/0.8)] backdrop-blur sm:py-4 lg:mt-0">
      {SELOS_DO_TOPO.map(({ titulo, icon: Icon }) => (
        <li
          key={titulo}
          className="flex min-w-0 flex-col items-center gap-1.5 border-l border-white/12 px-2 text-center first:border-l-0 sm:flex-row sm:justify-center sm:gap-3 sm:text-left"
        >
          <Icon className="size-6 shrink-0 text-amarelo sm:size-7" strokeWidth={2} aria-hidden="true" />
          <span className="text-[0.78rem] leading-tight font-semibold text-white/85 min-[400px]:text-[0.84rem] sm:text-[0.95rem]">
            {titulo}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * O topo: selo, título em duas cores, uma frase, os dois botões, os dois
 * celulares inclinados e a faixa com três selos.
 *
 * 22/12/2026, no desenho da referência que ele mandou, com menos texto e
 * nas cores da marca nova: tudo alinhado à esquerda, a onda vermelha no
 * fundo marrom, os celulares embaixo dos botões no celular e ao lado do
 * texto no computador.
 */
export function Topo() {
  return (
    <section id={SECOES.topo} className="palco-topo relative scroll-mt-20 overflow-hidden text-white">
      <OndaDoTopo />
      <Miolo className="relative pt-8 pb-8 sm:pt-12 lg:pt-16 lg:pb-14">
        <div className="grid items-center lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-brand/70 px-4 py-1.5 text-[0.74rem] font-bold tracking-[0.12em] text-white/90 uppercase">
              <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
              {TOPO.etiqueta}
            </p>

            <h1 className="mt-5 text-[2.5rem] leading-[1.02] font-extrabold tracking-tight min-[400px]:text-[2.75rem] sm:text-[3.4rem] lg:mt-6 lg:text-[3.6rem] xl:text-[4rem]">
              <span className="block text-balance">{TOPO.titulo}</span> <span className="block text-balance text-brand">{TOPO.tituloDestaque}</span>
            </h1>

            <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-pretty text-white/75 sm:text-lg lg:mt-6">{TOPO.texto}</p>

            <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:mt-8">
              <BotaoDoForm className="shadow-[0_14px_30px_-12px_rgb(180_62_44/0.8)]">
                {TOPO.botao}
                <ArrowRight className="size-5" aria-hidden="true" />
              </BotaoDoForm>
              {/* o segundo caminho: um botão de contorno que desce para o vídeo */}
              <a
                href={`#${SECOES.filme}`}
                className="inline-flex h-13 items-center justify-center gap-2.5 rounded-control border border-brand/70 px-6 text-base font-bold whitespace-nowrap text-white transition-colors hover:border-brand hover:bg-white/5"
              >
                <CirclePlay className="size-5 text-brand" aria-hidden="true" />
                {TOPO.secundario}
              </a>
            </div>
          </div>

          <div className="mt-8 lg:mt-0">
            <CelularesDoTopo />
          </div>
        </div>

        <SelosDoTopo />
      </Miolo>
    </section>
  );
}

/**
 * O vídeo, numa faixa escura só dele, logo abaixo do topo: é a melhor
 * prova de que o sistema funciona, e o escuro faz dele o ponto forte da
 * página sem precisar de enfeite.
 *
 * O vídeo não começa sozinho: ele tem narração, e vídeo que fala sem
 * ninguém pedir faz a pessoa fechar a aba. `preload="none"` para não
 * baixar 8,4 MB de quem nunca vai apertar o play. A capa é um quadro do
 * próprio vídeo (trocada em 22/12/2026): a comanda saindo na impressora e
 * o pedido chegando no painel. Antes era a abertura, quase toda branca.
 */
export function Filme() {
  return (
    <section id={SECOES.filme} className="palco-noite scroll-mt-20 py-16 text-white sm:py-24">
      <Miolo>
        <div className="surge mx-auto mb-10 max-w-2xl text-center sm:mb-12">
          <h2 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
            Veja o sistema <span className="text-brand">funcionando</span>
          </h2>
          <p className="mt-4 text-[1.05rem] text-white/75 sm:text-lg">Do pedido no celular à comanda impressa, em 54 segundos.</p>
        </div>
        <figure className="surge mx-auto max-w-5xl">
          <div className="overflow-hidden rounded-[1.25rem] border border-white/10 bg-[#0a0706] shadow-[0_50px_100px_-40px_rgb(0_0_0/0.9)]">
            <video className="block aspect-video w-full" controls playsInline preload="none" poster="/venda/demo-balcao-poster.jpg">
              <source src="/venda/demo-balcao.mp4" type="video/mp4" />
              O seu navegador não abre vídeo. Fale com a gente no WhatsApp que mostramos o sistema por chamada.
            </video>
          </div>
          <figcaption className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-white/70">
            <CirclePlay className="size-4 text-brand" aria-hidden="true" />
            Aperte o play para assistir com som.
          </figcaption>
        </figure>
      </Miolo>
    </section>
  );
}

/** logo abaixo do topo: os restaurantes que já usam */
export type NaVitrine = { slug: string; name: string; logoUrl: string | null };

/**
 * Quem já usa, numa linha parada.
 *
 * Era uma esteira andando, e com um cliente só na lista o mesmo nome
 * passava dezesseis vezes. Parada, cada restaurante aparece uma vez, como
 * link para o cardápio dele; a linha cresce sozinha conforme a lista
 * (VITRINE em conteudo.ts) cresce.
 */
export function QuemJaUsa({ restaurantes }: { restaurantes: NaVitrine[] }) {
  if (restaurantes.length === 0) return null;
  return (
    <section className="border-y border-line py-7">
      <Miolo className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
        <p className="text-[0.72rem] font-extrabold tracking-[0.14em] text-muted uppercase">Já usam o Menu Fácil</p>
        {restaurantes.map((r) => (
          <Link key={r.slug} href={`/restaurante/${r.slug}`} className="flex items-center gap-2.5 hover:text-brand">
            <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-surface">
              {r.logoUrl ? (
                <Image src={r.logoUrl} alt="" fill sizes="32px" className="object-cover" />
              ) : (
                <LogoIcon className="h-4 opacity-60" />
              )}
            </span>
            <span className="text-[0.95rem] font-extrabold">{r.name}</span>
          </Link>
        ))}
      </Miolo>
    </section>
  );
}

// ─── benefícios e como funciona ───────────────────────────────────────

/** o cabeçalho das seções novas: alinhado à esquerda, com o traço laranja */
function TituloComTraco({
  etiqueta,
  children,
  className,
}: {
  etiqueta: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("surge mb-7", className)}>
      <p className="flex items-center gap-2.5 text-[0.82rem] font-bold text-brand-deep">
        <span className="h-[3px] w-6 rounded-full bg-brand" aria-hidden="true" />
        {etiqueta}
      </p>
      <h2 className="mt-3 text-[1.85rem] leading-[1.1] font-extrabold tracking-tight text-balance min-[430px]:text-[2rem] lg:text-[2.6rem]">
        {children}
      </h2>
    </div>
  );
}

/**
 * Benefícios: o que o restaurante ganha, de uma olhada.
 *
 * No celular, dois cartões por linha. No computador, uma faixa só com os
 * seis. Até 22/12/2026 ela encostava no pé do topo escuro; com o topo novo,
 * que tem a faixa de selos dele, ela desceu e ganhou respiro.
 * Os textos estão em conteudo.ts.
 */
export function Beneficios() {
  return (
    <section className="py-14 sm:py-20 lg:pt-16 lg:pb-16">
      <Miolo>
        <TituloComTraco etiqueta={BENEFICIOS_TEXTO.etiqueta} className="lg:sr-only">
          {BENEFICIOS_TEXTO.titulo}
        </TituloComTraco>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6 lg:gap-0 lg:rounded-[1.25rem] lg:border lg:border-line lg:bg-bg lg:py-2 lg:shadow-[0_30px_60px_-40px_rgb(54_37_32/0.45)]">
          {BENEFICIOS.map(({ titulo, texto, icon: Icon }) => (
            <li
              key={titulo}
              className="surge flex flex-col rounded-2xl border border-line bg-bg p-4 shadow-[0_12px_30px_-24px_rgb(54_37_32/0.5)] lg:items-center lg:rounded-none lg:border-0 lg:border-l lg:bg-transparent lg:px-4 lg:py-5 lg:text-center lg:shadow-none lg:first:border-l-0"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand lg:size-11">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 text-[0.98rem] leading-tight font-bold">{titulo}</h3>
              <p className="mt-1.5 text-[0.86rem] leading-snug text-muted">{texto}</p>
            </li>
          ))}
        </ul>
      </Miolo>
    </section>
  );
}

/**
 * Como funciona: o caminho do pedido, do link do cliente até a comanda no
 * balcão. No celular, etapas de cima para baixo ligadas por uma linha; no
 * computador, o título à esquerda e as quatro etapas lado a lado.
 *
 * Os botões "Veja funcionando no vídeo" saíram no mesmo dia, a pedido dele:
 * o vídeo já vem logo abaixo.
 */
export function ComoFunciona() {
  return (
    <section className="bg-surface py-14 sm:py-20 lg:py-24">
      <Miolo className="lg:grid lg:grid-cols-[0.8fr_2fr] lg:items-center lg:gap-12">
        <div>
          <TituloComTraco etiqueta={COMO_FUNCIONA_TEXTO.etiqueta} className="lg:mb-0">
            {COMO_FUNCIONA_TEXTO.titulo}
          </TituloComTraco>
        </div>
        <ol className="flex flex-col lg:grid lg:grid-cols-4 lg:gap-4">
          {COMO_FUNCIONA.map(({ titulo, texto, icon: Icon }, i) => {
            const ultimo = i === COMO_FUNCIONA.length - 1;
            return (
              <li
                key={titulo}
                className="surge relative flex gap-4 pb-7 last:pb-0 lg:flex-col lg:rounded-[1.25rem] lg:border lg:border-line lg:bg-bg lg:p-5 lg:pb-6 lg:shadow-[0_20px_40px_-32px_rgb(54_37_32/0.45)] lg:last:pb-6"
              >
                {!ultimo && (
                  <span
                    className="absolute top-12 bottom-0 left-6 w-0.5 -translate-x-1/2 bg-brand/25 lg:hidden"
                    aria-hidden="true"
                  />
                )}
                <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-brand text-brand-ink shadow-[0_10px_24px_-10px_rgb(180_62_44/0.7)]">
                  <Icon className="size-[1.35rem]" aria-hidden="true" />
                  <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-[#362520] text-[0.7rem] font-extrabold text-white">
                    {i + 1}
                  </span>
                </span>
                <div className="min-w-0 pt-1 lg:pt-0">
                  <h3 className="text-[1.05rem] leading-tight font-bold">{titulo}</h3>
                  <p className="mt-1.5 text-[0.95rem] leading-snug text-muted lg:text-[0.9rem]">{texto}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </Miolo>
    </section>
  );
}

// ─── 2. soluções ──────────────────────────────────────────────────────

export function Solucoes() {
  return (
    <Secao id={SECOES.recursos}>
      <Titulo destaque={SOLUCOES_TEXTO.tituloDestaque} sub={SOLUCOES_TEXTO.texto}>
        {SOLUCOES_TEXTO.titulo}
      </Titulo>
      <div className="surge">
        <AbasDeSolucoes />
      </div>
    </Secao>
  );
}

// ─── 3. a Lia ─────────────────────────────────────────────────────────

/**
 * A conversa da Lia, dentro do celular.
 *
 * É desenhada, e não uma captura: print de WhatsApp de cliente não entra
 * em página de venda. O que ela diz aqui é o que ela faz no sistema hoje
 * -- responder, anotar, ouvir áudio, mandar o Pix -- e nada além (ver LIA
 * em conteudo.ts). As medidas são em cqw porque a tela do aparelho é um
 * contêiner: a conversa encolhe junto com o celular.
 */
function ConversaDaLia() {
  return (
    <div className="flex aspect-[9/17.4] flex-col bg-[#efeae2] text-[#111b21]">
      <div className="flex items-center gap-[3cqw] border-b border-[#e3ded6] bg-[#f7f5f3] px-[4.5cqw] py-[3cqw]">
        {/* sem a foto dela aqui: a única arte da Lia que fica na página é a
            de corpo inteiro, no topo (pedido dele em 17/12/2026) */}
        <span className="grid size-[11.5cqw] shrink-0 place-items-center rounded-full bg-brand text-[5cqw] font-extrabold text-white">
          L
        </span>
        <span className="leading-tight">
          <span className="block text-[4.6cqw] font-extrabold">{LIA.nome}</span>
          <span className="block text-[3.3cqw] font-bold text-success">online</span>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-end gap-[2.2cqw] overflow-hidden px-[3.6cqw] py-[3.4cqw]">
        {LIA.conversa.map((m, i) => {
          const dela = m.de === "lia";
          return (
            <div
              key={i}
              className={cn(
                "max-w-[82%] rounded-[4cqw] px-[3.4cqw] pt-[2.4cqw] pb-[1.4cqw] text-[4.2cqw] leading-snug shadow-[0_1px_1px_rgb(0_0_0/0.12)]",
                dela ? "self-start rounded-bl-[1cqw] bg-white" : "self-end rounded-br-[1cqw] bg-[#d9fdd3]",
              )}
            >
              {m.tipo === "audio" ? (
                <span className="flex h-[7cqw] w-[44cqw] items-center gap-[0.9cqw]">
                  {ONDA.map((h, k) => (
                    <span key={k} className="w-[1cqw] rounded-full bg-brand" style={{ height: `${h}%` }} />
                  ))}
                </span>
              ) : m.tipo === "pix" ? (
                <span className="flex items-center gap-[3cqw]">
                  <QrDeEnfeite />
                  <span>
                    <span className="block text-[3cqw] font-bold text-[#667781]">Pix do pedido</span>
                    <span className="mt-[1.4cqw] inline-block rounded-full bg-brand px-[3cqw] py-[0.9cqw] text-[2.9cqw] font-extrabold text-white">
                      Copiar código
                    </span>
                  </span>
                </span>
              ) : (
                m.texto
              )}
              <span className="mt-[0.4cqw] block text-right text-[2.6cqw] text-[#667781]">{m.hora}</span>
            </div>
          );
        })}
      </div>

      {/* o campo de escrever, como no aplicativo: fecha o pé da tela */}
      <div className="flex items-center gap-[2cqw] bg-[#f7f5f3] px-[3.2cqw] pt-[2.4cqw] pb-[4.6cqw]">
        <span className="flex h-[9.4cqw] flex-1 items-center rounded-full border border-[#e3ded6] bg-white px-[4cqw] text-[3.6cqw] text-[#8696a0]">
          Mensagem
        </span>
        <span className="grid size-[9.4cqw] shrink-0 place-items-center rounded-full bg-[#1daa61] text-white">
          <Mic className="size-[4.6cqw]" />
        </span>
      </div>
    </div>
  );
}

/**
 * Um QR de enfeite para o cartão do Pix.
 *
 * Tem os três cantos e o miolo pontilhado de um QR, mas não é um código de
 * verdade e não leva a lugar nenhum: desenho fixo, calculado uma vez. Antes
 * era um quadrado com "QR" escrito, e ele marcou como coisa por acabar.
 */
function QrDeEnfeite() {
  const N = 21;
  const canto = (x: number, y: number) => {
    const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
    return d === 3 || d <= 1;
  };
  const cheio = (x: number, y: number) => {
    if (x < 7 && y < 7) return canto(x, y);
    if (x >= N - 7 && y < 7) return canto(x - (N - 7), y);
    if (x < 7 && y >= N - 7) return canto(x, y - (N - 7));
    if (x < 8 && y < 8) return false;
    if (x >= N - 8 && y < 8) return false;
    if (x < 8 && y >= N - 8) return false;
    return ((x * 7 + y * 13 + ((x * y) % 5) * 3 + (x ^ y)) % 7) < 3;
  };
  const d: string[] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (cheio(x, y)) d.push(`M${x} ${y}h1v1h-1z`);
  return (
    <span className="block size-[17cqw] shrink-0 rounded-[1.6cqw] border border-[#e3ded6] bg-white p-[1.4cqw]">
      <svg viewBox={`0 0 ${N} ${N}`} className="block size-full" shapeRendering="crispEdges">
        <path d={d.join("")} fill="#111b21" />
      </svg>
    </span>
  );
}

/** a altura de cada barra da onda do áudio, em % */
const ONDA = [34, 70, 46, 92, 58, 78, 38, 100, 64, 44, 86, 54, 76, 34, 90, 60, 40, 82, 50, 68, 30, 78, 46, 64];

/**
 * A Lia, numa seção só dela: um cartão grafite com a Lia em destaque, o que
 * ela faz em quatro linhas e a conversa acontecendo dentro do celular --
 * quem vende pelo WhatsApp reconhece a cena.
 *
 * A foto do rosto dela saiu em 17/12/2026, a pedido dele: a arte de corpo
 * inteiro é a única que fica. Em 22/12/2026 essa arte saiu do topo e veio
 * para cá, em destaque: no celular cortada na cintura, no alto do cartão;
 * no computador de corpo inteiro, à esquerda, com a cabeça passando da
 * borda do cartão, como na imagem de referência dele.
 */
export function Lia() {
  return (
    <Secao id={SECOES.lia} tom="creme">
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden rounded-[1.5rem] bg-[#362520] px-5 pb-9 text-white shadow-[0_40px_80px_-40px_rgb(54_37_32/0.8)] max-lg:-mx-1 sm:px-10 lg:grid-cols-[0.72fr_1.18fr_0.7fr] lg:gap-10 lg:overflow-visible lg:rounded-[2rem] lg:px-12 lg:py-14">
        {/* computador: a Lia de corpo inteiro, de pé no pé do cartão */}
        <div className="relative hidden self-stretch lg:block" aria-hidden="true">
          <div className="absolute inset-x-0 top-[20%] bottom-[-3.5rem] rounded-t-full bg-brand/35 blur-3xl" />
          <Image
            src="/venda/lia-nova.webp"
            alt=""
            width={520}
            height={979}
            sizes="16rem"
            className="absolute bottom-[-3.5rem] left-1/2 h-auto w-[16rem] max-w-none -translate-x-1/2 drop-shadow-[0_20px_30px_rgb(0_0_0/0.35)]"
          />
        </div>

        <div className="surge min-w-0 text-center lg:text-left">
          {/* celular: a Lia em destaque, cortada na cintura */}
          <div className="relative mx-auto h-[15.5rem] w-full max-w-[19rem] overflow-hidden lg:hidden" aria-hidden="true">
            <div className="absolute inset-x-[12%] top-[18%] bottom-0 rounded-t-full bg-brand/40 blur-2xl" />
            <Image
              src="/venda/lia-nova.webp"
              alt=""
              width={520}
              height={979}
              sizes="12rem"
              className="absolute top-4 left-1/2 h-auto w-[12rem] -translate-x-1/2"
            />
            <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#362520] to-transparent" />
          </div>

          {/* A etiqueta "Lia, assistente virtual do Menu Fácil" saiu em
              22/12/2026, a pedido dele: no celular ela cortava a arte. */}
          <h2 className="mt-2 lg:mt-0 text-[1.95rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
            {LIA.titulo} <span className="text-brand">{LIA.tituloDestaque}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[1.05rem] leading-relaxed text-pretty text-white/75 sm:text-lg lg:mx-0">
            {LIA.texto}
          </p>

          <ListaDeCheck itens={LIA.pontos} className="mx-auto mt-7 w-fit text-left font-bold lg:mx-0" />

          <p className="mt-7 text-sm font-bold text-white/70">
            {LIA.nota}{" "}
            <a
              href={`#${SECOES.planos}`}
              className="text-brand underline underline-offset-4 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
            >
              Ver os planos
            </a>
          </p>
        </div>

        <div className="surge mx-auto w-full max-w-[15.5rem] sm:max-w-[17.5rem] lg:max-w-[15rem]" aria-hidden="true">
          <Celular>
            <ConversaDaLia />
          </Celular>
        </div>
      </div>
    </Secao>
  );
}

// ─── 4. planos ────────────────────────────────────────────────────────

/**
 * O botão de um plano.
 *
 * Vai para o WhatsApp com a mensagem já escrita, dizendo qual plano a
 * pessoa clicou -- sem isso, toda conversa começava com "qual plano você
 * quer?" e metade das pessoas não respondia. Sem WhatsApp configurado, cai
 * no cadastro do fim da página.
 */
function BotaoComercial({
  mensagem,
  children,
  className,
}: {
  mensagem: string;
  children: ReactNode;
  className?: string;
}) {
  const whatsapp = linkWhatsappMenuFacil(mensagem);
  if (!whatsapp) {
    return (
      <BotaoDoForm className={className}>
        {children}
      </BotaoDoForm>
    );
  }
  return (
    <a
      href={whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses("primary", "lg", className)}
    >
      {children}
    </a>
  );
}

/** "R$ 149,90" vira "R$", "149" e ",90", para o preço ler como etiqueta */
function partesDoPreco(preco: string) {
  const m = preco.match(/^(\D*)\s*(\d[\d.]*)(,\d+)?$/);
  if (!m) return { moeda: "", inteiro: preco, centavos: "" };
  return { moeda: m[1].trim(), inteiro: m[2], centavos: m[3] ?? "" };
}

/**
 * Um cartão de plano.
 *
 * Refeito em 17/12/2026, quando ele pediu os cartões mais profissionais:
 * saiu o quadradinho com o ícone, o preço ganhou o desenho de etiqueta
 * (moeda e centavos menores), os itens ganharam o sinal numa bolinha e o
 * plano IA virou o cartão escuro, para os dois se distinguirem de longe.
 * O preço e os itens são os mesmos de conteudo.ts.
 */
function CartaoDoPlano({ plano }: { plano: Plano }) {
  const escuro = !plano.destaque;
  const preco = partesDoPreco(plano.preco);
  return (
    <div
      className={cn(
        "surge relative flex h-full flex-col rounded-[1.25rem] border p-6 sm:p-9",
        escuro
          ? "border-brand bg-ink text-white shadow-[0_40px_80px_-40px_rgb(54_37_32/0.8)] ring-1 ring-brand"
          : "border-line bg-bg shadow-[0_30px_60px_-45px_rgb(54_37_32/0.45)]",
      )}
    >
      {/* o plano IA tem tudo do Delivery e mais a Lia: é o mais completo, e
          a etiqueta só diz isso (22/12/2026, como na referência dele) */}
      {escuro && (
        <span className="absolute -top-3 right-6 rounded-full bg-brand px-3 py-1 text-[0.75rem] font-extrabold text-brand-ink shadow-[0_8px_20px_-8px_rgb(180_62_44/0.8)]">
          Mais completo
        </span>
      )}
      <h3 className="text-[1.25rem] leading-tight font-bold">{plano.nome}</h3>
      <p className={cn("mt-2 text-[0.95rem] leading-snug sm:min-h-[2.6em]", escuro ? "text-white/70" : "text-muted")}>
        {plano.resumo}
      </p>

      <p className="mt-7 flex items-start gap-1">
        <span className={cn("pt-2 text-lg font-bold", escuro ? "text-white/80" : "text-ink/70")}>{preco.moeda}</span>
        <span className="text-[3.4rem] leading-none font-extrabold tracking-tight">{preco.inteiro}</span>
        <span className="flex flex-col pt-1.5 leading-none">
          <span className="text-xl font-extrabold">{preco.centavos}</span>
          <span className={cn("mt-1.5 text-sm font-semibold", escuro ? "text-white/60" : "text-muted")}>{plano.periodo}</span>
        </span>
      </p>

      {/* no celular o nome do plano pode não caber numa linha: o botão cresce em vez de vazar */}
      <BotaoComercial
        mensagem={plano.mensagem}
        className="mt-7 w-full max-sm:h-auto max-sm:min-h-14 max-sm:py-3 max-sm:text-center max-sm:whitespace-normal"
      >
        {plano.botao}
        <ArrowRight className="size-4" aria-hidden="true" />
      </BotaoComercial>

      <div className={cn("mt-8 flex-1 border-t pt-7", escuro ? "border-white/12" : "border-line")}>
        <p className={cn("text-[0.78rem] font-bold tracking-[0.08em] uppercase", escuro ? "text-white/55" : "text-faint")}>
          {plano.tituloDosItens}
        </p>
        <ul className="mt-5 flex flex-col gap-3.5">
          {plano.itens.map((item) => (
            <li key={item} className="flex items-start gap-3 text-[0.96rem] leading-snug">
              <span
                className={cn(
                  "mt-px grid size-5 shrink-0 place-items-center rounded-full",
                  escuro ? "bg-brand text-white" : "bg-brand-soft text-brand",
                )}
              >
                <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
              </span>
              <span className={escuro ? "text-white/90" : undefined}>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Os planos. No celular, o título no alto e os cartões empilhados; no
 * computador (22/12/2026), o título à esquerda e os dois cartões ao lado,
 * como na imagem de referência dele.
 */
export function Planos() {
  return (
    <Secao id={SECOES.planos}>
      <div className="lg:grid lg:grid-cols-[0.75fr_2fr] lg:items-center lg:gap-12">
        <div className="surge mx-auto mb-10 max-w-2xl text-center sm:mb-14 lg:mb-0 lg:text-left">
          <p className="hidden items-center gap-2.5 text-[0.82rem] font-bold text-brand-deep lg:flex">
            <span className="h-[3px] w-6 rounded-full bg-brand" aria-hidden="true" />
            Planos
          </p>
          <h2 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem] lg:mt-3">
            {PLANOS_TEXTO.titulo}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[1.05rem] leading-relaxed text-pretty text-muted sm:text-lg lg:mx-0">
            {PLANOS_TEXTO.texto}
          </p>
          <p className="mt-6 hidden text-sm text-pretty text-muted lg:block">{PLANOS_TEXTO.nota}</p>
        </div>

        <div className="mx-auto grid max-w-4xl items-stretch gap-6 sm:grid-cols-2 lg:max-w-none">
          {PLANOS.map((plano) => (
            <CartaoDoPlano key={plano.nome} plano={plano} />
          ))}
        </div>
      </div>

      <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-pretty text-muted lg:hidden">{PLANOS_TEXTO.nota}</p>
    </Secao>
  );
}

// ─── 5. depoimentos e dúvidas ─────────────────────────────────────────

/** o depoimento só aparece quando existe um de verdade (ver conteudo.ts) */
export function Depoimentos() {
  if (!DEPOIMENTOS.length) return null;
  return (
    <Secao id={SECOES.depoimentos}>
        <Titulo sub="Restaurantes que confiam no Menu Fácil.">
          Quem já usa
        </Titulo>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DEPOIMENTOS.map((d) => (
            <li key={d.restaurante} className="flex flex-col rounded-[1.6rem] border border-line bg-bg p-6">
              <p className="text-[0.95rem] leading-relaxed text-pretty">“{d.texto}”</p>
              <div className="mt-5 flex items-center gap-3 border-t border-line pt-5">
                <LogoIcon className="h-8 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-extrabold">{d.restaurante}</span>
                  <span className="block truncate text-xs text-faint">{d.quem ? `${d.quem} · ${d.praca}` : d.praca}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
    </Secao>
  );
}

export function Duvidas() {
  const perguntas = DUVIDAS.filter((d) => d.a.trim());
  if (!perguntas.length) return null;
  return (
    <Secao id={SECOES.duvidas} tom="creme">
      <Titulo>Perguntas frequentes</Titulo>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        {perguntas.map(({ q, a }) => (
          <details key={q} className="drawer group rounded-[1.25rem] border border-line bg-bg">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 sm:px-6 text-[1.02rem] font-extrabold [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                className="size-5 shrink-0 text-faint transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="px-5 pb-6 text-[0.98rem] leading-relaxed text-muted sm:px-6">{a}</p>
          </details>
        ))}
      </div>
    </Secao>
  );
}

// ─── 6. a chamada final ───────────────────────────────────────────────

/**
 * O fim da página: o convite e o cadastro, lado a lado.
 *
 * Era uma faixa escura só com o botão do WhatsApp, e o cadastro de um campo
 * morava no topo. Com o vídeo no topo, o cadastro ficou aqui -- é
 * o mesmo cartão, com o mesmo envio e a mesma âncora (`#cadastro`), que é
 * para onde apontam os botões "Quero conhecer" da página inteira. Quem
 * prefere conversar agora continua tendo o WhatsApp ao lado.
 */
export function ChamadaFinal() {
  return (
    <section id={SECOES.comece} className="scroll-mt-20 px-3 py-6 sm:px-6 sm:py-10">
      <div className="palco-laranja mx-auto max-w-6xl overflow-hidden rounded-[1.75rem] text-white sm:rounded-[2rem]">
        <div className="grid items-center gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-14">
          <div className="surge min-w-0 text-center lg:text-left">
            <h2 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
              {FINAL.titulo} {FINAL.tituloDestaque}?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.05rem] leading-relaxed text-pretty text-white/90 sm:text-lg lg:mx-0">
              {FINAL.texto}
            </p>
            {/* o que já é verdade em todos os planos (ver FINAL em conteudo.ts) */}
            <ul className="mx-auto mt-7 flex w-fit flex-col gap-3 text-left text-[0.98rem] font-semibold lg:mx-0">
              {FINAL.garantias.map((g) => (
                <li key={g} className="flex items-center gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/20">
                    <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />
                  </span>
                  {g}
                </li>
              ))}
            </ul>
          </div>

          <div className="surge min-w-0">
            <CadastroRapido />
          </div>
        </div>
      </div>
    </section>
  );
}
