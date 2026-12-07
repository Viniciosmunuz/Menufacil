"use client";

import { useRef, useState } from "react";

import { RecortarFoto, type Enquadramento } from "@/components/panel/recortar-foto";
import { BannerEnquadrado, FAIXA_DO_DESTAQUE, type BannerDestaque } from "@/components/site/destaques-passando";

import { enquadrarBanner } from "../actions";

// O enquadramento do banner: a prévia, e o que mexe nela.
//
// **A prévia é a faixa do cardápio, não uma parecida.** Mesma proporção
// (10:3), mesmo componente, mesma conta. Como a faixa é em proporção, e
// não em pixel, o que o dono vê aqui é o corte exato de qualquer celular.
//
// **Mexe-se na própria imagem.** Arrastar move, a pinça e a roda do mouse
// aproximam, e a barra de zoom vai da imagem inteira (as sobras ficam com
// a arte desfocada) até bem de perto. O gesto e a conta estão no
// RecortarFoto, que a capa do restaurante também usa.
//
// **A prévia anda junto com o dedo, e o banco só no fim.** Salvando a
// cada pixel seriam dezenas de gravações num arrasto só, e o cardápio do
// cliente seria derrubado em todas elas.

/** 0 é a imagem inteira, e é como o banner nasce */
const PADRAO: Enquadramento = { escala: 0, focoX: 50, focoY: 50 };

export function EditorDoBanner({ restaurantId, banner }: { restaurantId: string; banner: BannerDestaque }) {
  const inicial: Enquadramento = { escala: banner.escala ?? 0, focoX: banner.focoX ?? 50, focoY: banner.focoY ?? 50 };
  const [valor, setValor] = useState<Enquadramento>(inicial);
  const [salvando, setSalvando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  // o que já está no banco: sem isto, soltar sem ter mexido gravaria de
  // novo e derrubaria o cardápio do cliente à toa
  const salvo = useRef(inicial);
  // o que vale agora, para o salvar do fim do arrasto não ler um estado
  // de um quadro atrás
  const atual = useRef(inicial);

  const mudar = (e: Enquadramento) => {
    atual.current = e;
    setArrastando(true);
    setValor(e);
  };

  const guardar = async () => {
    setArrastando(false);
    const e = atual.current;
    const antes = salvo.current;
    if (e.escala === antes.escala && e.focoX === antes.focoX && e.focoY === antes.focoY) return;
    salvo.current = e;
    setSalvando(true);
    const dados = new FormData();
    dados.set("restaurantId", restaurantId);
    dados.set("id", banner.id);
    dados.set("escala", String(e.escala));
    dados.set("focoX", String(e.focoX));
    dados.set("focoY", String(e.focoY));
    try {
      await enquadrarBanner(dados);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <RecortarFoto
      valor={valor}
      mudar={mudar}
      guardar={() => void guardar()}
      salvando={salvando}
      razao={banner.largura && banner.altura ? banner.largura / banner.altura : null}
      escalaMin={0}
      escalaMax={200}
      padrao={PADRAO}
      classeDaMoldura={FAIXA_DO_DESTAQUE}
    >
      <BannerEnquadrado banner={{ ...banner, ...valor }} sizes="24rem" arrastando={arrastando} />
    </RecortarFoto>
  );
}
