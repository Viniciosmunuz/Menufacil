"use client";

import { RotateCcw, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

// O recorte de foto do painel: a moldura com a imagem dentro, e um zoom.
//
// Antes eram três réguas -- aproximar, mover para os lados, mover para
// cima e para baixo -- e quem queria puxar a letra do canto tinha de
// traduzir o que estava vendo em duas réguas de posição. É o jeito como
// nenhum aplicativo de foto faz.
//
// Aqui é o jeito de todos: a imagem anda com o dedo dentro da moldura, a
// pinça e a roda do mouse aproximam, e sobra uma barra de zoom só, para
// o teclado e para o ajuste fino. A moldura tem a proporção exata do
// lugar em que a foto vai aparecer, então o que o dono vê é o corte que
// o cliente vê.
//
// Quem desenha a prévia é quem chama: a capa tem a logo por cima, o
// destaque tem o fundo desfocado das sobras. Daqui saem só o gesto e a
// conta.

export type Enquadramento = { escala: number; focoX: number; focoY: number };

const prender = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

const iguais = (a: Enquadramento, b: Enquadramento) => a.escala === b.escala && a.focoX === b.focoX && a.focoY === b.focoY;

type Ponto = { x: number; y: number };

/** o centro dos dedos na tela, e a distância entre os dois quando são dois */
function pegada(pontos: Ponto[]) {
  const x = pontos.reduce((s, p) => s + p.x, 0) / pontos.length;
  const y = pontos.reduce((s, p) => s + p.y, 0) / pontos.length;
  const dist = pontos.length > 1 ? Math.hypot(pontos[0].x - pontos[1].x, pontos[0].y - pontos[1].y) : 0;
  return { x, y, dist };
}

export function RecortarFoto({
  valor,
  mudar,
  guardar,
  salvando,
  razao,
  escalaMin,
  escalaMax,
  padrao,
  classeDaMoldura,
  children,
}: {
  valor: Enquadramento;
  /** a cada quadro do arrasto: só na tela */
  mudar: (e: Enquadramento) => void;
  /** no fim do gesto: é aqui que grava */
  guardar: () => void;
  salvando: boolean;
  /** largura / altura do arquivo; sem ela a conta do arrasto erra o passo */
  razao: number | null;
  escalaMin: number;
  escalaMax: number;
  /** o enquadramento de fábrica, para o botão de restaurar */
  padrao: Enquadramento;
  /** a proporção do lugar em que a foto aparece, ex.: "aspect-[7/2]" */
  classeDaMoldura: string;
  children: React.ReactNode;
}) {
  const moldura = useRef<HTMLDivElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const pontos = useRef(new Map<number, Ponto>());
  const base = useRef<{ de: Enquadramento; x: number; y: number; dist: number; largura: number; altura: number } | null>(null);
  const esperandoRoda = useRef<ReturnType<typeof setTimeout> | null>(null);

  // o que vale agora, para um gesto não ler o estado de um quadro atrás
  const agora = useRef({ valor, mudar, guardar, razao, escalaMin, escalaMax });
  useEffect(() => {
    agora.current = { valor, mudar, guardar, razao, escalaMin, escalaMax };
  });

  /**
   * Quanto a imagem ocupa dentro da moldura, em pixels.
   *
   * A mesma conta que o CSS faz para desenhar -- `medidaDoBanner` nos
   * destaques, `object-cover` mais `scale` na capa, que dão o mesmo
   * resultado. Serve para traduzir o dedo em foco: a imagem fica em
   * (moldura - imagem) x foco, então andar d pixels é mudar o foco em
   * d / (moldura - imagem).
   */
  const medida = (largura: number, altura: number, escala: number) => {
    const r = agora.current.razao ?? 16 / 9;
    const preenche = Math.max(largura, altura * r);
    const inteira = Math.min(largura, altura * r);
    const z = escala / 100;
    const w = z <= 1 ? inteira + (preenche - inteira) * z : preenche * z;
    return { w, h: w / r };
  };

  const recomecar = () => {
    const caixa = moldura.current?.getBoundingClientRect();
    const ps = [...pontos.current.values()];
    if (!caixa || ps.length === 0) {
      base.current = null;
      return;
    }
    const { x, y, dist } = pegada(ps);
    base.current = { de: agora.current.valor, x, y, dist, largura: caixa.width, altura: caixa.height };
  };

  const comecar = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    pontos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    recomecar();
    setArrastando(true);
  };

  const mover = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!pontos.current.has(ev.pointerId)) return;
    pontos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const b = base.current;
    if (!b) return;
    const { x, y, dist } = pegada([...pontos.current.values()]);
    // dois dedos: a pinça aproxima na mesma proporção em que eles se afastam
    const escala =
      b.dist > 0 && dist > 0 ? prender((b.de.escala * dist) / b.dist, agora.current.escalaMin, agora.current.escalaMax) : b.de.escala;
    const { w, h } = medida(b.largura, b.altura, escala);
    const sobraX = b.largura - w;
    const sobraY = b.altura - h;
    agora.current.mudar({
      escala,
      // sem sobra naquele sentido não há para onde andar, e o foco fica
      focoX: Math.abs(sobraX) > 1 ? prender(b.de.focoX + ((x - b.x) / sobraX) * 100, 0, 100) : b.de.focoX,
      focoY: Math.abs(sobraY) > 1 ? prender(b.de.focoY + ((y - b.y) / sobraY) * 100, 0, 100) : b.de.focoY,
    });
  };

  const soltar = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!pontos.current.delete(ev.pointerId)) return;
    // levantar um dedo da pinça não acaba o gesto: o outro continua
    if (pontos.current.size > 0) {
      recomecar();
      return;
    }
    base.current = null;
    setArrastando(false);
    agora.current.guardar();
  };

  // A roda do mouse aproxima, como em qualquer editor. Precisa do ouvinte
  // à mão: o do React é passivo, e passivo não deixa segurar a rolagem da
  // página.
  useEffect(() => {
    const el = moldura.current;
    if (!el) return;
    const aoRodar = (ev: WheelEvent) => {
      ev.preventDefault();
      const { valor: v, mudar: m, escalaMin: min, escalaMax: max } = agora.current;
      const n = prender(v.escala - ev.deltaY * 0.2, min, max);
      if (n === v.escala) return;
      m({ ...v, escala: n });
      if (esperandoRoda.current) clearTimeout(esperandoRoda.current);
      esperandoRoda.current = setTimeout(() => agora.current.guardar(), 400);
    };
    el.addEventListener("wheel", aoRodar, { passive: false });
    return () => {
      el.removeEventListener("wheel", aoRodar);
      if (esperandoRoda.current) clearTimeout(esperandoRoda.current);
    };
  }, []);

  const mexido = !iguais(valor, padrao);

  return (
    <div className="flex w-full max-w-[24rem] flex-col gap-2.5">
      <div
        ref={moldura}
        onPointerDown={comecar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        className={cn(
          // `touch-none`: sem isto o celular entende o arrasto como rolar
          "relative touch-none overflow-hidden rounded-card border border-line bg-surface-2 select-none",
          arrastando ? "cursor-grabbing" : "cursor-grab",
          classeDaMoldura,
        )}
      >
        {children}
        {/* A grade de terços, só enquanto o dedo está na imagem: ajuda a
            alinhar e desaparece quando não é mais útil. */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 transition-opacity duration-150",
            arrastando ? "opacity-100" : "opacity-0",
          )}
        >
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="border border-white/25" />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ZoomIn className="size-4 shrink-0 text-faint" aria-hidden="true" />
        <input
          type="range"
          min={escalaMin}
          max={escalaMax}
          value={valor.escala}
          aria-label="Aproximar a foto"
          onChange={(e) => mudar({ ...valor, escala: Number(e.target.value) })}
          // o toque e o mouse soltam de jeitos diferentes; o teclado
          // termina no blur, senão quem ajusta pela seta nunca salva
          onPointerUp={guardar}
          onKeyUp={guardar}
          onBlur={guardar}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-brand [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand"
        />
        <button
          type="button"
          onClick={() => {
            mudar(padrao);
            guardar();
          }}
          disabled={!mexido}
          aria-label="Restaurar o enquadramento"
          title="Restaurar"
          className="grid size-8 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:pointer-events-none disabled:opacity-30"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
        </button>
      </div>

      <span aria-live="polite" className="h-4 text-xs text-faint">
        {salvando ? "Salvando..." : arrastando ? "" : "Arraste a foto para enquadrar."}
      </span>
    </div>
  );
}
