"use client";

import { LifeBuoy, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { buttonClasses } from "@/components/ui/button";
import { CHOICE_KEY, SOUND_KEY, idList, playSound, read, remember, somEscolhido, useStored } from "@/lib/aviso-local";

// O Menu Fácil escreveu: sobe no canto, como o pedido e o recado.
//
// O push já avisa quem está longe da tela; este aviso é para quem está
// com o painel aberto no balcão, onde o push pode nem ter sido
// autorizado. Mesmo caminho do recado do cliente, porque é a mesma
// pergunta: "chegou alguma coisa que eu preciso ver?".
//
// Um só, nunca uma pilha: recado da plataforma não é fila de clientes
// esperando. Se vieram três, o aviso diz três e leva à tela de Suporte,
// que é onde eles estão, um embaixo do outro.

const VISTOS_KEY = "mf_suporte_vistos";

export type RecadoDoSuporte = {
  /** o que identifica esta novidade: muda quando chega outra fala */
  chave: string;
  texto: string;
  quantas: number;
};

export function AvisoDoSuporte({ recado, href }: { recado: RecadoDoSuporte | null; href: string }) {
  const salvos = useStored(VISTOS_KEY);
  const som = useStored(SOUND_KEY) === "1";
  const escolha = somEscolhido(useStored(CHOICE_KEY));

  // o que já estava esperando quando esta tela abriu não vira aviso: abrir
  // o painel de manhã tocaria o sino para um recado de ontem
  const aoAbrir = useRef(recado);

  useEffect(() => {
    remember(VISTOS_KEY, aoAbrir.current ? [aoAbrir.current.chave] : [], read(VISTOS_KEY));
  }, []);

  // Antes de o aparelho responder o que já foi visto, nada é novidade: o
  // primeiro render acontece no servidor, e tratar isso como "nunca vi"
  // faria o sino tocar a cada vez que a tela abrisse.
  const vistos = idList(salvos);
  const novo = salvos === null || !recado || vistos.includes(recado.chave) ? null : recado;

  useEffect(() => {
    if (!novo || !som) return;
    void playSound(escolha).catch(() => {});
  }, [novo, som, escolha]);

  if (!novo) return null;

  const dispensar = () => remember(VISTOS_KEY, [novo.chave], read(VISTOS_KEY));

  return (
    <div className="flex flex-col gap-1.5 rounded-card border border-line-strong bg-surface p-3 shadow-2xl shadow-black/50">
      <div className="flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <LifeBuoy className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold">Recado do Menu Fácil</span>
        <Link href={href} onClick={dispensar} className={buttonClasses("primary", "sm")}>
          Ler
        </Link>
        <button
          type="button"
          onClick={dispensar}
          aria-label="Dispensar o recado do Menu Fácil"
          className="grid size-8 shrink-0 place-items-center rounded-control text-faint hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p className="truncate pl-9 text-sm text-muted">
        {novo.quantas > 1 && <span className="font-bold text-brand">{novo.quantas} novos · </span>}
        {novo.texto}
      </p>
    </div>
  );
}
