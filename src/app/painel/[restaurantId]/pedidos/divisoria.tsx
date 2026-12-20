import { Bike, ShoppingBag } from "lucide-react";

import { cn } from "@/lib/cn";
import type { SecaoDaLista } from "@/lib/secoes-da-lista";

// A linha fina que separa as partes da lista "Em andamento": em cima o que
// a cozinha e o balcão têm de fazer, no meio o que está na rua com o
// entregador, embaixo a retirada pronta esperando o cliente no balcão.
//
// Discreta de propósito: é uma arrumação da lista, não um aviso. Quem
// precisa chamar atenção aqui é o pedido parado.

const SECAO = {
  rota: { nome: "em rota", icone: Bike, cor: "text-success" },
  retirada: { nome: "retiradas", icone: ShoppingBag, cor: "text-info" },
} as const;

export function DivisoriaDeSecao({ secao, className }: { secao: Exclude<SecaoDaLista, "preparo">; className?: string }) {
  const { nome, icone: Icone, cor } = SECAO[secao];
  return (
    <p className={cn("flex items-center gap-3 text-xs font-bold tracking-widest text-faint uppercase", className)}>
      <span className="h-px flex-1 bg-line" />
      <span className={cn("flex items-center gap-1.5", cor)}>
        <Icone className="size-4" aria-hidden="true" />
        {nome}
      </span>
      <span className="h-px flex-1 bg-line" />
    </p>
  );
}
