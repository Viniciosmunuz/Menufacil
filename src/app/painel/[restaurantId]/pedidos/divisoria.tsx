import { Bike, ShoppingBag } from "lucide-react";

import { cn } from "@/lib/cn";
import type { SecaoDaLista } from "@/lib/secoes-da-lista";

// A linha que separa as partes da lista "Em andamento": em cima o que a
// cozinha e o balcão têm de fazer, no meio o que está na rua com o
// entregador, embaixo a retirada pronta esperando o cliente no balcão.
//
// Pedido dele em 20/12/2026: a linha na cor da própria seção -- verde no
// em rota, azul nas retiradas --, nascendo fina nas pontas e ganhando cor
// perto do nome. No meio, o nome numa pílula com a motinha ou a sacolinha
// e quantos pedidos tem ali, para saber de longe quantos estão na rua.
//
// Continua uma arrumação da lista, não um aviso: quem precisa chamar
// atenção aqui é o pedido parado.

const SECAO = {
  rota: {
    nome: "Em rota",
    icone: Bike,
    pilula: "border-success/30 bg-success/10 text-success",
    numero: "bg-success text-white",
    esquerda: "to-success/60",
    direita: "from-success/60",
  },
  retirada: {
    nome: "Retiradas",
    icone: ShoppingBag,
    pilula: "border-info/30 bg-info/10 text-info",
    numero: "bg-info text-white",
    esquerda: "to-info/60",
    direita: "from-info/60",
  },
} as const;

export function DivisoriaDeSecao({
  secao,
  quantos,
  className,
}: {
  secao: Exclude<SecaoDaLista, "preparo">;
  quantos?: number;
  className?: string;
}) {
  const s = SECAO[secao];
  const Icone = s.icone;
  return (
    <p className={cn("flex items-center gap-3", className)}>
      <span className={cn("h-0.5 flex-1 rounded-full bg-gradient-to-r from-transparent", s.esquerda)} />
      <span className={cn("inline-flex items-center gap-2 rounded-full border py-1 pr-1.5 pl-3 text-sm font-extrabold", s.pilula)}>
        <Icone className="size-4" aria-hidden="true" />
        {s.nome}
        {quantos != null && (
          <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs tabular-nums", s.numero)}>{quantos}</span>
        )}
      </span>
      <span className={cn("h-0.5 flex-1 rounded-full bg-gradient-to-l to-transparent", s.direita)} />
    </p>
  );
}
