import Image from "next/image";

import { cn } from "@/lib/cn";

// As telas do sistema na página de venda.
//
// Antes eram maquetes desenhadas em HTML: um cardápio de mentira, um painel
// de mentira. Funcionavam, mas vendiam uma ilusão do produto em vez do
// produto. Agora são **capturas reais** do MenuFácil rodando, em
// /public/venda/, dentro de molduras de aparelho desenhadas aqui.
//
// A moldura fica em código, e não numa foto de celular comprada, por três
// motivos: pesa alguns bytes em vez de alguns megabytes, acompanha o tema
// claro e escuro, e não envelhece junto com o modelo de aparelho da moda.
//
// As capturas são do restaurante de demonstração, não de cliente real --
// nenhum dado de quem paga aparece aqui. A exceção é `cardapioReal`, o
// cardápio público do Papaléguas: ele já está na vitrine da página, e é a
// mesma tela que o botão "Ver um cardápio funcionando" abre.
//
// Refeitas em 22/12/2026, em alta resolução (o dobro dos pixels da tela),
// com o sistema de verdade rodando e pedidos, mesas e caixa de exemplo na
// Pizzaria Forno de Pedra: o painel no celular e no computador, o cardápio
// do cliente, o salão e a comanda da mesa.

// ─── as capturas ──────────────────────────────────────────────────────

type Captura = { src: string; w: number; h: number; alt: string };

export const TELAS = {
  cardapio: {
    src: "/venda/cardapio-cliente.webp",
    w: 780,
    h: 1688,
    alt: "Cardápio do restaurante aberto no celular do cliente, com fotos e preços dos pratos",
  },
  cardapioReal: {
    src: "/venda/cardapio-papaleguas.webp",
    w: 780,
    h: 1602,
    alt: "Cardápio do Papaléguas aberto no celular, com a capa, os destaques e as fotos dos pratos",
  },
  painel: {
    src: "/venda/painel-celular.webp",
    w: 780,
    h: 1688,
    alt: "Painel do restaurante no celular, mostrando as vendas do dia e os pedidos em andamento",
  },
  salao: {
    src: "/venda/salao-mesas.webp",
    w: 780,
    h: 1688,
    alt: "Mapa do salão no celular do garçom, com as mesas livres e uma mesa aberta",
  },
  comanda: {
    src: "/venda/comanda-mesa.webp",
    w: 780,
    h: 1688,
    alt: "Comanda da mesa com os itens lançados e o total da conta",
  },
  computador: {
    src: "/venda/painel-computador.webp",
    w: 1600,
    h: 1120,
    alt: "Painel do Menu Fácil no computador, com o gráfico de vendas e os pedidos do dia",
  },
} satisfies Record<string, Captura>;

// ─── as molduras ──────────────────────────────────────────────────────

/**
 * Celular, no desenho de um iPhone.
 *
 * Borda de titânio, a moldura preta fina, a tela com os cantos do aparelho,
 * a Dynamic Island, a barra de status e os botões laterais. Tudo em
 * porcentagem da largura (e o texto da barra em cqw), então o desenho é o
 * mesmo com 8rem ou com 14rem -- a moldura anterior tinha medidas fixas e,
 * pequena, ficava com borda grossa e cantos errados.
 *
 * Leva uma captura (`tela`) ou um conteúdo desenhado (`children`), como a
 * conversa da Lia. O conteúdo desenhado mede em cqw, para encolher junto
 * com o aparelho.
 */
export function Celular({
  tela,
  children,
  className,
  priority,
  sizes = "(min-width: 1024px) 20vw, 45vw",
}: {
  tela?: Captura;
  children?: React.ReactNode;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  // Refeito a pedido dele ("deixa o celular mais bonito"): o aro era
  // escuro e a moldura preta grossa, e pequeno o aparelho virava um bloco
  // preto. Agora o aro é titânio claro, com um filete de luz por dentro, a
  // moldura preta é fina e o vidro tem um reflexo leve na diagonal.
  const botao = "absolute w-[1.5%] min-w-[2px] bg-gradient-to-b from-[#d4d5da] via-[#9b9da5] to-[#c4c5cb]";
  return (
    <div
      className={cn(
        "relative drop-shadow-[0_3px_5px_rgb(54_37_32/0.22)] [filter:drop-shadow(0_3px_5px_rgb(54_37_32/0.2))_drop-shadow(0_26px_34px_rgb(54_37_32/0.28))]",
        className,
      )}
    >
      {/* os botões: ação e volume à esquerda, o de ligar à direita */}
      <span aria-hidden="true" className={cn(botao, "top-[16%] -left-[1%] h-[4%] rounded-l-full")} />
      <span aria-hidden="true" className={cn(botao, "top-[23%] -left-[1%] h-[7.5%] rounded-l-full")} />
      <span aria-hidden="true" className={cn(botao, "top-[32%] -left-[1%] h-[7.5%] rounded-l-full")} />
      <span aria-hidden="true" className={cn(botao, "top-[26%] -right-[1%] h-[11%] rounded-r-full")} />

      {/* o aro de titânio claro */}
      <div className="relative rounded-[17%/7.9%] bg-gradient-to-br from-[#f1f1f4] via-[#a3a5ad] to-[#dcdde2] p-[1.5%] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.55)]">
        {/* a moldura preta, fina */}
        <div className="rounded-[15.8%/7.3%] bg-[#0b0c0f] p-[2.3%]">
          {/* a tela */}
          <div className="@container relative overflow-hidden rounded-[13.6%/6.3%] bg-bg">
            {/* barra de status: a hora, o sinal e a bateria */}
            <div
              aria-hidden="true"
              className="flex h-[13cqw] items-center justify-between px-[8cqw] pt-[1.5cqw] text-[3.9cqw] font-extrabold text-ink"
            >
              <span>9:41</span>
              <span className="flex items-center gap-[1.4cqw]">
                <span className="flex items-end gap-[0.6cqw]">
                  {[35, 55, 75, 100].map((h) => (
                    <span key={h} className="w-[0.9cqw] rounded-[0.3cqw] bg-ink" style={{ height: `${h * 0.028}cqw` }} />
                  ))}
                </span>
                <span className="relative h-[3cqw] w-[6cqw] rounded-[0.9cqw] border-[0.35cqw] border-ink/50 p-[0.35cqw]">
                  <span className="block h-full w-[78%] rounded-[0.4cqw] bg-ink" />
                </span>
              </span>
            </div>
            {/* a Dynamic Island, por cima de tudo */}
            <span
              aria-hidden="true"
              className="absolute top-[2.6cqw] left-1/2 h-[8.4cqw] w-[30cqw] -translate-x-1/2 rounded-full bg-black"
            />
            {tela ? (
              <Image
                src={tela.src}
                alt={tela.alt}
                width={tela.w}
                height={tela.h}
                sizes={sizes}
                priority={priority}
                className="block h-auto w-full"
              />
            ) : (
              children
            )}
            {/* o reflexo do vidro */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.16)_0%,rgb(255_255_255/0.04)_22%,transparent_38%)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Notebook.
 *
 * Tela com moldura escura, dobradiça e base. A base é mais larga que a
 * tela de propósito: é o que faz o desenho ler como um notebook de lado,
 * e não como um monitor flutuando.
 */
export function Notebook({
  tela,
  className,
  priority,
  sizes = "(min-width: 1024px) 45vw, 90vw",
}: {
  tela: Captura;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <div className="rounded-t-[0.9rem] bg-[#15171c] px-[0.4rem] pt-[0.7rem] pb-[0.4rem] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.45)]">
        {/* a câmera */}
        <span
          aria-hidden="true"
          className="mx-auto mb-[0.4rem] block size-[3px] rounded-full bg-[#3a3e46]"
        />
        <div className="overflow-hidden rounded-[0.35rem] bg-bg">
          <Image
            src={tela.src}
            alt={tela.alt}
            width={tela.w}
            height={tela.h}
            sizes={sizes}
            priority={priority}
            className="block h-auto w-full"
          />
        </div>
      </div>
      {/* a base, com o entalhe de abrir */}
      <div className="relative mx-auto h-[0.6rem] w-[106%] rounded-b-[0.5rem] bg-[#1f2228]">
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 h-[0.18rem] w-[14%] -translate-x-1/2 rounded-b-full bg-[#2f333b]"
        />
      </div>
    </div>
  );
}

/**
 * Tablet deitado, com o painel do salão aberto.
 *
 * Pedido dele em 17/12/2026: a Lia em pé de novo, agora com um tablet ao
 * lado mostrando o salão com várias mesas abertas. A tela é desenhada aqui
 * no mesmo jeito do mapa do salão de verdade (src/components/panel/
 * mesa-card.tsx): a faixa grossa à esquerda diz o estado, a etiqueta
 * confirma. Mesas, valores e tempos são de enfeite, do restaurante de
 * demonstração. Tudo mede em cqw, para encolher junto com o aparelho.
 */
type MesaDeEnfeite = { n: number; estado: "livre" | "aberta" | "atendimento" | "paga"; valor?: string; tempo?: string };

const MESAS_DE_ENFEITE: MesaDeEnfeite[] = [
  { n: 1, estado: "aberta", valor: "R$ 86,50", tempo: "40 min" },
  { n: 2, estado: "atendimento", valor: "R$ 132,00", tempo: "1 h" },
  { n: 3, estado: "livre" },
  { n: 4, estado: "aberta", valor: "R$ 54,90", tempo: "25 min" },
  { n: 5, estado: "paga", valor: "R$ 210,40", tempo: "1 h" },
  { n: 6, estado: "aberta", valor: "R$ 97,00", tempo: "35 min" },
  { n: 7, estado: "livre" },
  { n: 8, estado: "aberta", valor: "R$ 48,00", tempo: "15 min" },
  { n: 9, estado: "atendimento", valor: "R$ 76,80", tempo: "20 min" },
  { n: 10, estado: "aberta", valor: "R$ 163,20", tempo: "50 min" },
  { n: 11, estado: "livre" },
  { n: 12, estado: "aberta", valor: "R$ 39,90", tempo: "10 min" },
];

const ESTILO_DA_MESA: Record<MesaDeEnfeite["estado"], { cartao: string; etiqueta: string; palavra: string }> = {
  livre: { cartao: "border-line-strong border-l-faint bg-surface-2", etiqueta: "border-line-strong text-muted", palavra: "Livre" },
  aberta: { cartao: "border-success-line border-l-success bg-success-soft", etiqueta: "border-success-line text-success-ink", palavra: "Aberta" },
  atendimento: { cartao: "border-brand-line border-l-brand bg-brand-tint", etiqueta: "border-brand-line text-brand-deep", palavra: "Garçom" },
  paga: { cartao: "border-info-line border-l-info bg-info-soft", etiqueta: "border-info-line text-info-ink", palavra: "Paga" },
};

function TelaDoSalao() {
  return (
    <div className="flex h-full flex-col bg-white p-[3cqw] text-ink">
      <div className="flex items-center justify-between">
        <p className="text-[3.6cqw] font-extrabold">Salão</p>
        <div className="flex items-center gap-[1cqw] text-[1.7cqw] font-bold text-ink/70">
          <span className="rounded-[0.8cqw] bg-surface-2 px-[1.6cqw] py-[0.7cqw]">Caixa aberto</span>
          <span className="rounded-[0.8cqw] bg-brand px-[1.6cqw] py-[0.7cqw] text-white">9 mesas abertas</span>
        </div>
      </div>
      <div className="mt-[2cqw] flex gap-[1cqw] text-[1.7cqw] font-bold">
        <span className="border-b-[0.4cqw] border-brand pb-[0.6cqw] text-brand">Mesas</span>
        <span className="pb-[0.6cqw] text-muted">Balcão</span>
        <span className="pb-[0.6cqw] text-muted">Caixa</span>
      </div>
      <div className="mt-[2cqw] grid flex-1 grid-cols-4 gap-[1.4cqw]">
        {MESAS_DE_ENFEITE.map((m) => {
          const e = ESTILO_DA_MESA[m.estado];
          return (
            <div
              key={m.n}
              className={cn("flex flex-col rounded-[1cqw] border-[0.25cqw] border-l-[0.9cqw] p-[1.2cqw]", e.cartao)}
            >
              <span className={cn("w-fit rounded-full border-[0.2cqw] bg-white px-[1cqw] py-[0.2cqw] text-[1.35cqw] font-bold", e.etiqueta)}>
                {e.palavra}
              </span>
              <span className="mt-[0.8cqw] text-[2.1cqw] leading-none font-extrabold">Mesa {m.n}</span>
              {m.valor && (
                <span className="mt-auto flex items-center justify-between pt-[0.6cqw] text-[1.45cqw] tabular-nums">
                  <span className="font-bold">{m.valor}</span>
                  <span className="text-ink/60">{m.tempo}</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TabletDoSalao({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-[4.2%/5.6%] bg-gradient-to-br from-[#2a2d34] via-[#121418] to-[#2a2d34] p-[2.4%] shadow-[0_34px_60px_-28px_rgb(54_37_32/0.55)] ring-1 ring-black/40",
        className,
      )}
    >
      {/* a câmera, na moldura de cima */}
      <span aria-hidden="true" className="absolute top-[1.1%] left-1/2 size-[0.9%] -translate-x-1/2 rounded-full bg-[#3a3e46]" />
      <div className="@container relative aspect-[4/3] overflow-hidden rounded-[2%/2.7%]">
        <TelaDoSalao />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgb(255_255_255/0.14)_0%,rgb(255_255_255/0.03)_24%,transparent_40%)]"
        />
      </div>
    </div>
  );
}

/**
 * Totem de balcão: a mesma tela do cliente, de pé, num pedestal.
 */
export function TotemAparelho({ className }: { className?: string }) {
  return (
    <div className={cn("w-full", className)}>
      <div className="rounded-[1.2rem] bg-[#15171c] p-[0.45rem] shadow-[0_22px_44px_-20px_rgb(0_0_0/0.45)]">
        <div className="overflow-hidden rounded-[0.85rem] bg-bg">
          <Image
            src={TELAS.cardapio.src}
            alt="Totem de autoatendimento com o cardápio do restaurante na tela"
            width={TELAS.cardapio.w}
            height={TELAS.cardapio.h}
            sizes="140px"
            className="block h-auto w-full"
          />
        </div>
      </div>
      {/* o pé */}
      <div aria-hidden="true" className="mx-auto h-5 w-[14%] bg-[#1f2228]" />
      <div aria-hidden="true" className="mx-auto h-[0.4rem] w-[62%] rounded-full bg-[#1f2228]" />
    </div>
  );
}

// ─── a via de papel ───────────────────────────────────────────────────

const LINHAS = [
  ["2x X-Burger", "44,00"],
  ["1x Batata frita", "18,00"],
];

/** a via que sai na impressora do balcão: papel, não aparelho */
export function ViaImpressa() {
  return (
    <div className="mx-auto w-full max-w-[12.5rem] drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]">
      <div className="rounded-t-sm bg-[#f7f5ef] px-3 pt-3 pb-2 font-mono text-[0.55rem] leading-[1.5] text-[#15181d]">
        <p className="text-center text-[0.72rem] font-bold tracking-wide">BURGER DO ZE</p>
        <p className="text-center">Rua Principal, 45</p>
        <p className="my-1 overflow-hidden text-[#9aa0a6]">------------------------------</p>
        <div className="flex justify-between font-bold">
          <span>PEDIDO #42</span>
          <span>19:24</span>
        </div>
        <p>ENTREGA</p>
        <p>Maria - (92) 99999-0000</p>
        <p className="my-1 overflow-hidden text-[#9aa0a6]">------------------------------</p>
        {LINHAS.map(([item, valor]) => (
          <div key={item} className="flex justify-between gap-2">
            <span className="truncate">{item}</span>
            <span>{valor}</span>
          </div>
        ))}
        <p className="pl-3 text-[0.5rem]">* sem cebola</p>
        <p className="my-1 overflow-hidden text-[#9aa0a6]">------------------------------</p>
        <div className="flex justify-between font-bold">
          <span>TOTAL</span>
          <span>62,00</span>
        </div>
        <p>Dinheiro - troco p/ 100,00</p>
        <p className="font-bold">TROCO: 38,00</p>
        <p className="my-1 overflow-hidden text-[#9aa0a6]">------------------------------</p>
        <p>Rua das Flores, 120</p>
        <p>Centro - ponto: perto da praca</p>
      </div>
      {/* borda serrilhada: o papel destacado da bobina */}
      <svg viewBox="0 0 120 6" preserveAspectRatio="none" className="block h-2 w-full" aria-hidden="true">
        <path
          d="M0 0h120v1L114 6 108 1 102 6 96 1 90 6 84 1 78 6 72 1 66 6 60 1 54 6 48 1 42 6 36 1 30 6 24 1 18 6 12 1 6 6 0 1Z"
          fill="#f7f5ef"
        />
      </svg>
    </div>
  );
}
