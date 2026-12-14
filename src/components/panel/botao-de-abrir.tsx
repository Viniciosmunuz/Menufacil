"use client";

import type { ReactNode } from "react";

import { avisarQueAbriu } from "./aviso-de-abertura";

/**
 * O botão "Abrir agora", que além de abrir avisa a janela dos esgotados.
 *
 * O formulário em volta continua igual: o clique envia a ação ao servidor
 * e a loja abre na hora. O aviso sai no mesmo instante do toque, antes de
 * qualquer ida ao servidor, então a janela não atrasa a abertura em nada
 * -- e se a abertura falhasse por rede, a janela ainda assim ajuda, porque
 * a pergunta que ela faz continua valendo.
 *
 * Só este botão avisa. "Seguir horário" também pode abrir a loja, mas ali
 * o dono está acertando a regra da semana, não começando o dia.
 */
export function BotaoDeAbrir({ className, children }: { className: string; children: ReactNode }) {
  return (
    <button type="submit" onClick={avisarQueAbriu} className={className}>
      {children}
    </button>
  );
}
