"use client";

import { Maximize2, MoveHorizontal, MoveVertical } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import { LogoIcon } from "@/components/brand/logo";
import { enquadramentoDaCapa } from "@/lib/enquadrar-capa";

import { enquadrarCapa } from "./actions";

// O ajuste da foto de capa: aproximar e mover, olhando a prévia.
//
// A faixa da capa é muito mais larga que alta, e a foto entra cortada em
// cima e embaixo. O que o dono queria mostrar quase sempre está justo na
// parte que some -- e antes a única saída era recortar a foto por fora,
// num aplicativo, e subir de novo.
//
// É o mesmo controle dos banners, mas sem a lista: aqui a foto é uma só,
// então a prévia mostra ela e pronto.
//
// Quem troca a foto remonta este componente inteiro, pela `key` lá no
// formulário: o ajuste da foto antiga não vale para a nova, e zerar isso
// por dentro, num efeito, era o React reclamando com razão.

type Enquadramento = { escala: number; focoX: number; focoY: number };

/** quanto da altura da faixa sobra no celular, medido na tela */
const FAIXA = "aspect-[7/2]";

function Controle({
  icone,
  rotulo,
  valor,
  min,
  max,
  mexendo,
  soltou,
}: {
  icone: React.ReactNode;
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  mexendo: (n: number) => void;
  soltou: () => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="grid size-7 shrink-0 place-items-center text-faint" aria-hidden="true">
        {icone}
      </span>
      <span className="sr-only">{rotulo}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={valor}
        aria-label={rotulo}
        onChange={(e) => mexendo(Number(e.target.value))}
        // o toque e o mouse soltam de jeitos diferentes; o teclado
        // termina no blur, senão quem ajusta pela seta nunca salva
        onPointerUp={soltou}
        onKeyUp={soltou}
        onBlur={soltou}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-brand [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand"
      />
    </label>
  );
}

export function AjusteDaCapa({
  restaurantId,
  coverUrl,
  logoUrl,
  nome,
  inicial,
}: {
  restaurantId: string;
  coverUrl: string | null;
  logoUrl: string | null;
  nome: string;
  inicial: Enquadramento;
}) {
  const [valor, setValor] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  // o que já está no banco: soltar sem ter mexido regravaria à toa e
  // derrubaria o cardápio do cliente por nada
  const salvo = useRef(inicial);

  const guardar = async () => {
    const antes = salvo.current;
    if (valor.escala === antes.escala && valor.focoX === antes.focoX && valor.focoY === antes.focoY) return;
    salvo.current = valor;
    setSalvando(true);
    const dados = new FormData();
    dados.set("restaurantId", restaurantId);
    dados.set("escala", String(valor.escala));
    dados.set("focoX", String(valor.focoX));
    dados.set("focoY", String(valor.focoY));
    try {
      await enquadrarCapa(dados);
    } finally {
      setSalvando(false);
    }
  };

  // sem foto não há o que enquadrar
  if (!coverUrl) return null;

  return (
    <div className="flex flex-col gap-2">
      {/* A prévia com as medidas do cardápio, e não parecidas com elas:
          a mesma proporção de faixa e a logo por cima, no tamanho real.
          Uma prévia em outra proporção seria pior que nenhuma, porque
          diria que cabe o que não cabe. */}
      <div className="w-full max-w-[22rem] overflow-hidden rounded-card border border-line bg-surface-2">
        <div className={`relative w-full overflow-hidden bg-surface-3 ${FAIXA}`}>
          <Image
            src={coverUrl}
            alt=""
            fill
            sizes="352px"
            className="object-cover"
            style={enquadramentoDaCapa({
              capaEscala: valor.escala,
              capaFocoX: valor.focoX,
              capaFocoY: valor.focoY,
            })}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-bg/30" aria-hidden="true" />
        </div>
        <div className="relative -mt-7 h-11 px-3">
          <span className="relative grid size-14 place-items-center overflow-hidden rounded-full border-4 border-bg bg-surface-3 shadow-lg">
            {logoUrl ? (
              <Image src={logoUrl} alt={`Logo de ${nome}`} fill sizes="56px" className="object-cover" />
            ) : (
              <LogoIcon className="h-6" />
            )}
          </span>
        </div>
      </div>

      <div className="flex max-w-[22rem] flex-col gap-2.5">
        <Controle
          icone={<Maximize2 className="size-4" />}
          rotulo="Aproximar a foto"
          valor={valor.escala}
          min={100}
          max={200}
          mexendo={(n) => setValor((v) => ({ ...v, escala: n }))}
          soltou={guardar}
        />
        <Controle
          icone={<MoveHorizontal className="size-4" />}
          rotulo="Mover para os lados"
          valor={valor.focoX}
          min={0}
          max={100}
          mexendo={(n) => setValor((v) => ({ ...v, focoX: n }))}
          soltou={guardar}
        />
        <Controle
          icone={<MoveVertical className="size-4" />}
          rotulo="Mover para cima e para baixo"
          valor={valor.focoY}
          min={0}
          max={100}
          mexendo={(n) => setValor((v) => ({ ...v, focoY: n }))}
          soltou={guardar}
        />
        <span aria-live="polite" className="h-4 text-xs text-faint">
          {salvando ? "Salvando..." : ""}
        </span>
      </div>
    </div>
  );
}
