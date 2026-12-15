import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";

import type { HoraDoRelatorio } from "@/server/relatorio";

/**
 * As horas de pico do mês.
 *
 * A pergunta é de escala: a que horas chega gente, para saber quando pôr
 * mais um na cozinha e quando o entregador pode ir jantar. Por isso soma
 * todos os dias do mês na mesma hora -- uma sexta sozinha é acaso, o mês
 * inteiro é rotina.
 *
 * A barra é por PEDIDO, não por dinheiro: quem decide escala conta gente
 * na porta, e um pedido grande não ocupa a cozinha mais que dois
 * pequenos. O faturamento da hora fica no `title`, para quem quiser.
 *
 * Mesmo desenho do gráfico do mês, de propósito: duas seções da mesma
 * tela que leem igual. E sem JavaScript, pelo mesmo motivo -- é desenho,
 * não ferramenta.
 */

/**
 * A faixa de horas que concentra o movimento.
 *
 * A hora campeã sozinha engana: um pico às 20h não diz se a casa
 * trabalha das 19h às 22h ou se é só aquela hora. Esta é a menor janela
 * de horas seguidas que junta ao menos METADE dos pedidos do mês -- é o
 * que responde "a partir de que horas preciso de mais gente".
 *
 * Janela de horas seguidas, e não as horas mais cheias espalhadas: quem
 * monta escala precisa de um começo e um fim, não de uma lista.
 */
export function faixaDePico(horas: HoraDoRelatorio[], totalDePedidos: number) {
  if (totalDePedidos <= 0) return null;

  const alvo = totalDePedidos / 2;
  let melhor: { de: number; ate: number; pedidos: number } | null = null;

  // janela deslizante: cresce até cobrir o alvo, encolhe pela esquerda
  // enquanto continuar cobrindo. O dia não dá a volta (23h para 0h) de
  // propósito: a madrugada de sábado é o fim da noite de sexta, mas na
  // soma do mês essas duas pontas quase nunca são o mesmo movimento.
  let soma = 0;
  let de = 0;
  for (let ate = 0; ate < horas.length; ate++) {
    soma += horas[ate].pedidos;
    while (soma - horas[de].pedidos >= alvo) {
      soma -= horas[de].pedidos;
      de++;
    }
    if (soma >= alvo && (melhor === null || ate - de < melhor.ate - melhor.de)) {
      melhor = { de: horas[de].hora, ate: horas[ate].hora, pedidos: soma };
    }
  }

  if (melhor === null) return null;
  return { ...melhor, parte: Math.round((melhor.pedidos / totalDePedidos) * 100) };
}

/** "19h" */
const rotuloDaHora = (hora: number) => `${hora}h`;

export function GraficoDasHoras({ horas }: { horas: HoraDoRelatorio[] }) {
  const maior = Math.max(...horas.map((h) => h.pedidos), 1);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-32 items-end gap-[2px] sm:h-40">
        {horas.map((h) => {
          const altura = h.pedidos === 0 ? 2 : Math.max(4, Math.round((h.pedidos / maior) * 100));
          return (
            <span
              key={h.hora}
              title={`${rotuloDaHora(h.hora)}: ${h.pedidos} ${h.pedidos === 1 ? "pedido" : "pedidos"}, ${formatCents(h.centavos)}`}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <span
                className={cn("w-full rounded-t-sm", h.pedidos === 0 ? "bg-line" : "bg-brand")}
                style={{ height: `${altura}%` }}
              />
            </span>
          );
        })}
      </div>

      {/* de três em três: vinte e quatro números embaixo não se leem */}
      <div className="flex gap-[2px]" aria-hidden="true">
        {horas.map((h) => (
          <span key={h.hora} className="min-w-0 flex-1 text-center text-[0.6rem] leading-none font-bold text-faint tabular-nums">
            {h.hora % 3 === 0 ? h.hora : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
