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
  DEMO_URL,
  DEPOIMENTOS,
  DUVIDAS,
  FINAL,
  LIA,
  PLANOS,
  PLANOS_TEXTO,
  SECOES,
  SOLUCOES_TEXTO,
  TOPO,
  type Plano,
} from "./conteudo";
import { Celular } from "./mockups";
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
    <section id={id} className={cn("scroll-mt-20 py-20 sm:py-28", tom === "creme" && "bg-surface/60")}>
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
    <div className="surge mx-auto mb-12 max-w-2xl text-center sm:mb-14">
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

// ─── 1. topo, com o vídeo ─────────────────────────────────────────────

/**
 * O topo: título, uma frase, um botão -- e o vídeo, grande, logo embaixo.
 *
 * O vídeo não começa sozinho: ele tem narração, e vídeo que fala sem
 * ninguém pedir faz a pessoa fechar a aba. Fica parado na capa, com o
 * controle do navegador. `preload="none"` para não baixar 8,4 MB de quem
 * nunca vai apertar o play; a capa é a abertura do próprio vídeo.
 *
 * O cardápio de demonstração virou um link discreto ao lado do botão: é
 * um caminho a mais, e dois botões do mesmo tamanho dividiam a atenção.
 */
export function Topo() {
  return (
    <section id={SECOES.topo} className="palco-claro scroll-mt-20">
      <Miolo className="pt-12 pb-16 sm:pt-16 sm:pb-24">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-[0.82rem] font-bold tracking-wide text-muted">{TOPO.etiqueta}</p>

          <h1 className="mt-5 text-[2.5rem] leading-[1.04] font-extrabold tracking-tight text-balance sm:text-[3.4rem] lg:text-[4rem]">
            {TOPO.titulo} <span className="block text-brand">{TOPO.tituloDestaque}</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-[1.05rem] leading-relaxed text-pretty text-muted sm:text-lg">
            {TOPO.texto}
          </p>

          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-6">
            <BotaoDoForm className="w-full sm:w-auto">
              {TOPO.botao}
              <ArrowRight className="size-5" aria-hidden="true" />
            </BotaoDoForm>
            <Link
              href={DEMO_URL}
              target="_blank"
              rel="noopener"
              className="text-[0.95rem] font-bold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-brand"
            >
              {TOPO.secundario}
            </Link>
          </div>
        </div>

        <figure id={SECOES.filme} className="surge mx-auto mt-14 max-w-5xl scroll-mt-24 sm:mt-16">
          <div className="overflow-hidden rounded-[1.5rem] border border-line bg-[#0a0706] shadow-[0_50px_100px_-50px_rgb(29_32_38/0.7)] ring-4 ring-brand/8 sm:ring-8">
            <video className="block aspect-video w-full" controls playsInline preload="none" poster="/venda/demo-balcao-poster.jpg">
              <source src="/venda/demo-balcao.mp4" type="video/mp4" />
              O seu navegador não abre vídeo. Fale com a gente no WhatsApp que mostramos o sistema por chamada.
            </video>
          </div>
          <figcaption className="mt-4 flex items-center justify-center gap-2 text-sm font-bold text-muted">
            <CirclePlay className="size-4 text-brand" aria-hidden="true" />
            Aperte o play: o sistema funcionando em 54 segundos.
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
        <p className="text-[0.72rem] font-extrabold tracking-[0.14em] text-muted uppercase">Já usam o MenuFácil</p>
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
        <Image
          src={LIA.foto}
          alt=""
          width={96}
          height={96}
          className="size-[11.5cqw] rounded-full border border-brand/50 object-cover"
        />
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
 * A Lia, numa seção só dela: o que ela faz em quatro linhas, e a conversa
 * acontecendo dentro do celular -- quem vende pelo WhatsApp reconhece a
 * cena. A arte dela de corpo inteiro e o balão de fala saíram em
 * 17/12/2026: com o celular ao lado, eram três figuras disputando o olho.
 */
export function Lia() {
  return (
    <Secao id={SECOES.lia} tom="creme">
      <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div className="surge min-w-0 text-center lg:text-left">
          <p className="flex items-center justify-center gap-3 lg:justify-start">
            <Image
              src={LIA.foto}
              alt=""
              width={96}
              height={96}
              className="size-12 rounded-full border-2 border-brand object-cover"
            />
            <span className="text-left leading-tight">
              <span className="block text-lg font-extrabold">{LIA.nome}</span>
              <span className="block text-sm font-bold text-muted">{LIA.papel}</span>
            </span>
          </p>

          <h2 className="mt-6 text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
            {LIA.titulo} <span className="text-brand">{LIA.tituloDestaque}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-[1.05rem] leading-relaxed text-pretty text-muted sm:text-lg lg:mx-0">
            {LIA.texto}
          </p>

          <ListaDeCheck itens={LIA.pontos} className="mx-auto mt-7 w-fit text-left font-bold lg:mx-0" />

          <p className="mt-7 text-sm font-bold text-muted">
            {LIA.nota}{" "}
            <a href={`#${SECOES.planos}`} className="text-brand underline underline-offset-4">
              Ver os planos
            </a>
          </p>
        </div>

        <div className="surge mx-auto w-full max-w-[17.5rem]" aria-hidden="true">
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

/**
 * Um cartão de plano. Os dois têm o mesmo desenho, o mesmo tamanho e o
 * mesmo botão: ícone, nome, uma linha, preço, a lista inteira à vista e o
 * botão no pé. A foto da Lia saiu do cartão do plano IA em 17/12/2026, a
 * pedido dele -- ela já tem a seção dela logo acima.
 *
 * O cartão do Delivery ganha a borda laranja: é a porta de entrada, e o
 * olho precisa de um ponto de partida entre dois cartões iguais.
 */
function CartaoDoPlano({ plano }: { plano: Plano }) {
  const Icone = plano.icone;
  return (
    <div
      className={cn(
        "surge flex h-full flex-col rounded-[1.5rem] border bg-bg p-7 shadow-[0_24px_50px_-40px_rgb(29_32_38/0.5)] sm:p-8",
        plano.destaque ? "border-brand/60 ring-4 ring-brand/8" : "border-line",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[0.85rem] bg-brand-soft text-brand">
          <Icone className="size-5" aria-hidden="true" />
        </span>
        <h3 className="text-lg leading-tight font-extrabold">{plano.nome}</h3>
      </div>
      <p className="mt-3 text-[0.95rem] leading-snug text-muted sm:min-h-[2.6em]">{plano.resumo}</p>

      <p className="mt-6 flex items-end gap-1.5">
        <span className="text-[2.6rem] leading-none font-extrabold tracking-tight">{plano.preco}</span>
        <span className="pb-1.5 text-sm font-bold text-muted">{plano.periodo}</span>
      </p>

      <div className="mt-6 flex-1 border-t border-line pt-6">
        <p className="text-sm font-extrabold text-muted">{plano.tituloDosItens}</p>
        <ListaDeCheck itens={plano.itens} className="mt-4" />
      </div>

      {/* o botão desce para o pé do cartão: com listas de tamanhos
          diferentes, os dois terminam na mesma linha */}
      <BotaoComercial mensagem={plano.mensagem} className="mt-8 w-full">
        {plano.botao}
        <ArrowRight className="size-4" aria-hidden="true" />
      </BotaoComercial>
    </div>
  );
}

export function Planos() {
  return (
    <Secao id={SECOES.planos}>
      <Titulo sub={PLANOS_TEXTO.texto}>{PLANOS_TEXTO.titulo}</Titulo>

      <div className="mx-auto grid max-w-4xl items-stretch gap-6 sm:grid-cols-2">
        {PLANOS.map((plano) => (
          <CartaoDoPlano key={plano.nome} plano={plano} />
        ))}
      </div>

      <p className="mx-auto mt-8 max-w-2xl text-center text-sm text-pretty text-muted">{PLANOS_TEXTO.nota}</p>
    </Secao>
  );
}

// ─── 5. depoimentos e dúvidas ─────────────────────────────────────────

/** o depoimento só aparece quando existe um de verdade (ver conteudo.ts) */
export function Depoimentos() {
  if (!DEPOIMENTOS.length) return null;
  return (
    <Secao id={SECOES.depoimentos}>
        <Titulo sub="Restaurantes que confiam no MenuFácil.">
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
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 text-[1.02rem] font-extrabold [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                className="size-5 shrink-0 text-faint transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="px-6 pb-6 text-[0.98rem] leading-relaxed text-muted">{a}</p>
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
      <div className="palco-laranja mx-auto max-w-6xl overflow-hidden rounded-[2rem] text-white sm:rounded-[2.4rem]">
        <div className="grid items-center gap-10 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-14">
          <div className="surge min-w-0 text-center lg:text-left">
            <LogoIcon className="mx-auto h-12 brightness-0 invert lg:mx-0" />
            <h2 className="mt-6 text-[2rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.6rem]">
              {FINAL.titulo} <span className="text-brand-ink">{FINAL.tituloDestaque}</span>?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.05rem] leading-relaxed text-pretty text-white/90 sm:text-lg lg:mx-0">
              {FINAL.texto}
            </p>
          </div>

          <div className="surge min-w-0">
            <CadastroRapido />
          </div>
        </div>
      </div>
    </section>
  );
}
