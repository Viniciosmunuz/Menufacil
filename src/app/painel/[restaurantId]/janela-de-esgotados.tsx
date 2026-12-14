"use client";

import { PackageX, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";

import { aoAbrirALoja } from "@/components/panel/aviso-de-abertura";
import { cn } from "@/lib/cn";

export type EsgotadoNaJanela = {
  id: string;
  nome: string;
  secao: string | null;
  foto: string | null;
  /** quando foi marcado; nulo nos que já estavam esgotados antes desta coluna existir */
  desde: string | null;
};

/**
 * "Esses itens ainda estão esgotados?"
 *
 * O esquecimento mais caro do balcão: à noite marca a panqueca como
 * esgotada, de manhã compra a farinha e não volta para religar. O item
 * fica fora do cardápio o dia inteiro, e ninguém descobre -- o cliente
 * que não achou a panqueca não liga para avisar.
 *
 * Por isso a pergunta vem no único momento em que ela cabe: quando o dono
 * abre a loja. Não na entrada do painel (ele entra dez vezes por dia) nem
 * num aviso fixo (vira paisagem em dois dias).
 *
 * A loja abre na hora, sem esperar esta janela: o formulário do botão
 * segue o caminho dele, e isto aqui aparece ao lado. Fechar sem mexer em
 * nada é uma resposta legítima -- quer dizer "continua tudo esgotado".
 */

/** "ontem à noite", "há 3 dias": o dono decide pela idade, não pela data */
function desdeQuando(iso: string) {
  const quando = new Date(iso);
  const horas = (Date.now() - quando.getTime()) / 3_600_000;
  if (horas < 1) return "esgotado agora há pouco";
  if (horas < 20) return `esgotado há ${Math.round(horas)} h`;
  const dias = Math.round(horas / 24);
  if (dias <= 1) return "esgotado ontem";
  if (dias < 30) return `esgotado há ${dias} dias`;
  return "esgotado há mais de um mês";
}

export function JanelaDeEsgotados({
  esgotados,
  restaurantId,
  religar,
}: {
  esgotados: EsgotadoNaJanela[];
  restaurantId: string;
  religar: (formData: FormData) => Promise<void>;
}) {
  const [aberta, setAberta] = useState(false);
  const [ligados, setLigados] = useState<string[]>([]);
  const [, comecar] = useTransition();
  const fechar = useRef<HTMLButtonElement>(null);

  /**
   * A lista congela quando a janela abre.
   *
   * Religar um item tira ele da lista de esgotados do servidor, e a linha
   * sumiria debaixo do dedo no instante do toque -- com três itens, cada
   * religada empurraria os de baixo para cima. Aqui a linha fica, com a
   * chave ligada, e o dono vê o que acabou de fazer.
   */
  const [lista, setLista] = useState<EsgotadoNaJanela[]>([]);

  useEffect(
    () =>
      aoAbrirALoja(() => {
        if (esgotados.length === 0) return;
        setLista(esgotados);
        setLigados([]);
        setAberta(true);
      }),
    [esgotados],
  );

  // Esc fecha, como em qualquer janela
  useEffect(() => {
    if (!aberta) return;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberta(false);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberta]);

  if (!aberta || lista.length === 0) return null;

  const virar = (id: string) => {
    if (ligados.includes(id)) return; // já voltou ao cardápio; desligar de novo é trabalho do cardápio
    setLigados((antes) => [...antes, id]);
    const dados = new FormData();
    dados.set("restaurantId", restaurantId);
    dados.set("id", id);
    dados.set("field", "available");
    comecar(() => {
      void religar(dados);
    });
  };

  const faltam = lista.length - ligados.length;

  return (
    // z-60, e não z-50: o aviso de pedido novo e a barra de baixo também
    // são z-50, e por virem depois no documento passavam por cima desta
    // janela -- o botão redondo da barra ficava sobre o rodapé dela.
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-esgotados"
        className="flex max-h-[85dvh] w-full flex-col rounded-t-card bg-surface shadow-2xl sm:max-w-md sm:rounded-card"
      >
        <header className="flex items-start gap-3 border-b border-line p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning/15 text-warning">
            <PackageX className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="titulo-esgotados" className="text-base leading-tight font-extrabold">
              Esses itens ainda estão esgotados?
            </h2>
            <p className="text-sm text-muted">Ligue o que já voltou. Ele reaparece no cardápio na hora.</p>
          </div>
          <button
            ref={fechar}
            type="button"
            onClick={() => setAberta(false)}
            aria-label="Fechar"
            className="grid size-9 shrink-0 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        {/* rola por dentro: com quinze itens a janela não cresce além da tela */}
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4">
          {lista.map((p) => {
            const ligado = ligados.includes(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                {/* a foto é o que o dono reconhece antes do nome */}
                <span className="relative size-11 shrink-0 overflow-hidden rounded-control bg-surface-3">
                  {p.foto && <Image src={p.foto} alt="" fill sizes="44px" className="object-cover" />}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{p.nome}</span>
                  {/* sem data, mostra a seção: é melhor do que uma linha vazia,
                      e os itens sem data somem sozinhos com o tempo */}
                  <span className="block truncate text-xs text-faint">
                    {ligado ? "de volta ao cardápio" : p.desde ? desdeQuando(p.desde) : (p.secao ?? "")}
                  </span>
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={ligado}
                  aria-label={`${p.nome}: voltar ao cardápio`}
                  onClick={() => virar(p.id)}
                  className="inline-flex h-11 shrink-0 items-center rounded-control pr-1"
                >
                  <span
                    className={cn(
                      "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors",
                      ligado ? "border-success/60 bg-success/80" : "border-line-strong bg-surface-3",
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cn(
                        "absolute size-5 rounded-full bg-ink shadow transition-transform",
                        ligado ? "translate-x-[1.45rem]" : "translate-x-0.5",
                      )}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <footer className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="text-center text-xs text-muted">
            {faltam === 0
              ? "Tudo de volta ao cardápio."
              : `${faltam} ${faltam === 1 ? "item segue esgotado" : "itens seguem esgotados"}.`}
          </p>
        </footer>
      </div>
    </div>
  );
}
