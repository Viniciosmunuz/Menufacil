"use client";

import { ClipboardList, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { CHOICE_KEY, SOUND_KEY, playSound, read, somEscolhido } from "@/lib/aviso-local";

import { assinarFila } from "./fila-ao-vivo";

// O sino que toca em QUALQUER tela do painel.
//
// Dito por ele em 30/11/2026: "se eu tiver com outra aba aberta não sai o
// sino; tô lá no cardápio, onde configura, não sai -- só sai se eu abrir
// Pedidos". Era verdade: o som morava dentro do bloco de impressão, que
// só existe na tela de Pedidos. Quem estava mexendo no cardápio às oito
// da noite não ouvia pedido entrar.
//
// Aqui só toca e aponta. Imprimir continua sendo da tela de Pedidos, que
// é quem sabe a impressora escolhida -- e por isso este sino guarda o que
// já anunciou numa chave SÓ DELE: usar a chave da impressão faria o
// pedido contar como "já saiu" e a via nunca sairia.

/** o que este aparelho já anunciou fora da tela de Pedidos */
const ANUNCIADOS_KEY = "mf_sino_painel";

export function SinoDoPainel({ restaurantId, base, aberto }: { restaurantId: string; base: string; aberto: boolean }) {
  const pathname = usePathname();
  // Na tela de Pedidos o sino é de lá, que toca e imprime junto. Dois
  // sinos no mesmo pedido viram barulho, e barulho se ignora.
  const naTelaDePedidos = pathname?.startsWith(`${base}/pedidos`) ?? false;
  // Fechado não entra pedido pelo link, então não há o que anunciar --
  // e é o mesmo motivo de o painel parar de perguntar (ver OrdersLive):
  // a Neon cobra o banco acordado.
  const ligado = aberto && !naTelaDePedidos;

  const [aviso, setAviso] = useState<{ numero: number; id: string } | null>(null);

  /**
   * O que já estava aqui quando esta tela abriu.
   *
   * Sem isto, trocar de tela no meio do movimento tocaria o sino do
   * pedido que entrou há meia hora, na cara de quem acabou de chegar.
   * A primeira resposta só serve de ponto de partida.
   */
  const comecou = useRef(false);

  useEffect(() => {
    if (!ligado) {
      // sair da tela de Pedidos (ou a loja fechar) recomeça a contagem:
      // o que passou enquanto o sino esteve calado já foi visto lá
      comecou.current = false;
      return;
    }
    return assinarFila(restaurantId, ({ novo }) => {
      if (!novo) return;
      if (!comecou.current) {
        comecou.current = true;
        guardar(novo.id);
        return;
      }
      if (jaAnunciado(novo.id)) return;
      guardar(novo.id);
      setAviso({ numero: novo.numero, id: novo.id });
      // o som escolhido é lido na hora de tocar, direto do aparelho:
      // é o mesmo ajuste da tela de Pedidos, e trocar lá vale aqui
      if (read(SOUND_KEY) !== "0") void playSound(somEscolhido(read(CHOICE_KEY))).catch(() => {});
    });
  }, [restaurantId, ligado]);

  if (!aviso) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6">
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-3 rounded-control border border-line bg-surface-1 px-4 py-3 shadow-lg"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
          <ClipboardList className="size-5" aria-hidden="true" />
        </span>
        <p className="min-w-0 text-sm font-bold">Pedido #{aviso.numero} chegou agora</p>
        <Link
          href={`${base}/pedidos`}
          onClick={() => setAviso(null)}
          className="shrink-0 rounded-control bg-brand px-3 py-2 text-sm font-bold text-on-brand"
        >
          Ver
        </Link>
        <button
          type="button"
          onClick={() => setAviso(null)}
          aria-label="Dispensar o aviso"
          className="shrink-0 rounded-control p-2 text-muted hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

// ─── memória do aparelho ──────────────────────────────────────────────
//
// Uma lista curta de ids. Guardar só o último não bastaria: dois pedidos
// chegando entre duas voltas fariam o segundo apagar o primeiro, e trocar
// de tela no meio disso tocaria o sino de um pedido já anunciado.

const lista = (): string[] => {
  try {
    const bruto = read(ANUNCIADOS_KEY);
    const lido: unknown = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lido) ? (lido as string[]) : [];
  } catch {
    return [];
  }
};

const jaAnunciado = (id: string) => lista().includes(id);

function guardar(id: string) {
  try {
    const nova = [id, ...lista().filter((x) => x !== id)].slice(0, 50);
    localStorage.setItem(ANUNCIADOS_KEY, JSON.stringify(nova));
  } catch {
    // sem armazenamento: vale só nesta visita, e o sino pode repetir uma vez
  }
}
