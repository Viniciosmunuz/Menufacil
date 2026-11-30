"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { cn } from "@/lib/cn";

// Editor dos grupos de opções (Tamanho, Sabor, Porção...). Vai para o
// servidor num campo escondido, em JSON; o servidor confere tudo de novo.

export type EditableOption = { id?: string; name: string; price: string; available: boolean };
export type EditableGroup = {
  id?: string;
  name: string;
  /** 0 = opcional; 1 ou mais = quantas o cliente tem de escolher */
  min: number;
  max: number;
  /** meio a meio: aceita 2 opções, cobrando a mais cara */
  half: boolean;
  /** a partir de qual opção de outro grupo (posições na tela); null = sempre */
  halfFrom: { group: number; option: number } | null;
  options: EditableOption[];
};

const newOption = (): EditableOption => ({ name: "", price: "", available: true });
const newGroup = (): EditableGroup => ({ name: "", min: 1, max: 1, half: false, halfFrom: null, options: [newOption(), newOption()] });

// modelos comuns para começar mais rápido
const TEMPLATES: { label: string; group: () => EditableGroup }[] = [
  {
    label: "Meia / Inteira",
    group: () => ({ name: "Porção", min: 1, max: 1, half: false, halfFrom: null, options: [{ name: "Meia", price: "0,00", available: true }, { name: "Inteira", price: "", available: true }] }),
  },
  {
    label: "Tamanho P / M / G",
    group: () => ({
      name: "Tamanho",
      min: 1,
      max: 1,
      half: false,
      halfFrom: null,
      options: [
        { name: "Pequeno", price: "0,00", available: true },
        { name: "Médio", price: "", available: true },
        { name: "Grande", price: "", available: true },
      ],
    }),
  },
  { label: "Adicionais", group: () => ({ name: "Adicionais", min: 0, max: 5, half: false, halfFrom: null, options: [newOption()] }) },
  {
    label: "Sabores (meio a meio)",
    group: () => ({ name: "Sabor", min: 1, max: 1, half: true, halfFrom: null, options: [newOption(), newOption()] }),
  },
];

export function OptionGroupsEditor({ initial, error }: { initial: EditableGroup[]; error?: string }) {
  const [groups, setGroups] = useState<EditableGroup[]>(initial);

  const updateGroup = (index: number, patch: Partial<EditableGroup>) =>
    setGroups((gs) => gs.map((g, i) => (i === index ? { ...g, ...patch } : g)));
  const updateOption = (gi: number, oi: number, patch: Partial<EditableOption>) =>
    setGroups((gs) => gs.map((g, i) => (i === gi ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : g)));

  // o "a partir de" do meio a meio aponta para posições: acompanha as remoções
  const removeGroup = (gi: number) =>
    setGroups((gs) =>
      gs
        .filter((_, i) => i !== gi)
        .map((g) => {
          if (!g.halfFrom) return g;
          if (g.halfFrom.group === gi) return { ...g, halfFrom: null };
          return g.halfFrom.group > gi ? { ...g, halfFrom: { ...g.halfFrom, group: g.halfFrom.group - 1 } } : g;
        }),
    );
  const removeOption = (gi: number, oi: number) =>
    setGroups((gs) =>
      gs.map((g, i) => {
        const next = i === gi ? { ...g, options: g.options.filter((_, j) => j !== oi) } : g;
        if (!next.halfFrom || next.halfFrom.group !== gi) return next;
        if (next.halfFrom.option === oi) return { ...next, halfFrom: null };
        return next.halfFrom.option > oi ? { ...next, halfFrom: { group: gi, option: next.halfFrom.option - 1 } } : next;
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name="optionGroups" value={JSON.stringify(groups)} />
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {groups.length === 0 && (
        <p className="text-sm text-muted">Sem opções: o cliente só escolhe a quantidade. Use para tamanho, sabor, meia/inteira ou adicionais.</p>
      )}

      {groups.map((g, gi) => (
        <div key={gi} className="flex flex-col gap-3 rounded-control border border-line bg-surface-2/50 p-4">
          <div className="flex items-end gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-sm font-bold">Nome do grupo</span>
              <Input value={g.name} onChange={(e) => updateGroup(gi, { name: e.target.value })} maxLength={40} placeholder="Ex.: Tamanho" />
            </label>
            <Button variant="ghost" onClick={() => removeGroup(gi)} aria-label={`Remover o grupo ${g.name || gi + 1}`}>
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Quantas o cliente escolhe: de tantas até tantas.

              Era uma caixinha de "obrigatório" mais um "até": dava para
              dizer "escolhe uma" ou "escolhe até cinco", mas não "escolhe
              de uma a cinco". A barca de sorvete do Papaléguas é isso --
              o dono quer deixar levar de 1 a 5 sabores, e com a caixinha
              ele só conseguia prender em 5 na marra.

              O zero no mínimo é o que era a caixinha desmarcada: pode
              passar direto sem escolher nada. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold">
            <span>O cliente escolhe de</span>
            {/* A largura vem do invólucro, não do campo: o `w-full` da
                base do Input vence qualquer `w-20` posto aqui, e os
                dois números ficavam ocupando uma linha cada. */}
            <span className="w-20 shrink-0">
              <Input
                type="number"
                min={0}
                max={20}
                value={g.min}
                aria-label="Mínimo de opções"
                onChange={(e) =>
                  updateGroup(gi, { min: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })
                }
                className="h-10 px-3 text-center"
              />
            </span>
            <span>até</span>
            <span className="w-20 shrink-0">
              <Input
                type="number"
                min={1}
                max={20}
                value={g.max}
                aria-label="Máximo de opções"
                onChange={(e) => {
                  const max = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                  // o mínimo acompanha o máximo para baixo: deixar "de 5
                  // até 3" salvo seria um prato que o cliente não fecha
                  updateGroup(gi, { max, min: Math.min(g.min, max) });
                }}
                className="h-10 px-3 text-center"
              />
            </span>
            <span className="font-normal text-faint">
              {g.min === 0 ? "pode passar sem escolher" : g.min === g.max ? `exatamente ${g.min}` : null}
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-control border border-dashed border-line p-3 text-sm">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={g.half}
                onChange={(e) => updateGroup(gi, { half: e.target.checked, halfFrom: e.target.checked ? g.halfFrom : null })}
                className="size-4 accent-brand"
              />
              Aceita meio a meio (2 sabores numa pizza, cobra o mais caro)
            </label>
            {g.half && groups.some((other, i) => i !== gi && other.options.length > 0) && (
              <label className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Vale a partir de</span>
                <Select
                  value={g.halfFrom ? `${g.halfFrom.group}:${g.halfFrom.option}` : ""}
                  onChange={(e) => {
                    const [group, option] = e.target.value.split(":").map(Number);
                    updateGroup(gi, { halfFrom: e.target.value ? { group, option } : null });
                  }}
                  className="h-10 w-auto min-w-52"
                >
                  <option value="">Todos os tamanhos</option>
                  {groups.map((other, ogi) =>
                    ogi === gi
                      ? null
                      : other.options.map((o, oi) =>
                          o.name.trim() ? (
                            <option key={`${ogi}:${oi}`} value={`${ogi}:${oi}`}>
                              {other.name || "Grupo"}: {o.name}
                            </option>
                          ) : null,
                        ),
                  )}
                </Select>
                <span className="text-faint">Vale para essa opção e as que vêm depois dela na lista.</span>
              </label>
            )}
          </div>

          <ul className="flex flex-col gap-2">
            {g.options.map((o, oi) => (
              // Cada campo numa caixa de largura própria.
              //
              // Os campos nascem com largura cheia, e uma classe de largura
              // posta por cima não vence isso: as três partes da opção
              // caíam uma embaixo da outra, e o "Tem" acabava longe do nome
              // a que pertencia. Com oito sabores de suco, eram vinte e
              // quatro linhas para rolar.
              <li key={oi} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <Input
                    value={o.name}
                    onChange={(e) => updateOption(gi, oi, { name: e.target.value })}
                    maxLength={60}
                    placeholder="Opção (ex.: Grande)"
                    aria-label="Nome da opção"
                    className={cn("h-11", !o.available && "text-faint")}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-28 shrink-0">
                    <MoneyInput
                      value={o.price}
                      onChange={(e) => updateOption(gi, oi, { price: e.target.value })}
                      aria-label="Valor a mais"
                      className="h-11"
                    />
                  </div>

                  {/* O mesmo interruptor que liga e desliga o prato no
                      cardápio, e o texto muda junto: desmarcado, o antigo
                      continuava escrito "Tem" -- a tela afirmava "Tem"
                      justamente quando não tinha. */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={o.available}
                    onClick={() => updateOption(gi, oi, { available: !o.available })}
                    aria-label={`${o.name || "Esta opção"}: ${o.available ? "tem" : "acabou"}`}
                    className={cn("inline-flex h-11 shrink-0 items-center gap-2 rounded-control text-sm font-bold", o.available ? "text-ink" : "text-faint")}
                  >
                    <span
                      className={cn(
                        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors",
                        o.available ? "border-success/60 bg-success/80" : "border-line-strong bg-surface-3",
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "absolute size-5 rounded-full bg-ink shadow transition-transform",
                          o.available ? "translate-x-[1.45rem]" : "translate-x-0.5",
                        )}
                      />
                    </span>
                    <span className="w-16 text-left">{o.available ? "Tem" : "Acabou"}</span>
                  </button>

                  <Button variant="ghost" size="sm" onClick={() => removeOption(gi, oi)} aria-label={`Remover a opção ${o.name || oi + 1}`}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div>
            <Button variant="secondary" size="sm" onClick={() => updateGroup(gi, { options: [...g.options, newOption()] })}>
              <Plus className="size-4" aria-hidden="true" />
              Adicionar opção
            </Button>
          </div>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => setGroups((gs) => [...gs, newGroup()])}>
          <Plus className="size-4" aria-hidden="true" />
          Novo grupo de opções
        </Button>
        {TEMPLATES.map((t) => (
          <Button key={t.label} variant="ghost" size="sm" onClick={() => setGroups((gs) => [...gs, t.group()])}>
            <Plus className="size-4" aria-hidden="true" />
            {t.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
