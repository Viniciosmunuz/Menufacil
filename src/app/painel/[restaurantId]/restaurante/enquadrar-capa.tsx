"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { LogoIcon } from "@/components/brand/logo";
import { RecortarFoto, type Enquadramento } from "@/components/panel/recortar-foto";
import { enquadramentoDaCapa } from "@/lib/enquadrar-capa";

import { enquadrarCapa } from "./actions";

// O ajuste da foto de capa: a prévia da faixa do cardápio, com a foto
// andando dentro dela.
//
// A faixa da capa é muito mais larga que alta, e a foto entra cortada em
// cima e embaixo. O que o dono queria mostrar quase sempre está justo na
// parte que some -- e antes a única saída era recortar a foto por fora,
// num aplicativo, e subir de novo.
//
// O gesto e a conta estão no RecortarFoto, que os destaques também usam.
// Daqui sai a prévia: a faixa na proporção do cardápio e a logo por cima,
// no tamanho real. Uma prévia em outra proporção seria pior que nenhuma,
// porque diria que cabe o que não cabe.
//
// Quem troca a foto remonta este componente inteiro, pela `key` lá no
// formulário: o ajuste da foto antiga não vale para a nova, e zerar isso
// por dentro, num efeito, era o React reclamando com razão.

/** quanto da altura da faixa sobra no celular, medido na tela */
const FAIXA = "aspect-[7/2]";

/** a capa já entra preenchendo a faixa: daí o zoom só aproxima */
const PADRAO: Enquadramento = { escala: 100, focoX: 50, focoY: 50 };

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
  // a proporção do arquivo, medida quando a imagem chega: sem ela o
  // arrasto andaria mais (ou menos) que o dedo
  const [razao, setRazao] = useState<number | null>(null);
  // o que já está no banco: soltar sem ter mexido regravaria à toa e
  // derrubaria o cardápio do cliente por nada
  const salvo = useRef(inicial);
  // o que vale agora, para o salvar do fim do gesto não ler um estado de
  // um quadro atrás
  const atual = useRef(inicial);

  const mudar = (e: Enquadramento) => {
    atual.current = e;
    setValor(e);
  };

  const guardar = async () => {
    const e = atual.current;
    const antes = salvo.current;
    if (e.escala === antes.escala && e.focoX === antes.focoX && e.focoY === antes.focoY) return;
    salvo.current = e;
    setSalvando(true);
    const dados = new FormData();
    dados.set("restaurantId", restaurantId);
    dados.set("escala", String(e.escala));
    dados.set("focoX", String(e.focoX));
    dados.set("focoY", String(e.focoY));
    try {
      await enquadrarCapa(dados);
    } finally {
      setSalvando(false);
    }
  };

  // sem foto não há o que enquadrar
  if (!coverUrl) return null;

  return (
    <RecortarFoto
      valor={valor}
      mudar={mudar}
      guardar={() => void guardar()}
      salvando={salvando}
      razao={razao}
      escalaMin={100}
      escalaMax={200}
      padrao={PADRAO}
      classeDaMoldura={FAIXA}
    >
      <Image
        src={coverUrl}
        alt=""
        fill
        sizes="384px"
        className="object-cover"
        onLoad={(e) => setRazao(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || null)}
        style={enquadramentoDaCapa({ capaEscala: valor.escala, capaFocoX: valor.focoX, capaFocoY: valor.focoY })}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-bg/70 via-transparent to-bg/30" aria-hidden="true" />
      {/* A logo onde ela fica no cardápio: é ela que tapa o canto de
          baixo, e é por isso que o enquadramento dessa parte importa. */}
      <span className="absolute bottom-2 left-3 grid size-14 place-items-center overflow-hidden rounded-full border-4 border-bg bg-surface-3 shadow-lg">
        {logoUrl ? (
          <Image src={logoUrl} alt={`Logo de ${nome}`} fill sizes="56px" className="object-cover" />
        ) : (
          <LogoIcon className="h-6" />
        )}
      </span>
    </RecortarFoto>
  );
}
