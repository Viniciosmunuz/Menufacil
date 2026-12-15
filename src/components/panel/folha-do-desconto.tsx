"use client";

import { X } from "lucide-react";
import { useActionState } from "react";

import { ajustarAConta, type SalaoFormState } from "@/app/painel/[restaurantId]/salao/actions";
import { centsToInput, MoneyInput } from "@/components/ui/money-input";
import { formatCents } from "@/lib/format";
import type { ComandaAberta } from "@/server/salao/comanda";

// Desconto e acréscimo da mesa.
//
// Os dois na mesma folha porque são a mesma conversa: o que sai do total e
// o que entra. Desconto é o aniversariante, o freguês de sempre, o prato
// que voltou frio; acréscimo é a taxa de serviço, quando a casa cobra.
//
// O acréscimo é em reais: "cinco reais" não muda enquanto a mesa come.
// A taxa da casa é a outra coisa -- um percentual ligado na configuração
// do salão, que entra sozinho em toda mesa. Aqui ela só se liga e se
// desliga, porque o cliente que não quis pagar os dez por cento tira da
// conta dele, e não da casa.

export function FolhaDoDesconto({
  comanda,
  restaurantId,
  foco = "desconto",
  podeDesconto = true,
  podeAcrescimo = true,
  taxaDaCasa = 0,
  onFechar,
}: {
  comanda: ComandaAberta;
  restaurantId: string;
  /** o botão que abriu a folha: o cursor já cai no campo dele */
  foco?: "desconto" | "servico";
  /** o campo que esta pessoa não pode mexer nem aparece: o servidor
      recusaria de qualquer jeito, e um campo que não salva é uma promessa
      quebrada na frente do cliente */
  podeDesconto?: boolean;
  podeAcrescimo?: boolean;
  /** o percentual que a casa cobra hoje, para repor a taxa tirada */
  taxaDaCasa?: number;
  onFechar: () => void;
}) {
  const [estado, salvar, salvando] = useActionState<SalaoFormState, FormData>(ajustarAConta, {});

  // a mesa cobra taxa quando a casa cobra, ou quando esta comanda já
  // nasceu cobrando; o balcão nunca chega aqui com percentual
  const temTaxa = comanda.servicoPercent > 0 || taxaDaCasa > 0;
  const percent = comanda.servicoPercent || taxaDaCasa;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Fechar" onClick={onFechar} className="absolute inset-0 bg-black/60" />

      <div className="relative flex max-h-[88dvh] w-full flex-col rounded-t-card border border-line bg-surface sm:max-w-md sm:rounded-card">
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold">
              {!podeDesconto ? "Taxa de serviço" : !podeAcrescimo ? "Desconto" : foco === "servico" ? "Taxa de serviço" : "Desconto"}
            </h2>
            <p className="text-sm tabular-nums text-muted">Soma dos itens: {formatCents(comanda.subtotalCents)}</p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="grid size-9 shrink-0 place-items-center rounded-control text-muted hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <form action={salvar} className="flex flex-col gap-4 px-4 py-4">
          <input type="hidden" name="restaurantId" value={restaurantId} />
          <input type="hidden" name="comandaId" value={comanda.id} />
          {!podeDesconto && <input type="hidden" name="desconto" value={centsToInput(comanda.descontoCents)} />}
          {!podeAcrescimo && <input type="hidden" name="servico" value={centsToInput(comanda.servicoCents)} />}
          {!podeAcrescimo && comanda.servicoPercent > 0 && <input type="hidden" name="taxa" value="1" />}

          {podeDesconto && (
            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold">Desconto</span>
              <MoneyInput name="desconto" defaultValue={centsToInput(comanda.descontoCents)} autoFocus={foco === "desconto"} />
            </label>
          )}

          {/* a taxa da casa: aqui só se cobra ou não se cobra. O valor
              acompanha o que a mesa consumiu até o fim, então não há o
              que digitar. Desmarcada e salva, some desta conta só. */}
          {podeAcrescimo && temTaxa && (
            <label className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-2 px-3 py-3">
              <span className="min-w-0">
                <span className="block text-sm font-bold">Taxa de serviço {percent}%</span>
                <span className="block text-sm tabular-nums text-muted">{formatCents(Math.round((comanda.subtotalCents * percent) / 100))}</span>
              </span>
              <input
                type="checkbox"
                name="taxa"
                defaultChecked={comanda.servicoPercent > 0}
                className="size-6 shrink-0 accent-[var(--color-brand)]"
              />
            </label>
          )}

          {podeAcrescimo && (
            <label className="flex flex-col gap-2">
              <span className="text-sm font-bold">Acréscimo</span>
              <MoneyInput name="servico" defaultValue={centsToInput(comanda.servicoCents)} autoFocus={foco === "servico"} />
            </label>
          )}

          {(estado.error || estado.message) && (
            <p
              className={
                estado.error
                  ? "rounded-control bg-danger/15 px-3 py-2 text-sm font-bold text-danger"
                  : "rounded-control bg-success/15 px-3 py-2 text-sm font-bold text-success"
              }
              role="status"
            >
              {estado.error ?? estado.message}
            </p>
          )}

          <button
            type="submit"
            disabled={salvando}
            className="flex min-h-12 items-center justify-center rounded-control bg-brand font-extrabold text-brand-ink disabled:opacity-40"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </form>
      </div>
    </div>
  );
}
