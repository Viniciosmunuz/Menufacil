"use client";

import { ChevronLeft, ChevronRight, MessagesSquare, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { marcarAtendida } from "@/app/painel/[restaurantId]/ia/actions";
import { FALA_NOVA_DA_LIA } from "@/components/panel/orders-live";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";

import type { ConversaAtiva } from "@/server/ia/conversas";

// A faixa das conversas da Lia, presa no fim da tela de Pedidos.
//
// Por que ela existe: eles deixam o painel aberto e não ficam de olho no
// WhatsApp. Até aqui, para saber que um cliente ficou sem resposta no meio
// de um pedido, alguém tinha de abrir conversa por conversa -- e em
// 24/11/2026 foi assim que ele descobriu, de print em print, que um cliente
// passou quarenta minutos mandando "cadê a salada".
//
// **Presa, e não rolando com a lista.** A primeira versão ficava embaixo
// dos pedidos, no fluxo: com três pedidos aparecia, com doze sumia da tela
// -- a mesma gaveta escondida, com outra roupa. Ele pediu "nada escondido",
// e nada escondido quer dizer visível também num sábado cheio.
//
// É fila de trabalho, não histórico: quem só mandou "oi" nunca entra, e
// quem virou pedido sai (o assunto passa a ser o pedido, que está na mesma
// tela). Quem decide isso é `conversasAtivas`, no servidor.
//
// Não tem caixa de digitação, de propósito: com ela, alguém escreveria aqui
// achando que mandou, e a mensagem não sairia. Um botão só, que abre a
// conversa certa no WhatsApp.

// Os cinco estados, ditos por um ponto de cor e uma palavra miúda.
//
// A primeira versão usava cinco etiquetas de fundo colorido e caixa alta,
// lado a lado. Cada uma sozinha ficava boa; as cinco em fila viravam
// confete, e a faixa gritava mais alto que o pedido, que é o que a tela
// serve para mostrar. Um ponto diz a mesma coisa e cala a boca.
//
// Só os dois estados vivos têm cor no texto: vermelho quando o cliente
// está esperando alguém (aí a pílula inteira fica rosada), verde enquanto
// a Lia está no meio do atendimento. O resto é cinza, porque não pede nada de ninguém.
// O sexto estado, "atendida", é o único que uma pessoa liga: alguém do
// restaurante abriu aquela conversa e foi cuidar dela. Verde, porque é o
// contrário do vermelho que estava ali, e diz de relance que aquele
// número já tem dono.
/** o estado como o cartão o mostra; hoje é o mesmo que o servidor manda */
type EstadoNaTela = ConversaAtiva["estado"];

const ESTADO: Record<
  EstadoNaTela,
  { texto: string; ponto: string; letra: string }
> = {
  "sem-resposta": { texto: "sem resposta", ponto: "bg-danger", letra: "text-danger" },
  atendida: { texto: "alguém assumiu", ponto: "bg-zap", letra: "text-zap-escuro" },
  atendente: { texto: "atendente assumiu", ponto: "bg-warning", letra: "text-muted" },
  atendendo: { texto: "em atendimento", ponto: "bg-zap", letra: "text-zap-escuro" },
  pedido: { texto: "virou pedido", ponto: "bg-success", letra: "text-faint" },
  encerrada: { texto: "encerrada", ponto: "bg-line-strong", letra: "text-faint" },
};

/**
 * Já resolvida: fica na faixa, mas apagada.
 *
 * "Assumida" entrou aqui em 27/11/2026. Ela é verde e continua na fila
 * -- mas, assim que alguém assume, ela deixa de pedir qualquer coisa de
 * quem olha a tela, e acesa disputava o olho com quem ainda espera.
 * Quem assumiu ainda vê o verde aceso por cinco segundos, que é o
 * recibo do toque; depois ela apaga como as outras.
 */
const resolvida = (estado: EstadoNaTela) =>
  estado === "pedido" || estado === "encerrada" || estado === "atendida";

/** quanto tempo a conversa recém-assumida fica acesa antes de apagar */
const RECIBO_MS = 5000;

/** "agora", "há 3 min", "há 1 h" -- o tempo que decide se alguém larga o que está fazendo */
function desde(quando: Date) {
  const min = Math.floor((Date.now() - new Date(quando).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  return `há ${Math.floor(min / 60)} h`;
}

/**
 * De quanto em quanto tempo a faixa confere a lista mesmo sem fala nova.
 *
 * O "sem resposta" nasce do relógio (o cliente escreveu e ninguém
 * respondeu), não de uma mensagem nova, então só ouvir o aviso de fala nova
 * não bastaria para ele aparecer. Dois minutos é o atraso máximo disso.
 */
const CONFERE_MS = 120_000;

export function FaixaDeConversas({
  restaurantId,
  conversas: doServidor,
  vigiar = true,
}: {
  restaurantId: string;
  conversas: ConversaAtiva[];
  /**
   * Fechado, ou sem a faixa para esta pessoa (equipe, IA desligada), não há
   * o que conferir: a faixa não pergunta nada ao servidor.
   */
  vigiar?: boolean;
}) {
  // A lista vem montada com a tela e, depois, a faixa se atualiza sozinha.
  //
  // Até 19/12/2026 quem atualizava a faixa era a tela de Pedidos inteira,
  // recarregada no servidor a cada mensagem da Lia -- a recarga mais cara
  // do painel. Agora a faixa busca só a lista dela (`/faixa`) quando o
  // retrato avisa que chegou fala nova, e de dois em dois minutos para o
  // "sem resposta" que vem com o relógio. Quando a tela recarrega por
  // outro motivo (pedido novo), a lista que vem com ela vale de novo.
  const [conversas, setConversas] = useState(doServidor);
  const [daTela, setDaTela] = useState(doServidor);
  if (doServidor !== daTela) {
    setDaTela(doServidor);
    setConversas(doServidor);
  }

  useEffect(() => {
    if (!vigiar) return;
    let vivo = true;
    let buscando = false;
    const buscar = async () => {
      if (buscando || document.visibilityState !== "visible") return;
      buscando = true;
      try {
        const r = await fetch(`/api/painel/${restaurantId}/faixa`, { cache: "no-store" });
        if (!r.ok) return;
        const { conversas: novas } = (await r.json()) as { conversas: ConversaAtiva[] };
        if (vivo) setConversas(novas.map((c) => ({ ...c, quando: new Date(c.quando) })));
      } catch {
        // sem internet agora: o próximo aviso ou a próxima conferida tenta de novo
      } finally {
        buscando = false;
      }
    };
    const aoAvisar = () => void buscar();
    window.addEventListener(FALA_NOVA_DA_LIA, aoAvisar);
    const relogio = setInterval(aoAvisar, CONFERE_MS);
    return () => {
      vivo = false;
      window.removeEventListener(FALA_NOVA_DA_LIA, aoAvisar);
      clearInterval(relogio);
    };
  }, [restaurantId, vigiar]);

  const [aberta, setAberta] = useState<ConversaAtiva | null>(null);

  // As que esta tela acabou de marcar.
  //
  // Quem marca é o servidor, e o retrato só volta na próxima rodada --
  // até lá o cartão continuaria vermelho na cara de quem acabou de
  // tocar nele. Esta lista é a ponte: some sozinha quando o servidor
  // responde a mesma coisa.
  const [recemMarcadas, setRecemMarcadas] = useState<Set<string>>(new Set());

  // As que acabaram de ser assumidas aqui, e ainda estão acesas.
  //
  // Duas listas e não uma: a de cima faz o cartão ficar verde na hora e
  // vale até o servidor concordar; esta só manda no brilho e vence em
  // cinco segundos. Juntas numa só, o cartão voltaria ao vermelho no
  // segundo seis, antes de o retrato seguinte chegar.
  const [acesas, setAcesas] = useState<Set<string>>(new Set());

  const naTela = (c: ConversaAtiva): EstadoNaTela =>
    c.estado === "sem-resposta" && recemMarcadas.has(c.contato) ? "atendida" : c.estado;

  // As resolvidas ficam guardadas atrás do "+4 resolvidas" até alguém
  // pedir para ver. Nasce fechado toda vez que o painel abre.
  const [verResolvidas, setVerResolvidas] = useState(false);

  /**
   * As setas de passar para o lado.
   *
   * Num sábado cheio a fila passa do que cabe na linha. No celular o dedo
   * arrasta e isso basta; no computador do balcão, não -- a barra de
   * rolagem está escondida e com o mouse não há o que arrastar. Sem seta, o
   * que não coube simplesmente não existe.
   *
   * Cada seta só aparece quando há o que ver daquele lado: seta que não
   * leva a lugar nenhum ensina a não clicar nelas.
   */
  const trilho = useRef<HTMLUListElement | null>(null);
  const [sobra, setSobra] = useState({ esquerda: false, direita: false });

  const medir = useCallback(() => {
    const el = trilho.current;
    if (!el) return setSobra({ esquerda: false, direita: false });
    // a folga de 4 px é contra o arredondamento do navegador: no fim do
    // trilho a conta dá 0,6 px de sobra e a seta ficava acesa à toa
    setSobra({
      esquerda: el.scrollLeft > 4,
      direita: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [medir, conversas, verResolvidas]);

  /** anda quase uma tela, deixando uma pílula à vista para não perder o fio */
  const andar = (lado: 1 | -1) => {
    const el = trilho.current;
    if (el) el.scrollBy({ left: lado * el.clientWidth * 0.8, behavior: "smooth" });
  };

  /**
   * Abrir para ler é assumir: quem toca na pílula vermelha está indo cuidar
   * daquele cliente. Sai da fila sem pedir mais um clique de confirmação --
   * clique a mais no balcão é clique que ninguém dá.
   *
   * Verde na hora aqui, e pelo servidor nos outros aparelhos: falhou a
   * gravação, a pílula volta ao vermelho na próxima rodada, que é o certo --
   * ninguém pode achar que está atendido se não ficou registrado.
   */
  function abrir(c: ConversaAtiva) {
    if (naTela(c) === "sem-resposta") {
      setRecemMarcadas((m) => new Set(m).add(c.contato));
      setAcesas((m) => new Set(m).add(c.contato));
      setTimeout(
        () =>
          setAcesas((m) => {
            const sem = new Set(m);
            sem.delete(c.contato);
            return sem;
          }),
        RECIBO_MS,
      );
      void marcarAtendida(restaurantId, c.contato).catch(() => {
        setRecemMarcadas((m) => {
          const sem = new Set(m);
          sem.delete(c.contato);
          return sem;
        });
      });
    }
    setAberta(c);
  }

  // vazia na maior parte do tempo, e aí não ocupa nada: faixa sem pílula
  // seria uma tarja cinza tomando espaço para dizer "nada aqui"
  if (conversas.length === 0) return null;

  // Quem espera vem primeiro, sempre: é o que a faixa existe para mostrar.
  // A recém-assumida continua na fila enquanto brilha, que é o recibo do
  // toque; depois vai para as resolvidas.
  const vivas = conversas
    .filter((c) => !resolvida(naTela(c)) || acesas.has(c.contato))
    .sort((a, b) => Number(naTela(b) === "sem-resposta") - Number(naTela(a) === "sem-resposta"));
  const guardadas = conversas.filter((c) => resolvida(naTela(c)) && !acesas.has(c.contato));

  return (
    <>
      {/* O espaço que a barra presa ocupa, devolvido ao conteúdo: sem ele a
          faixa cobre o último pedido da lista, que é sempre o mais novo. */}
      <div aria-hidden="true" className="h-14" />

      {/* Uma linha só, presa no fim da coluna do conteúdo.

          Pedido dele em 20/12/2026: a faixa de cartões de três linhas
          ocupava 120 px e ele não estava gostando. Agora são pílulas: só o
          nome e o estado, vermelho para quem espera. A última fala do
          cliente sai daqui e fica na conversa, que abre com um toque.

          No celular vai de ponta a ponta, em cima da barra de menu; na tela
          larga começa onde o menu lateral acaba (`--trilho`, publicada pelo
          PanelShell). Não tem mais a seta de esconder: com uma linha só,
          esconder economizava quase nada, e ele já tinha pedido "nada
          escondido". */}
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface px-3 py-2 shadow-[0_-6px_16px_rgba(0,0,0,0.05)] lg:left-[var(--trilho)] lg:bottom-0 lg:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3">
          <span className="hidden shrink-0 items-center gap-2 border-r border-line pr-3 text-sm font-bold text-muted sm:flex">
            <MessagesSquare className="size-4" aria-hidden="true" />
            Conversas da Lia
          </span>

          <div className="relative min-w-0 flex-1">
            <Seta lado="esquerda" aceso={sobra.esquerda} andar={() => andar(-1)} />
            <Seta lado="direita" aceso={sobra.direita} andar={() => andar(1)} />

            <ul
              ref={trilho}
              onScroll={medir}
              aria-label="Conversas da Lia"
              className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {vivas.map((c) => (
                <Pilula key={c.contato} c={c} estado={naTela(c)} abrir={() => abrir(c)} />
              ))}
              {verResolvidas &&
                guardadas.map((c) => (
                  <Pilula key={c.contato} c={c} estado={naTela(c)} abrir={() => abrir(c)} apagada />
                ))}
              {guardadas.length > 0 && (
                <li className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setVerResolvidas((v) => !v)}
                    aria-expanded={verResolvidas}
                    className="h-9 rounded-full px-2 text-xs font-bold whitespace-nowrap text-faint hover:text-ink"
                  >
                    {verResolvidas ? "esconder resolvidas" : `+${guardadas.length} ${guardadas.length === 1 ? "resolvida" : "resolvidas"}`}
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {aberta && <Conversa conversa={aberta} restaurantId={restaurantId} fechar={() => setAberta(null)} />}
    </>
  );
}

/**
 * Uma conversa na faixa: o ponto do estado, o nome e o estado em palavras.
 * Tocar abre a conversa inteira por cima, com o botão do WhatsApp embaixo.
 */
function Pilula({
  c,
  estado,
  abrir,
  apagada = false,
}: {
  c: ConversaAtiva;
  estado: EstadoNaTela;
  abrir: () => void;
  apagada?: boolean;
}) {
  const e = ESTADO[estado];
  const esperando = estado === "sem-resposta";
  const texto =
    esperando
      ? `esperando ${desde(c.quando)}`
      : estado === "atendendo"
        ? "Lia atendendo"
        : // o nome de quem assumiu, que é a razão de isto existir: sem ele,
          // os dois aparelhos ficam verdes e ninguém sabe quem foi
          estado === "atendida" && c.quemAtendeu
          ? `${c.quemAtendeu.split(" ")[0]} assumiu`
          : `${e.texto}${c.estado === "pedido" && c.pedido !== null ? ` #${c.pedido}` : ""}`;
  return (
    <li className="shrink-0">
      <button
        type="button"
        onClick={abrir}
        title={c.ultima}
        className={cn(
          "flex h-9 max-w-[19rem] items-center gap-2 rounded-full border px-3 text-left transition-colors",
          esperando
            ? "border-danger/35 bg-danger/10 hover:border-danger/60"
            : "border-line bg-surface hover:border-line-strong",
          apagada && "opacity-55",
        )}
      >
        <span className={cn("size-2 shrink-0 rounded-full", e.ponto)} aria-hidden="true" />
        <span className="min-w-0 truncate text-[0.8rem] font-bold">{c.nome ?? formatPhone(c.telefone)}</span>
        <span className={cn("shrink-0 text-xs font-semibold whitespace-nowrap", esperando ? "text-danger" : e.letra)}>
          {texto}
        </span>
      </button>
    </li>
  );
}

/**
 * Uma seta de passar a fila para o lado.
 *
 * Apagada em vez de some: uma seta que aparece e desaparece empurraria a fila dois
 * pixels para o lado a cada rolagem, e o cartão que a pessoa estava
 * mirando sairia de debaixo do dedo.
 */
function Seta({
  lado,
  aceso,
  andar,
}: {
  lado: "esquerda" | "direita";
  aceso: boolean;
  andar: () => void;
}) {
  const esquerda = lado === "esquerda";
  return (
    <button
      type="button"
      onClick={andar}
      disabled={!aceso}
      aria-label={esquerda ? "Ver as conversas anteriores" : "Ver mais conversas"}
      className={cn(
        "absolute top-1/2 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-muted shadow-md transition-opacity",
        esquerda ? "-left-1" : "-right-1",
        aceso ? "opacity-100 hover:text-ink" : "pointer-events-none opacity-0",
      )}
    >
      {esquerda ? (
        <ChevronLeft className="size-4" aria-hidden="true" />
      ) : (
        <ChevronRight className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

/**
 * A conversa aberta por cima, só para ler.
 *
 * Busca as falas na hora do toque, e não junto com a faixa: carregar o
 * texto de todas as conversas para mostrar quatro cartões seria pagar a
 * consulta inteira a cada dez segundos, que foi o que estourou a conta da
 * Vercel em 15/11/2026.
 */
type Fala = { id: string; papel: string; texto: string };

function Conversa({
  conversa,
  restaurantId,
  fechar,
}: {
  conversa: ConversaAtiva;
  restaurantId: string;
  fechar: () => void;
}) {
  const [falas, setFalas] = useState<Fala[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let vivo = true;
    void fetch(
      `/api/painel/${restaurantId}/conversa?contato=${encodeURIComponent(conversa.contato)}`,
      { cache: "no-store" },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { falas: Fala[] }) => vivo && setFalas(d.falas))
      .catch(() => vivo && setErro(true));
    return () => {
      vivo = false;
    };
  }, [restaurantId, conversa.contato]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={fechar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-t-card bg-surface shadow-2xl sm:rounded-card"
      >
        <div className="flex items-center gap-2 border-b border-line p-3">
          <span className="min-w-0 flex-1 truncate font-extrabold">
            {conversa.nome ?? formatPhone(conversa.telefone)}
          </span>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar a conversa"
            className="grid size-8 shrink-0 place-items-center rounded-control text-faint hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-3">
          {erro && <p className="text-center text-sm text-muted">Não consegui carregar agora.</p>}
          {!erro && falas === null && <p className="text-center text-sm text-faint">Carregando...</p>}
          {falas?.map((f) => (
            <p
              key={f.id}
              className={cn(
                "max-w-[85%] whitespace-pre-wrap rounded-control px-3 py-2 text-sm",
                f.papel === "CLIENTE" ? "self-start bg-surface-2" : "self-end bg-zap/15",
              )}
            >
              {f.texto}
            </p>
          ))}
        </div>

        {/* Sem caixa de digitação: daqui não sai mensagem, e o botão deixa
            isso claro em vez de deixar a dúvida. */}
        <div className="border-t border-line p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <a
            href={`https://wa.me/${conversa.telefone.replace(/\D/g, "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center rounded-control bg-zap px-4 py-2.5 text-sm font-bold text-white hover:bg-zap-escuro"
          >
            Responder no WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
