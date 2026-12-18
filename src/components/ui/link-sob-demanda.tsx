"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Link do menu do painel que só pré-carrega quando alguém mostra que vai
 * clicar (passou o mouse, encostou o dedo ou chegou nele pelo teclado).
 *
 * O `<Link>` comum pré-carrega no servidor toda tela do menu que está à
 * vista. No painel isso são umas dez abas (Cardápio, Perfil, Entrega,
 * IA, Suporte...), e cada `router.refresh()` da tela de Pedidos apaga o
 * pré-carregamento e manda montar todas de novo. Cada uma custa cerca de
 * meio segundo de CPU na Vercel. Com o painel aberto a noite inteira, a
 * partir de 26/11/2026 isso virou uns 60% da CPU da conta (medido na
 * Vercel em 18/12/2026) sem ninguém clicar em aba nenhuma.
 *
 * Com o pré-carregamento sob demanda, a aba ainda chega pronta para quem
 * vai clicar nela -- o mouse chega antes do clique -- e as outras não
 * custam nada. É o jeito que a documentação do Next indica para isso
 * (guia de prefetching, "Hover-triggered prefetch").
 */
export function LinkSobDemanda({ onMouseEnter, onTouchStart, onFocus, prefetch, ...props }: ComponentProps<typeof Link>) {
  const [querIr, setQuerIr] = useState(false);

  return (
    <Link
      {...props}
      // `null` devolve o comportamento padrão do Link depois da intenção;
      // um `prefetch` explícito de quem usa continua valendo
      prefetch={querIr ? (prefetch ?? null) : false}
      onMouseEnter={(e) => {
        setQuerIr(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setQuerIr(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setQuerIr(true);
        onFocus?.(e);
      }}
    />
  );
}
