import { Wallet } from "lucide-react";

import { Card } from "@/components/ui/card";
import { formatCents } from "@/lib/format";
import { emCentavosDeReal } from "@/server/ia/gasto-regras";

/**
 * Quanto a Lia gastou, hoje e no mês, e o limite do dia.
 *
 * O dono só vê: quem define o limite é o Menu Fácil, no admin, porque é a
 * plataforma que paga a IA. O valor é estimado pelo que cada resposta
 * leu e escreveu, no preço de tabela do modelo.
 */
export function GastoDaIa({
  hojeMicro,
  respostasHoje,
  mesMicro,
  tetoCentavos,
  cotacao,
}: {
  hojeMicro: number;
  respostasHoje: number;
  mesMicro: number;
  tetoCentavos: number | null;
  cotacao: number;
}) {
  const hoje = emCentavosDeReal(hojeMicro, cotacao);
  const mes = emCentavosDeReal(mesMicro, cotacao);
  const estourou = tetoCentavos != null && hoje >= tetoCentavos;
  return (
    <Card className="flex flex-col gap-3">
      <p className="flex items-center gap-2 font-extrabold">
        <Wallet className="size-5 text-brand" aria-hidden="true" />
        Gasto da Lia
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-sm text-muted">Hoje</p>
          <p className="text-2xl font-extrabold tabular-nums">{formatCents(hoje)}</p>
          <p className="text-xs text-faint">
            {respostasHoje} {respostasHoje === 1 ? "resposta" : "respostas"}
          </p>
        </div>
        <div>
          <p className="text-sm text-muted">Este mês</p>
          <p className="text-2xl font-extrabold tabular-nums">{formatCents(mes)}</p>
        </div>
      </div>
      <p className="text-sm text-muted">
        {tetoCentavos == null
          ? "Limite por dia: sem limite."
          : estourou
            ? `Limite por dia de ${formatCents(tetoCentavos)} atingido. Até amanhã, ela responde com o link do cardápio.`
            : `Limite por dia: ${formatCents(tetoCentavos)}. Passando disso, ela responde só com o link do cardápio até o dia seguinte.`}{" "}
        Valores estimados. Saudação e respostas prontas não gastam nada.
      </p>
    </Card>
  );
}
