"use client";

import { CircleAlert, CircleCheck, Flame, PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, Search, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { LogoIcon } from "@/components/brand/logo";
import { iconeDaSecao } from "@/components/site/icone-da-secao";
import { Button } from "@/components/ui/button";
import {
  acceptsAddons,
  addonProblems,
  addonsPrice,
  addonsText,
  MAX_POR_ADDON,
  type Addon,
  type AddonPick,
} from "@/lib/addons";
import { combina, normalizar, palavrasDaBusca } from "@/lib/busca";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";
import { LIMITE_DOS_MAIS_PEDIDOS } from "@/lib/mais-pedidos";
import {
  effectiveMax,
  halfAllowed,
  halfFromLabel,
  hasPricedOptions,
  optionsPrice,
  optionsText,
  selectionProblems,
  startingPrice,
  trimSelection,
  type OptionData,
  type OptionGroupData,
} from "@/lib/options";
import {
  cheapestFlavor,
  flavorPrice,
  pizzaSizes,
  flavorSlots,
  flavorsByCategory,
  flavorsText,
  pizzaPrice,
  pizzaProblems,
  type PizzaFlavor,
} from "@/lib/pizza";

import { addToCart, cartCount, cartSubtotal, useCart, type CartItem, type CartRestaurant } from "./cart-store";
import { DestaquesPassando, type BannerDestaque } from "./destaques-passando";
import { useDigitando } from "./digitando";
import { QuantityStepper } from "./quantity-stepper";
import { useUltimoPedido } from "./ultimo-pedido";

/**
 * As abas de seção do cardápio: texto com uma linha embaixo da que está na
 * vez, no lugar das pílulas de fundo cheio.
 *
 * Duas razões, além do gosto. A fileira cabe mais seção na mesma tela,
 * porque some o preenchimento lateral de cada pílula -- e essa fileira é
 * como a pessoa navega o cardápio. E some um problema antigo: a pílula na
 * vez ficava laranja cheia, igual à de Destaques, que por isso teve de ser
 * apagada para não parecer que duas estavam ativas ao mesmo tempo. Uma
 * linha de 3px não disputa com nada.
 */
const ABA =
  "flex h-11 shrink-0 items-center gap-1.5 border-b-[3px] text-sm whitespace-nowrap transition-colors";
const ABA_NA_VEZ = "border-brand font-extrabold text-brand";
const ABA_PARADA = "border-transparent font-bold text-muted hover:text-ink";

/**
 * O título de cada seção do cardápio. 18px: com 20 ("Caldos", "Saladas")
 * ele ficava do tamanho do nome do restaurante, e a página parecia ter
 * dez títulos principais.
 */
const TITULO_DA_SECAO = "flex items-center gap-1.5 text-lg leading-tight font-extrabold";


export type MenuProduct = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  priceCents: number;
  promoPriceCents: number | null;
  available: boolean;
  /** fixado pelo dono na seção "Mais pedidos" */
  featured: boolean;
  /** a ordem dos fixados em "Mais pedidos", escolhida pelo dono */
  featuredOrder?: number | null;
  /** pizza montada: quantos sabores o cliente escolhe */
  pizzaFlavors?: number | null;
  /** este prato aceita os acompanhamentos do cardápio somados por cima */
  allowAddons?: boolean | null;
  optionGroups: OptionGroupData[];
};

export type MenuCategory = { id: string; name: string; description: string | null; products: MenuProduct[] };

const unitPrice = (p: MenuProduct) => p.promoPriceCents ?? p.priceCents;
/** preço do cardápio: o menor possível — com opções, ou com o sabor mais barato */
/**
 * Os tamanhos que esta pizza montada oferece. O dono pode desligar um
 * tamanho num montador -- a brotinho não sai de dois sabores --, e aí ele
 * some da escolha e do "a partir de". Sem grupo de tamanhos, null.
 */
const tamanhosDaPizza = (p: MenuProduct) =>
  flavorSlots(p) && p.optionGroups[0] ? p.optionGroups[0].options.filter((o) => o.available).map((o) => o.name) : null;

const listPrice = (p: MenuProduct, flavors: PizzaFlavor[]) => {
  if (!flavorSlots(p)) return startingPrice(unitPrice(p), p.optionGroups);
  const tamanhos = tamanhosDaPizza(p);
  if (!tamanhos?.length) return cheapestFlavor(flavors);
  const precos = tamanhos.map((t) => cheapestFlavor(flavors, t)).filter((c) => c > 0);
  return precos.length ? Math.min(...precos) : cheapestFlavor(flavors);
};

function Price({ p, flavors, className }: { p: MenuProduct; flavors: PizzaFlavor[]; className?: string }) {
  const from = hasPricedOptions(p.optionGroups) || !!flavorSlots(p);
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      {from && <span className="text-[0.8em] font-semibold text-muted">a partir de</span>}
      <span className={cn("font-extrabold", !!p.promoPriceCents && "text-brand")}>{formatCents(listPrice(p, flavors))}</span>
      {!!p.promoPriceCents && !from && <s className="text-[0.8em] text-faint">{formatCents(p.priceCents)}</s>}
    </span>
  );
}

/** o selo dos pratos que mais saíram no mês, por cima da foto */
function SeloMaisPedido({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[0.68rem] font-extrabold text-brand-ink shadow-sm",
        className,
      )}
    >
      <Flame className="size-3" aria-hidden="true" />
      Mais pedido
    </span>
  );
}

/**
 * Monta de novo um item do último pedido, com o cardápio de hoje.
 *
 * O preço é o de agora, e não o guardado. Volta null quando o item não dá
 * mais para pedir do mesmo jeito: o prato, uma opção, um sabor ou um
 * acompanhamento saiu do cardápio ou esgotou. Esse item fica de fora, e o
 * resto do pedido vai.
 */
function remontarItem(
  item: CartItem,
  p: MenuProduct | undefined,
  sabores: PizzaFlavor[],
  acompanhamentos: Addon[],
): Omit<CartItem, "key"> | null {
  if (!p || !p.available) return null;
  const groups = p.optionGroups;
  const selected = item.optionIds ?? [];
  const flavorIds = item.flavorIds ?? [];
  const addonPicks = item.addons ?? [];

  // o que sumiu do cardápio não aparece nas regras abaixo: confere antes
  const opcoes = new Set(groups.flatMap((g) => g.options.map((o) => o.id)));
  if (selected.some((id) => !opcoes.has(id))) return null;
  if (flavorIds.some((id) => !sabores.some((f) => f.id === id))) return null;
  const addonsDoPrato = acceptsAddons(p) ? acompanhamentos : [];
  if (addonPicks.some((a) => !addonsDoPrato.some((x) => x.id === a.productId))) return null;

  const slots = flavorSlots(p);
  const sizeName = slots ? (groups[0]?.options.find((o) => selected.includes(o.id))?.name ?? null) : null;
  const problemas = [
    ...(slots ? pizzaProblems(sabores, flavorIds, slots, sizeName) : []),
    ...selectionProblems(groups, selected),
    ...addonProblems(addonsDoPrato, addonPicks),
  ];
  if (problemas.length > 0) return null;

  return {
    productId: p.id,
    name: p.name,
    unitPriceCents:
      (slots ? pizzaPrice(sabores, flavorIds, sizeName) : unitPrice(p)) +
      optionsPrice(groups, selected) +
      addonsPrice(addonsDoPrato, addonPicks),
    quantity: item.quantity,
    notes: item.notes ?? "",
    imageUrl: p.imageUrl,
    optionIds: selected,
    flavorIds,
    addons: addonPicks,
    optionsText:
      [slots ? flavorsText(sabores, flavorIds, slots) : null, optionsText(groups, selected), addonsText(addonsDoPrato, addonPicks)]
        .filter(Boolean)
        .join(" · ") || null,
  };
}

/** grupo de opções na janela do produto: escolha única vira "bolinha", múltipla vira "quadradinho" */
function OptionGroupPicker({
  group,
  groups,
  selected,
  onToggle,
  esconderDesligadas = false,
}: {
  group: OptionGroupData;
  groups: OptionGroupData[];
  selected: string[];
  onToggle: (group: OptionGroupData, option: OptionData) => void;
  /**
   * Opção desligada some, em vez de aparecer como "(acabou)". É o tamanho
   * do montador de pizza: desligado ali quer dizer "não sai com tantos
   * sabores", e não que acabou.
   */
  esconderDesligadas?: boolean;
}) {
  const max = effectiveMax(group, groups, selected);
  const half = halfAllowed(group, groups, selected);
  const halfFrom = group.halfHalf && !half ? halfFromLabel(group, groups) : null;
  const single = max === 1;
  const count = group.options.filter((o) => selected.includes(o.id)).length;
  const falta = group.minSelect > 0 && count < group.minSelect;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 flex w-full items-center justify-between gap-3">
        <span className="font-extrabold">{group.name}</span>
        {/* O selo diz em que pé está, não só qual é a regra.

            Antes ele era laranja enquanto faltava e cinza depois --
            cinza também para o grupo opcional em que ninguém tocou. Com
            três ou quatro grupos numa pizza, o cliente não tinha como
            ver de relance o que já estava resolvido. Agora o grupo
            obrigatório que já foi atendido fica verde, e só isso. */}
        <span
          className={cn(
            "flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
            falta
              ? "bg-brand-soft text-brand"
              : group.minSelect > 0
                ? "bg-success/12 text-success"
                : "bg-surface-2 text-muted",
          )}
        >
          {!falta && group.minSelect > 0 && <CircleCheck className="size-3.5" aria-hidden="true" />}
          {/* O selo diz o número quando há número a dizer.

              Era "Obrigatório · até 5" para um grupo que pede de 1 a 5
              e para um que pede 5 exatos -- a mesma frase para duas
              regras diferentes, e o cliente só descobria a diferença ao
              tentar fechar o pedido e ser barrado. */}
          {half
            ? "Obrigatório · meio a meio: até 2"
            : group.minSelect === 0
              ? max > 1
                ? `Opcional · até ${max}`
                : "Opcional"
              : !falta
                ? "Pronto"
                : group.minSelect === max
                  ? `Escolha ${max}`
                  : `Escolha de ${group.minSelect} a ${max}`}
        </span>
      </legend>
      {/* O que falta, dito AQUI e não lá embaixo.

          O recado ficava solto acima do botão Adicionar, longe do grupo
          que o causou: numa pizza com tamanho, sabor e borda, "Escolha o
          sabor da pizza" aparecia no rodapé e o cliente tinha de
          procurar onde. */}
      {falta && (
        <p className="-mt-1 flex items-center gap-1.5 text-sm font-bold text-brand">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {count === 0
            ? group.minSelect === 1
              ? "Escolha uma opção aqui."
              : `Escolha ${group.minSelect} opções aqui.`
            : `Faltam ${group.minSelect - count}.`}
        </p>
      )}
      {half && count < 2 && <p className="-mt-1 text-sm text-muted">Quer meio a meio? Marque 2 sabores. Vale o preço do mais caro.</p>}
      {halfFrom && <p className="-mt-1 text-sm text-muted">Meio a meio a partir de {halfFrom}.</p>}
      {group.options
        .filter((o) => o.available || !esconderDesligadas)
        .map((o) => {
          const checked = selected.includes(o.id);
          return (
            <label
              key={o.id}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-control border px-4 py-2.5",
                !o.available && "cursor-not-allowed opacity-50",
                checked ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong",
              )}
            >
              <input
                type={single ? "radio" : "checkbox"}
                name={`opcao-${group.id}`}
                checked={checked}
                disabled={!o.available}
                onChange={() => onToggle(group, o)}
                onClick={() => single && checked && group.minSelect === 0 && onToggle(group, o)}
                className="size-4 shrink-0 accent-brand"
              />
              <span className="min-w-0 flex-1 font-semibold">
                {o.name}
                {!o.available && <span className="ml-1 text-sm font-normal text-faint">(acabou)</span>}
              </span>
              {o.priceCents > 0 && <span className="shrink-0 text-sm font-bold text-muted tabular-nums">+ {formatCents(o.priceCents)}</span>}
            </label>
          );
        })}
    </fieldset>
  );
}

/**
 * Escolha dos sabores da pizza. Os sabores vêm das categorias que o
 * restaurante marcou como catálogo (Pizzas especiais, Pizzas tradicionais),
 * e cada um mostra o que tem dentro e quanto custa — é o preço do mais caro
 * que vale para a pizza inteira.
 */
function FlavorPicker({
  flavors,
  slots,
  chosen,
  sizeName,
  onToggle,
}: {
  flavors: PizzaFlavor[];
  slots: number;
  chosen: string[];
  /** tamanho escolhido no montador; os preços mostrados são deste tamanho */
  sizeName: string | null;
  onToggle: (id: string) => void;
}) {
  const falta = slots - chosen.length;
  // com tamanhos no cardápio, o preço do sabor depende do tamanho escolhido
  const precisaTamanho = pizzaSizes(flavors).length > 0 && !sizeName;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-extrabold">{slots === 1 ? "Escolha o sabor" : `Escolha ${slots} sabores`}</span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", falta > 0 ? "bg-brand-soft text-brand" : "bg-surface-2 text-muted")}>
          {chosen.length} de {slots}
        </span>
      </div>
      {slots > 1 && <p className="-mt-3 text-sm text-muted">Pode misturar as categorias. O preço é o do sabor mais caro — sem somar nem dividir.</p>}
      {precisaTamanho && <p className="-mt-3 text-sm font-bold text-brand">Escolha o tamanho aí em cima para ver o preço de cada sabor.</p>}

      {flavorsByCategory(flavors).map((grupo) => (
        <fieldset key={grupo.id} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-extrabold tracking-wide text-muted uppercase">{grupo.name}</legend>
          {grupo.flavors.map((f) => {
            const checked = chosen.includes(f.id);
            const cheio = !checked && chosen.length >= slots;
            const preco = flavorPrice(f, sizeName);
            const indisponivel = precisaTamanho || !f.available || preco === null;
            return (
              <label
                key={f.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-control border px-4 py-3",
                  (indisponivel || cheio) && "cursor-not-allowed opacity-50",
                  checked ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong",
                )}
              >
                <input
                  type={slots === 1 ? "radio" : "checkbox"}
                  name="sabor-da-pizza"
                  checked={checked}
                  disabled={indisponivel || cheio}
                  onChange={() => onToggle(f.id)}
                  className="mt-1 size-4 shrink-0 accent-brand"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-bold">
                      {f.name}
                      {!f.available && <span className="ml-1 text-sm font-normal text-faint">(acabou)</span>}
                      {f.available && !precisaTamanho && preco === null && (
                        <span className="ml-1 text-sm font-normal text-faint">(não sai neste tamanho)</span>
                      )}
                    </span>
                    {preco !== null && <span className="text-sm font-bold text-muted tabular-nums">{formatCents(preco)}</span>}
                  </span>
                  {f.description && <span className="mt-0.5 block text-sm leading-snug text-muted">{f.description}</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}

/**
 * Acompanhamentos do prato: arroz, feijão, farofa, purê.
 *
 * No balcão do Papaléguas o pedido é "uma lasanha e dois arroz" -- e até
 * agora isso virava duas linhas soltas no sistema, com a cozinha sem saber
 * que era a mesma pessoa. Aqui o acompanhamento entra dentro da linha do
 * prato, com quantidade de cada um.
 *
 * Por isso a linha é só nome, preço e o – 0 + : ninguém no balcão quer ler
 * descrição de arroz. Quantidade zero é o mesmo que não querer, então um
 * toque no "+" já marca e já diz quantos -- não existe marcar primeiro e
 * contar depois.
 */
function AddonPicker({ addons, picks, onChange }: { addons: Addon[]; picks: AddonPick[]; onChange: (id: string, quantity: number) => void }) {
  const quanto = (id: string) => picks.find((p) => p.productId === id)?.quantity ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <span className="font-extrabold">Acompanhamentos</span>
      <p className="-mt-1 text-sm text-muted">Quantos você quiser, somados ao prato.</p>
      <ul className="flex flex-col gap-2">
        {addons.map((a) => {
          const quantidade = quanto(a.id);
          return (
            <li
              key={a.id}
              className={cn(
                "flex items-center gap-3 rounded-control border px-4 py-2",
                !a.available && "opacity-50",
                quantidade > 0 ? "border-brand bg-brand-soft" : "border-line bg-surface-2",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-bold">
                  {a.name}
                  {!a.available && <span className="ml-1 text-sm font-normal text-faint">(acabou)</span>}
                </span>
                <span className="text-sm text-muted tabular-nums">+ {formatCents(a.priceCents)}</span>
              </span>
              {a.available && (
                <QuantityStepper
                  value={quantidade}
                  onChange={(q) => onChange(a.id, q)}
                  min={0}
                  max={MAX_POR_ADDON}
                  size="sm"
                  label={a.name}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * O "+" no canto da foto.
 *
 * 28px, o mesmo tamanho das outras bolinhas do cardápio (endereço,
 * horários, aberto/fechado). Com 36px e um anel de 4px em volta ele
 * passava dos 44px e cobria um quarto da foto do prato num cartão de
 * meia tela. Não precisa ser alvo grande: quem recebe o toque é o cartão
 * inteiro, o "+" só diz que dá para pedir.
 */
function AddBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-7 place-items-center rounded-full bg-brand text-brand-ink shadow-md shadow-black/30 ring-2 ring-surface transition group-hover:bg-brand-hover group-active:scale-90",
        className,
      )}
      aria-hidden="true"
    >
      <Plus className="size-4" strokeWidth={2.8} />
    </span>
  );
}

// No celular cabem dois por linha com a foto em cima; da largura de tablet
// para cima volta a linha larga, com a foto ao lado do texto.
/**
 * As categorias numa coluna à esquerda, com foto -- e que sai e entra.
 *
 * A faixa de abas em cima é boa no celular, onde arrastar de lado é
 * natural. Numa tela de balcão não é: a pessoa está de pé, com o braço
 * esticado, e arrastar uma faixa para procurar "Bebidas" é pior do que
 * correr os olhos por uma lista parada.
 *
 * A foto de cada categoria é a primeira foto de produto dela. Não há campo
 * de capa de categoria no cardápio, e inventar um significaria o dono subir
 * mais uma imagem para cada categoria -- trabalho para ele e mais uma coisa
 * para esquecer. Assim a capa aparece sozinha e já parece com o que a
 * pessoa vai achar lá dentro.
 */
function GavetaDeCategorias({
  aberta,
  maisPedidos,
  categorias,
  ativa,
  aoEscolher,
}: {
  aberta: boolean;
  /** foto dos mais pedidos; undefined quando a seção não existe */
  maisPedidos?: string | null;
  categorias: { id: string; nome: string; foto: string | null }[];
  /** null antes de a rolagem decidir qual categoria está na vez */
  ativa: string | null;
  aoEscolher: (id: string) => void;
}) {
  if (categorias.length <= 1) return null;

  const itens = [
    ...(maisPedidos !== undefined ? [{ id: "mais-pedidos", nome: "Mais pedidos", foto: maisPedidos, estrela: true }] : []),
    ...categorias.map((c) => ({ ...c, estrela: false })),
  ];

  return (
    // a largura é que anima, não a posição: assim o cardápio ao lado cresce
    // junto, em vez de a gaveta passar por cima dele
    <aside
      aria-label="Categorias do cardápio"
      className={cn(
        "sticky top-0 shrink-0 self-start overflow-hidden transition-[width] duration-300 ease-out motion-reduce:transition-none",
        aberta ? "w-[6.5rem]" : "w-0",
      )}
    >
      <ul className="flex max-h-dvh flex-col gap-2 overflow-y-auto py-3 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {itens.map((c) => {
          const naVez = ativa === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => aoEscolher(c.id)}
                aria-current={naVez ? "true" : undefined}
                className={cn(
                  "flex w-[6rem] flex-col items-center gap-1.5 rounded-card border p-2 transition-colors",
                  naVez ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <span className="relative block aspect-square w-full overflow-hidden rounded-control bg-surface-2">
                  {c.foto ? (
                    <Image src={c.foto} alt="" width={192} height={192} className="h-full w-full object-cover" />
                  ) : (
                    <span className="grid size-full place-items-center">
                      {c.estrela ? <Flame className="size-6 fill-brand/25 text-brand" /> : <LogoIcon className="h-6 opacity-40" />}
                    </span>
                  )}
                </span>
                <span className={cn("line-clamp-2 text-center text-xs leading-tight font-bold", naVez ? "text-brand" : "text-muted")}>
                  {c.nome}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function ProductRow({
  p,
  flavors,
  onOpen,
  empilhado = false,
  maisPedido = false,
  className,
  naVitrine = false,
}: {
  p: MenuProduct;
  flavors: PizzaFlavor[];
  onOpen: (p: MenuProduct) => void;
  /** foto em cima do texto em qualquer largura; é o cartão do totem */
  empilhado?: boolean;
  /** um dos pratos que mais saíram no mês */
  maisPedido?: boolean;
  /** o que a fileira de "Mais pedidos" acrescenta: largura fixa e encaixe no arrasto */
  className?: string;
  /**
   * Já estamos dentro da seção "Mais pedidos".
   *
   * O selo "Mais pedido" existe para marcar o prato no meio da lista.
   * Dentro da seção que tem esse nome, ele vira enfeite repetido em todo
   * cartão.
   */
  naVitrine?: boolean;
}) {
  return (
    // content-visibility: o navegador não gasta desenho com o cartão que
    // está fora da tela. Num cardápio de 130 itens isso é a diferença entre
    // a rolagem lisa e a travada no celular simples. O "auto" do
    // contain-intrinsic-size faz ele lembrar a altura de verdade depois do
    // primeiro desenho, então a barra de rolagem não pula.
    <li className={cn("flex [content-visibility:auto] [contain-intrinsic-size:auto_13rem]", className)}>
      <button
        type="button"
        onClick={() => onOpen(p)}
        aria-label={`${p.name}, ${hasPricedOptions(p.optionGroups) || flavorSlots(p) ? "a partir de " : ""}${formatCents(listPrice(p, flavors))}${p.available ? "" : ", esgotado"}`}
        className={cn(
          "group flex w-full flex-col items-stretch gap-2.5 rounded-card border border-line bg-surface p-3 text-left transition hover:border-line-strong active:scale-[0.99]",
          !empilhado && "sm:flex-row sm:gap-3",
        )}
      >
        <span className={cn("order-2 flex min-w-0 flex-1 flex-col", !empilhado && "sm:order-1", !p.available && "opacity-55")}>
          <span className="text-[0.95rem] leading-snug font-extrabold sm:text-base">{p.name}</span>
          {/* Na vitrine a descrição é de uma linha só.
              
              Duas linhas somavam 34px a cada cartão, e eram esses 34px
              que empurravam o preço para debaixo da barra de baixo em
              quem abria o link num celular pequeno. Ali quem vende é a
              foto e o nome; a descrição inteira está a um toque, no
              cartão do prato. Na lista do cardápio continuam as duas. */}
          {p.description && (
            <span
              className={cn(
                "mt-1 text-[0.78rem] leading-snug text-muted sm:text-[0.82rem]",
                empilhado ? "truncate" : "line-clamp-2",
              )}
            >
              {p.description}
            </span>
          )}
          <span className="mt-auto pt-2">
            {p.available ? <Price p={p} flavors={flavors} /> : <span className="text-sm font-bold text-faint">Esgotado</span>}
          </span>
        </span>
        <span
          className={cn(
            "relative order-1 block aspect-[4/3] w-full shrink-0",
            !empilhado && "sm:order-2 sm:aspect-auto sm:size-28",
          )}
        >
          {p.imageUrl ? (
            // A foto fica num quadrado de 112px no computador e em meia
            // tela no celular, mas o arquivo guardado tem 800px de lado.
            // Pedindo o tamanho de uso, a mesma lista deixa de baixar
            // alguns megabytes num cardápio grande.
            //
            // Com medida fixa, e não "fill" com "sizes": o segundo faz o
            // Next escrever a lista inteira de larguras possíveis em cada
            // foto, e em 130 fotos isso sozinho engordou o HTML em 260 KB
            // -- a página demorava mais para chegar do que economizava em
            // imagem. Assim a lista tem duas entradas, 192 e 384.
            // Empilhado, o cartão é bem mais largo (meia tela de tablet),
            // então pede uma foto maior: com 192 a lista do totem ficaria
            // borrada em tela retina.
            <Image
              src={p.imageUrl}
              alt=""
              width={empilhado ? 384 : 192}
              height={empilhado ? 288 : 144}
              // Por cima da moldura (absolute), e não dentro dela: no fluxo,
              // a foto empurrava a moldura para a proporção do arquivo. Uma
              // foto em pé deixava o cartão 60% mais alto que o vizinho, e
              // a vitrine parecia ter cada prato de um tamanho. Assim quem
              // manda é o 4:3 da moldura, e a foto só preenche.
              className={cn("absolute inset-0 size-full rounded-control object-cover", !p.available && "grayscale")}
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center rounded-control bg-surface-2">
              <LogoIcon className="h-8 opacity-40" />
            </span>
          )}
          {/* dentro da seção "Mais pedidos" o selo seria o título repetido em todo cartão */}
          {maisPedido && p.available && !naVitrine && <SeloMaisPedido className="absolute top-1.5 left-1.5" />}
          {p.available ? (
            <AddBadge className="absolute right-1.5 bottom-1.5 sm:-right-1 sm:-bottom-1" />
          ) : (
            <span className="absolute inset-0 grid place-items-center rounded-control bg-bg/55 text-xs font-extrabold text-ink">Esgotado</span>
          )}
        </span>
      </button>
    </li>
  );
}

export function RestaurantMenu({
  restaurant,
  categories,
  pizzaFlavors = [],
  addons = [],
  canOrder,
  closedMessage,
  carrinhoHref = "/carrinho",
  // 4.5rem é a altura da barra de baixo do site: a barra do carrinho pousa
  // em cima dela. Mudou junto com ela, de 3.5rem, em 11/12/2026.
  barraDoCarrinho = "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
  barraSempreVisivel = false,
  duasColunas = false,
  categoriasNaLateral = false,
  maisPedidos = [],
  maisVendidos = [],
  banners = [],
  pedirDeNovo = false,
  avisoDeFechado = false,
}: {
  restaurant: CartRestaurant;
  categories: MenuCategory[];
  /** sabores de pizza do restaurante, de todas as categorias de sabor */
  pizzaFlavors?: PizzaFlavor[];
  /**
   * Catálogo de acompanhamentos do restaurante -- os produtos das seções
   * marcadas como acompanhamento. Eles continuam à venda sozinhos na seção
   * deles; esta lista é a mesma seção servindo de opção dentro dos pratos
   * que a aceitam.
   */
  addons?: Addon[];
  /** fechado ou em prévia: dá para ver, não para pedir */
  canOrder: boolean;
  closedMessage: string | null;
  /**
   * Para onde a barra do carrinho leva. O padrão é a página /carrinho do
   * site; no totem é a tela de fechar o pedido do balcão. O cardápio em si
   * é o mesmo nos dois -- é essa a ideia.
   */
  carrinhoHref?: string;
  /**
   * Onde a barra do carrinho fica no celular. O padrão deixa espaço para a
   * barra de navegação do site; no totem, que não tem essa barra, ela desce
   * até embaixo.
   */
  barraDoCarrinho?: string;
  /**
   * Mantém a barra do carrinho visível também em tela grande. No site ela
   * some a partir de "lg" porque o carrinho vira coluna da direita; no
   * totem essa coluna não existe, e num monitor grande o cliente ficava sem
   * nenhum jeito de chegar ao pedido.
   */
  barraSempreVisivel?: boolean;
  /**
   * Duas colunas em qualquer largura, com a foto em cima do texto.
   *
   * É o totem. No site a lista faz o contrário -- dois cartõezinhos no
   * celular e linha larga do tablet para cima --, e ali isso é certo: a
   * pessoa está sentada, com tempo. No balcão ela está de pé, muitas vezes
   * com gente atrás, e o que ajuda é enxergar mais item por tela sem rolar.
   */
  duasColunas?: boolean;
  /**
   * Categorias numa coluna à esquerda, com foto, em vez da faixa de abas
   * em cima -- e essa coluna abre e fecha como gaveta.
   *
   * É o totem. Numa tela de balcão a faixa horizontal obriga a arrastar
   * para encontrar categoria, e arrastar de pé, com o dedo, é pior do que
   * ler uma lista parada. Fechada, a gaveta devolve a largura inteira ao
   * cardápio.
   */
  categoriasNaLateral?: boolean;
  /** ids dos pratos que mais saíram no mês: ganham o selo "Mais pedido" */
  maisPedidos?: string[];
  /**
   * Os mais vendidos do mês, na ordem das vendas: são eles que enchem a
   * seção "Mais pedidos", depois dos pratos que o dono fixou.
   */
  maisVendidos?: string[];
  /** os banners da seção Destaques; vazio, a seção não existe */
  banners?: BannerDestaque[];
  /**
   * O cartão "Pedir de novo" no topo, com o último pedido deste celular.
   * Só no cardápio do link: no totem o aparelho é de todo mundo, e o último
   * pedido é de outro cliente.
   */
  pedirDeNovo?: boolean;
  /**
   * A faixa "O restaurante está fechado agora..." acima do cardápio.
   * Só no totem: no site o selo "Fechado · abre às..." do perfil já diz
   * isso, e a faixa repetia a mesma coisa logo abaixo. A mensagem continua
   * aparecendo no prato, na hora de tentar pedir.
   */
  avisoDeFechado?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [product, setProduct] = useState<MenuProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  /**
   * A foto em tamanho grande, só quando alguém pede.
   *
   * Ela deixou de abrir a ficha ocupando quase metade da tela (ver o
   * cabeçalho compacto lá embaixo). Quem quiser olhar de perto toca na
   * miniatura, e aí sim ela ocupa o que precisar -- sobre o conteúdo, e
   * não no lugar dele.
   */
  const [fotoAberta, setFotoAberta] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [flavorIds, setFlavorIds] = useState<string[]>([]);
  const [addonPicks, setAddonPicks] = useState<AddonPick[]>([]);
  const [conflict, setConflict] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // a gaveta nasce aberta: no balcão as categorias são a navegação, e
  // esconder a navegação atrás de um toque é cobrar um toque a mais de
  // quem está de pé com gente atrás
  const [gavetaAberta, setGavetaAberta] = useState(true);
  const cart = useCart();
  const teclado = useDigitando();
  const buscaRef = useRef<HTMLInputElement>(null);

  /**
   * A busca mora atrás de uma lupa, e não numa barra sempre à mostra.
   *
   * A barra fixa custava uma linha inteira da primeira tela para uma
   * coisa que a maioria não usa: quem abre o link de um restaurante
   * pequeno rola o cardápio, não procura pelo nome. Agora ela é a
   * primeira aba da fila -- do tamanho de um ícone -- e abre o campo
   * quando alguém toca.
   *
   * No totem fica como era: lá o cardápio é longo, o aparelho é de
   * balcão e a pessoa está de pé, procurando um prato específico.
   */
  const [buscaAberta, setBuscaAberta] = useState(false);

  const abrirBusca = () => {
    setBuscaAberta(true);
    // o foco depois da pintura, senão o campo ainda não existe
    requestAnimationFrame(() => buscaRef.current?.focus());
  };

  const fecharBusca = () => {
    setQuery("");
    setBuscaAberta(false);
  };

  // Onde cada prato é procurado, em dois níveis. Primeiro o nome. Se
  // nenhum nome tiver tudo o que foi digitado, vale o texto completo:
  // descrição, a seção ("bebidas" traz as bebidas) e, no montador de
  // pizza, os sabores ("calabresa" traz a pizza). Sem os dois níveis,
  // "x salada" trazia todo sanduíche com salada na descrição. Montado uma
  // vez, e não a cada letra.
  const textos = useMemo(() => {
    const sabores = pizzaFlavors.map((f) => f.name).join(" ");
    const mapa = new Map<string, { nome: string; completo: string }>();
    for (const c of categories) {
      for (const p of c.products) {
        mapa.set(p.id, {
          nome: normalizar(p.name),
          completo: normalizar(`${p.name} ${p.description ?? ""} ${c.name} ${flavorSlots(p) ? sabores : ""}`),
        });
      }
    }
    return mapa;
  }, [categories, pizzaFlavors]);
  const palavras = useMemo(() => palavrasDaBusca(query), [query]);
  const buscando = palavras.length > 0;
  const visible = useMemo(() => {
    if (!buscando) return categories.filter((c) => c.products.length > 0);
    const peloNome = categories.some((c) => c.products.some((p) => combina(textos.get(p.id)?.nome ?? "", palavras)));
    const campo = peloNome ? "nome" : "completo";
    return categories
      .map((c) => ({ ...c, products: c.products.filter((p) => combina(textos.get(p.id)?.[campo] ?? "", palavras)) }))
      .filter((c) => c.products.length > 0);
  }, [categories, textos, palavras, buscando]);
  const totalAchado = visible.reduce((soma, c) => soma + c.products.length, 0);
  // as abas de seção só existem com mais de uma seção, fora do totem e fora
  // da busca; a barra de cima muda de acabamento quando elas aparecem
  const abasVisiveis = visible.length > 1 && !categoriasNaLateral && !buscando;
  // A seção "Mais pedidos".
  //
  // Quem escolhe é o sistema, pelas vendas do mês. O dono não marca mais
  // prato por prato; ele só fixa algum que queira sempre ali -- a
  // novidade que ainda não vendeu, o prato da casa --, e os fixados vêm
  // primeiro, na ordem dele. Os vendidos completam até oito.
  //
  // Esgotado fica de fora: aqui é vitrine, e vitrine de prato que não dá
  // para pedir é propaganda do que não tem.
  const vitrine = useMemo(() => {
    if (buscando) return [];
    const todos = categories.flatMap((c) => c.products);
    const fixados = todos
      .filter((p) => p.featured && p.available)
      .map((p, i) => ({ p, i }))
      .sort((a, b) => (a.p.featuredOrder ?? 0) - (b.p.featuredOrder ?? 0) || a.i - b.i)
      .map(({ p }) => p);
    const porId = new Map(todos.map((p) => [p.id, p]));
    const lista = [...fixados];
    for (const id of maisVendidos) {
      if (lista.length >= LIMITE_DOS_MAIS_PEDIDOS) break;
      const p = porId.get(id);
      if (p && p.available && !p.featured) lista.push(p);
    }
    return lista;
  }, [buscando, categories, maisVendidos]);
  // a seção Destaques some na busca, como as outras vitrines
  const destaques = buscando ? [] : banners;
  const topoRef = useRef<HTMLDivElement>(null);
  const chaveDaBusca = palavras.join(" ");
  const campeoes = useMemo(() => new Set(maisPedidos), [maisPedidos]);

  // "Pedir de novo": o último pedido deste celular, remontado com o
  // cardápio de hoje. O que acabou fica de fora e é contado, para avisar.
  const ultimo = useUltimoPedido(restaurant.id);
  const [trocarCarrinho, setTrocarCarrinho] = useState(false);
  const deNovo = useMemo(() => {
    if (!pedirDeNovo || !ultimo) return null;
    const porId = new Map(categories.flatMap((c) => c.products).map((p) => [p.id, p]));
    const linhas: Omit<CartItem, "key">[] = [];
    let faltaram = 0;
    for (const item of ultimo.itens) {
      const linha = remontarItem(item, porId.get(item.productId), pizzaFlavors, addons);
      if (linha) linhas.push(linha);
      else faltaram++;
    }
    if (linhas.length === 0) return null;
    const total = linhas.reduce((soma, l) => soma + l.unitPriceCents * l.quantity, 0);
    return { linhas, faltaram, total };
  }, [pedirDeNovo, ultimo, categories, pizzaFlavors, addons]);

  function pedirOutraVez(trocar: boolean) {
    if (!deNovo) return;
    for (const [i, linha] of deNovo.linhas.entries()) {
      // o carrinho de outro restaurante só é trocado depois de a pessoa dizer que sim
      if (addToCart(restaurant, linha, { replace: trocar && i === 0 }) === "conflict") {
        setTrocarCarrinho(true);
        return;
      }
    }
    setTrocarCarrinho(false);
    setToast("Seu último pedido");
  }

  // Rolou a tela com o teclado aberto: é sinal de que já digitou o que
  // queria e quer ver o resultado. O teclado fecha (a busca continua) e a
  // tela inteira fica para os pratos achados -- antes ele ficava aberto,
  // cobrindo metade da lista.
  useEffect(() => {
    const fecharTeclado = () => {
      if (document.activeElement === buscaRef.current) buscaRef.current?.blur();
    };
    window.addEventListener("touchmove", fecharTeclado, { passive: true });
    return () => window.removeEventListener("touchmove", fecharTeclado);
  }, []);

  // Buscou lá no meio do cardápio: a lista encolhe e o resultado fica lá
  // em cima, fora da tela -- a pessoa via um vazio e achava que não tinha
  // nada. Volta para o começo do cardápio, onde o resultado aparece.
  useEffect(() => {
    const topo = topoRef.current;
    if (!topo) return;
    const { top } = topo.getBoundingClientRect();
    // no computador o cabeçalho do site fica por cima do começo
    const cabecalho = window.innerWidth >= 1024 ? 76 : 0;
    if (top < cabecalho) window.scrollTo({ top: window.scrollY + top - cabecalho });
  }, [chaveDaBusca]);
  const mineInCart = cart.restaurant?.id === restaurant.id ? cart : null;
  const sectionKey = visible.map((c) => c.id).join(",");

  // aba ativa acompanha a rolagem do cardápio
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>("[data-menu-section]")];
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-130px 0px -55% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [sectionKey]);

  // a aba ativa fica visível na faixa de abas
  useEffect(() => {
    const bar = tabsRef.current;
    const tab = bar?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (bar && tab) bar.scrollTo({ left: tab.offsetLeft - bar.clientWidth / 2 + tab.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function open(p: MenuProduct) {
    setProduct(p);
    setQuantity(1);
    setNotes("");
    setSelected([]);
    setFlavorIds([]);
    setAddonPicks([]);
    setConflict(false);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  /**
   * A página de trás fica parada enquanto a folha está aberta.
   *
   * No iPhone o `showModal()` **não** segura a rolagem de trás -- é
   * conhecido do Safari e vale também no navegador de dentro do
   * WhatsApp, que é por onde quase todo cliente abre o cardápio. O que
   * acontecia: o dedo rolava a página por baixo, a barra do navegador
   * recolhia, a tela de referência mudava de tamanho no meio do caminho
   * e a folha ficava deslocada -- a barra do "Adicionar" subia e o
   * cardápio aparecia por baixo dela. Intermitente, porque dependia de
   * ter rolado.
   *
   * `position: fixed` no corpo, e não só `overflow: hidden`: no iOS o
   * `overflow` sozinho não segura. Guardar a altura rolada e devolvê-la
   * ao fechar é o que impede a página de saltar para o topo quando a
   * folha sai -- que seria trocar um incômodo por outro pior, porque o
   * cliente perderia o lugar no cardápio.
   */
  useEffect(() => {
    if (!product) return;
    const corpo = document.body;
    const rolado = window.scrollY;
    const antes = {
      position: corpo.style.position,
      top: corpo.style.top,
      left: corpo.style.left,
      right: corpo.style.right,
      width: corpo.style.width,
    };
    corpo.style.position = "fixed";
    corpo.style.top = `-${rolado}px`;
    corpo.style.left = "0";
    corpo.style.right = "0";
    corpo.style.width = "100%";
    return () => {
      Object.assign(corpo.style, antes);
      window.scrollTo(0, rolado);
    };
  }, [product]);

  const groups = product?.optionGroups ?? [];
  const slots = product ? flavorSlots(product) : null;
  // o prato aceita acompanhamento e o restaurante tem o que oferecer
  const addonsDoPrato = product && acceptsAddons(product) ? addons : [];
  // o tamanho vem do primeiro grupo de opções do montador (Tamanho)
  const sizeName = slots ? (groups[0]?.options.find((o) => selected.includes(o.id))?.name ?? null) : null;

  function toggleOption(group: OptionGroupData, option: OptionData) {
    setSelected((current) => {
      const inGroup = new Set(group.options.map((o) => o.id));
      const max = effectiveMax(group, groups, current);
      let next: string[];
      if (current.includes(option.id)) {
        // escolha única obrigatória: tocar na mesma não desmarca
        next = max === 1 && group.minSelect > 0 ? current : current.filter((id) => id !== option.id);
      } else if (max === 1) {
        next = [...current.filter((id) => !inGroup.has(id)), option.id];
      } else if (current.filter((id) => inGroup.has(id)).length >= max) {
        next = current;
      } else {
        next = [...current, option.id];
      }
      // trocou para um tamanho sem meio a meio: fica só o primeiro sabor
      return trimSelection(groups, next);
    });
  }

  function toggleFlavor(id: string) {
    if (!slots) return;
    setFlavorIds((atuais) => {
      if (atuais.includes(id)) return atuais.filter((f) => f !== id);
      if (slots === 1) return [id];
      return atuais.length >= slots ? atuais : [...atuais, id];
    });
  }

  function mudarAddon(id: string, quantity: number) {
    const q = Math.max(0, Math.min(MAX_POR_ADDON, quantity));
    setAddonPicks((atuais) => {
      const resto = atuais.filter((p) => p.productId !== id);
      // zero sai da lista: a linha do carrinho não carrega escolha vazia
      if (q === 0) return resto;
      return atuais.some((p) => p.productId === id)
        ? atuais.map((p) => (p.productId === id ? { ...p, quantity: q } : p))
        : [...resto, { productId: id, quantity: q }];
    });
  }

  const problems = product
    ? [
        ...(slots ? pizzaProblems(pizzaFlavors, flavorIds, slots, sizeName) : []),
        ...selectionProblems(groups, selected),
        ...addonProblems(addonsDoPrato, addonPicks),
      ]
    : [];
  // pizza: vale o sabor mais caro; o resto das opcoes continua somando
  const itemPrice = product
    ? (slots ? pizzaPrice(pizzaFlavors, flavorIds, sizeName) : unitPrice(product)) +
      optionsPrice(groups, selected) +
      addonsPrice(addonsDoPrato, addonPicks)
    : 0;

  function add(replace = false) {
    if (!product || problems.length > 0) return;
    const result = addToCart(
      restaurant,
      {
        productId: product.id,
        name: product.name,
        unitPriceCents: itemPrice,
        quantity,
        notes,
        imageUrl: product.imageUrl,
        optionIds: selected,
        flavorIds,
        addons: addonPicks,
        optionsText:
          [
            slots ? flavorsText(pizzaFlavors, flavorIds, slots) : null,
            optionsText(groups, selected),
            addonsText(addonsDoPrato, addonPicks),
          ]
            .filter(Boolean)
            .join(" · ") || null,
      },
      { replace },
    );
    if (result === "conflict") {
      setConflict(true);
      return;
    }
    setToast(`${quantity}x ${product.name}`);
    close();
  }

  const miolo = (
    <>
      {/* Os destaques ficam ACIMA da barra de abas, e não abaixo.
          
          A barra é a fronteira: acima dela é o restaurante (capa, logo,
          nome, entrega), abaixo é o cardápio dividido em seções. O
          banner não é seção -- não tem aba nem título -- e embaixo
          ficava encostado no "Mais pedidos" como se fosse parte dele,
          um órfão no meio da navegação. Aqui em cima ele é o que é: a
          vitrine do restaurante.
          
          E a barra é grudenta: com o banner acima, ele sobe e sai do
          caminho quando o cliente rola, que é o certo para uma
          promoção. Some na busca, como as outras vitrines.
          
          A altura não muda: é a mesma coisa na tela, só a ordem de dois
          blocos trocada. */}
      {destaques.length > 0 && !buscando && (
        <section id="destaques" className="mt-2">
          <h2 className="sr-only">Destaques</h2>
          <DestaquesPassando banners={destaques} />
        </section>
      )}

      {/* Busca e abas de categoria, grudadas no topo ao rolar.

          Fundo sólido, não translúcido: o cartão de produto que desliza
          por baixo aparecia borrado atrás da busca, e o que se via era um
          cartão cortado no meio com um rastro laranja em cima -- parecia
          defeito de tela, não efeito. */}
      {/* marca o começo do cardápio, para a busca voltar até aqui */}
      <div ref={topoRef} aria-hidden="true" />
      {/* No site a busca fica fina e mais perto dos selos de entrega e
          retirada, para o cardápio subir na primeira tela. No totem ela segue
          alta, alinhada ao botão da gaveta e fácil de tocar de pé. */}
      <div
        className={cn(
          // O respiro de cima é pequeno: ele existe para a barra não
          // encostar no topo quando gruda ao rolar, e no celular cada
          // pixel aqui empurra o cardápio para baixo. Era pt-3 e, com o
          // banner logo acima, virava uma faixa branca no meio da
          // primeira tela.
          "sticky top-0 z-20 -mx-4 bg-bg px-4 pt-1.5 lg:top-[4.75rem] lg:mx-0 lg:px-0 lg:pt-3",
          // com abas, a linha de base delas já fecha a barra; sem abas, a
          // barra precisa da sua própria borda para não boiar sobre a lista
          abasVisiveis ? "pb-0" : "border-b border-line pb-3",
          categoriasNaLateral ? "mt-4" : "mt-1",
        )}
      >
        {(categoriasNaLateral || buscaAberta || buscando) && (
        <div className={cn(categoriasNaLateral ? "flex items-center gap-2" : "pb-3")}>
        {categoriasNaLateral && visible.length > 1 && (
          <button
            type="button"
            onClick={() => setGavetaAberta((a) => !a)}
            aria-expanded={gavetaAberta}
            aria-label={gavetaAberta ? "Fechar as categorias" : "Abrir as categorias"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 text-muted transition-colors hover:text-ink"
          >
            {gavetaAberta ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
          </button>
        )}
        <label className="relative block w-full">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            ref={buscaRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no cardápio"
            aria-label="Buscar no cardápio"
            className={cn(
              "w-full rounded-2xl border border-line bg-surface-2 pl-10 text-base text-ink placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/30 focus:outline-none",
              // o X do próprio navegador sai: o nosso fecha a busca
              // inteira, o dele só limpava o texto -- dois X colados
              // fazendo coisas diferentes
              "[&::-webkit-search-cancel-button]:hidden",
              categoriasNaLateral ? "h-11 pr-4" : "h-9 pr-10",
            )}
          />
          {/* O X fecha a busca e devolve as abas.
              Enquanto se digita as abas somem (a tela fica para o
              resultado), então sem este botão a lupa que abriu some
              junto e não sobra caminho de volta. */}
          {!categoriasNaLateral && (
            <button
              type="button"
              onClick={fecharBusca}
              aria-label="Fechar a busca"
              className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-surface-3 hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </label>
        </div>
        )}
        {/* buscando, as abas de categoria saem: a tela mostra só o resultado */}
        {abasVisiveis && (
          <nav
            ref={tabsRef}
            // A linha de base vem de dentro (inset shadow) e não de um
            // border-b: assim a barra de 3px da aba escolhida cobre a de
            // 1px em vez de ficar empilhada em cima dela, que desenhava
            // duas listras.
            className={cn(
              "-mx-4 flex gap-5 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--color-line)] [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden",
              // o respiro entre a busca e as abas só existe quando a
              // busca está aberta; fechada, não há de quem se afastar
              categoriasNaLateral || buscaAberta || buscando ? "mt-3" : "mt-0",
            )}
            aria-label="Categorias do cardápio"
          >
            {/* A aba especial tem o ícone laranja mesmo parada, ao
                contrário das outras: é o que diz que esta seção não é
                categoria do cardápio. Com a linha embaixo marcando a
                aba na vez, não há conflito de dois laranjas.

                **Destaques não tem aba**, e saiu em 27/11/2026 a pedido
                dele. A seção é a primeira coisa depois da barra: está
                à vista quando o cliente abre o link, e uma aba que leva
                para onde a pessoa já está é um clique que não faz nada.
                As outras levam para seções que estão lá embaixo. */}
            {/* A lupa é a primeira da fila, no lugar que era da
                estrela dos Destaques. Ela não leva a seção nenhuma --
                abre o campo de busca, que antes ocupava uma linha
                inteira da primeira tela. No totem não entra: lá a
                barra continua à mostra, porque o cardápio é longo e a
                pessoa está de pé procurando um prato. */}
            {!categoriasNaLateral && (
              <button
                type="button"
                onClick={abrirBusca}
                aria-label="Buscar no cardápio"
                aria-expanded={buscaAberta}
                className={cn(ABA, "px-0", buscaAberta ? ABA_NA_VEZ : ABA_PARADA)}
              >
                <Search className={cn("size-4", buscaAberta ? "text-brand" : "text-faint")} aria-hidden="true" />
              </button>
            )}
            {vitrine.length > 0 && (
              <button
                type="button"
                data-tab="mais-pedidos"
                onClick={() => jump("mais-pedidos")}
                className={cn(ABA, active === "mais-pedidos" ? ABA_NA_VEZ : ABA_PARADA)}
              >
                <Flame className="size-4 fill-brand/25 text-brand" aria-hidden="true" />
                Mais pedidos
              </button>
            )}
            {visible.map((c) => {
              const id = `cat-${c.id}`;
              const Icone = iconeDaSecao(c.name);
              return (
                <button
                  key={c.id}
                  type="button"
                  data-tab={id}
                  onClick={() => jump(id)}
                  aria-current={active === id ? "true" : undefined}
                  className={cn(ABA, active === id ? ABA_NA_VEZ : ABA_PARADA)}
                >
                  <Icone
                    className={cn("size-4", active === id ? "text-brand" : "text-faint")}
                    aria-hidden="true"
                  />
                  {c.name}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* O "Pedir de novo" ABAIXO da barra de abas, e não acima.

          Mudou em 01/12/2026, com uma referência que ele mandou. A
          regra da tela é a barra de abas como fronteira: acima dela é o
          restaurante (capa, logo, nome, entrega, vitrine), abaixo é o
          que se pede. "Pedir de novo" é pedido -- um toque e os itens
          caem no carrinho --, então o lugar dele é abaixo.

          E ele passa a ser a primeira coisa do cardápio, logo antes de
          "Mais pedidos": quem já pediu aqui encontra o seu de sempre
          antes de começar a procurar. */}
      {/* o último pedido deste celular, quando ainda não começou outro aqui */}
      {deNovo && canOrder && !buscando && !mineInCart?.items.length && (
        /* Uma faixa de uma linha, e não um cartão.

           O cartão de antes tinha título grande, a lista dos itens e um
           botão de largura inteira embaixo: três alturas para dizer "o
           de sempre?". No celular ele comia metade da primeira tela e
           empurrava o cardápio para baixo -- e quem abre o link veio ver
           comida, não um bloco laranja.

           Agora cabe tudo numa linha: o símbolo que já dizia "de novo",
           o que foi o pedido com o total junto, e o carrinho à direita
           no lugar da seta, que diz para onde o toque leva. A faixa
           inteira é o botão: alvo grande sem ocupar espaço grande. */
        <section className="mt-4">
          {trocarCarrinho ? (
            <div className="flex flex-col gap-2 rounded-card border border-brand/40 bg-brand-soft p-3">
              <p className="text-sm font-semibold">Seu carrinho tem itens de outro restaurante. Trocar pelo pedido anterior?</p>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => pedirOutraVez(true)}>
                  Trocar
                </Button>
                <Button variant="secondary" className="flex-1" onClick={() => setTrocarCarrinho(false)}>
                  Manter o carrinho
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => pedirOutraVez(false)}
              className="flex w-full items-center gap-3 rounded-card border border-brand/40 bg-brand-soft p-3 text-left transition-colors hover:bg-brand/15"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
                <RotateCcw className="size-3.5" aria-hidden="true" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold">Pedir de novo</span>
                {/* Os itens e o total na mesma linha, cortada no fim:
                    quem reconhece o próprio pedido reconhece pelo começo
                    ("1x Batata frita"), e o preço é o que decide o
                    toque -- por isso ele vem antes do corte, e não
                    depois da lista. */}
                <span className="block truncate text-xs text-muted">
                  <strong className="font-bold text-ink">{formatCents(deNovo.total)}</strong>
                  {" · "}
                  {deNovo.linhas.map((l) => `${l.quantity}x ${l.name}`).join(", ")}
                  {deNovo.faltaram > 0 &&
                    ` · ${deNovo.faltaram === 1 ? "1 item esgotou" : `${deNovo.faltaram} itens esgotaram`}`}
                </span>
              </span>

              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-brand-ink">
                <ShoppingBag className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          )}
        </section>
      )}

      {avisoDeFechado && closedMessage && (
        <p className="mt-4 rounded-card border border-line bg-surface-2 px-4 py-3 text-sm font-semibold text-muted">
          {closedMessage} Dá para ver o cardápio à vontade.
        </p>
      )}

      <div className="flex flex-col gap-8 pt-3">
        {vitrine.length > 0 && (
          <section id="mais-pedidos" data-menu-section className="scroll-mt-36 lg:scroll-mt-52">
            {/* Com título, ao contrário dos Destaques: logo depois da
                faixa de banners, uma fileira de pratos sem nome pareceria
                continuação dela, e "mais pedidos" é justamente o que faz o
                cliente confiar no prato. */}
            <h2 className={TITULO_DA_SECAO}>
              <Flame className="size-4 fill-brand/25 text-brand" aria-hidden="true" />
              Mais pedidos
            </h2>
            <ul className="-mx-4 mt-2 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
              {/* O mesmo cartão da lista, só com largura fixa e encaixe no
                  arrasto: a foto sai do mesmo tamanho da das categorias,
                  e nenhum cartão fica maior que o outro. */}
              {vitrine.map((p) => (
                <ProductRow
                  key={p.id}
                  p={p}
                  flavors={pizzaFlavors}
                  onOpen={open}
                  empilhado
                  maisPedido={campeoes.has(p.id)}
                  // A mesma largura da célula da lista, não um número
                  // parecido: a lista é uma grade de duas colunas com 12px
                  // entre elas, e aqui é a mesma conta. O sangramento de
                  // 16px da fileira não entra: ela o devolve como padding.
                  className="w-[calc((100%-0.75rem)/2)] shrink-0 snap-start sm:w-48"
                  naVitrine
                />
              ))}
            </ul>
          </section>
        )}

        {buscando && visible.length > 0 && (
          <div className="-mt-2 flex items-center justify-between gap-3 text-sm">
            <p className="text-muted">
              {totalAchado === 1 ? "1 resultado" : `${totalAchado} resultados`} para{" "}
              <span className="font-bold text-ink">“{query.trim()}”</span>
            </p>
            <button type="button" onClick={() => setQuery("")} className="shrink-0 font-bold text-brand hover:underline">
              Limpar
            </button>
          </div>
        )}

        {visible.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong px-4 py-10 text-center text-muted">
            <p>Nada encontrado para “{query.trim()}”.</p>
            <button type="button" onClick={() => setQuery("")} className="text-sm font-bold text-brand hover:underline">
              Ver o cardápio inteiro
            </button>
          </div>
        )}

        {visible.map((c) => (
          <section key={c.id} id={`cat-${c.id}`} data-menu-section className="scroll-mt-36 lg:scroll-mt-52">
            <h2 className={TITULO_DA_SECAO}>{c.name}</h2>
            {c.description && <p className="text-sm text-muted">{c.description}</p>}
            <ul className={cn("mt-3 grid grid-cols-2 gap-3", !duasColunas && "sm:grid-cols-1 2xl:grid-cols-2")}>
              {c.products.map((p) => (
                <ProductRow
                  key={p.id}
                  p={p}
                  flavors={pizzaFlavors}
                  onOpen={open}
                  empilhado={duasColunas}
                  maisPedido={campeoes.has(p.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );

  return (
    <>
      {categoriasNaLateral ? (
        <div className="flex gap-3">
          <GavetaDeCategorias
            aberta={gavetaAberta}
            maisPedidos={vitrine.length > 0 ? (vitrine.find((p) => p.imageUrl)?.imageUrl ?? null) : undefined}
            categorias={visible.map((c) => ({
              id: `cat-${c.id}`,
              nome: c.name,
              // a capa da categoria é a primeira foto de produto dela: sem
              // inventar campo novo no cardápio, e sempre parecida com o
              // que a pessoa vai achar lá dentro
              foto: c.products.find((p) => p.imageUrl)?.imageUrl ?? null,
            }))}
            ativa={active}
            aoEscolher={jump}
          />
          <div className="min-w-0 flex-1">{miolo}</div>
        </div>
      ) : (
        miolo
      )}

      {/* aviso rápido de item adicionado */}
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 transition-all duration-300",
          "bottom-[calc(8rem+env(safe-area-inset-bottom))] lg:bottom-8",
          toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
        )}
      >
        {toast && (
          <span className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-extrabold text-bg shadow-xl">
            <CircleCheck className="size-4 text-success" aria-hidden="true" />
            {toast} no carrinho
          </span>
        )}
      </div>

      {/* barra do carrinho no celular (a coluna da direita faz esse papel no computador) */}
      {/* com o teclado aberto ela subiria para o meio da tela: sai */}
      {mineInCart && mineInCart.items.length > 0 && !teclado && (
        <div className={cn("fixed inset-x-0 z-30 px-4 pb-3", !barraSempreVisivel && "lg:hidden", barraDoCarrinho)}>
          <Link
            href={carrinhoHref}
            className="mx-auto flex h-14 max-w-lg items-center justify-between gap-3 rounded-2xl bg-brand px-5 font-extrabold text-brand-ink shadow-xl shadow-black/50 transition active:scale-[0.98]"
          >
            <span className="flex items-center gap-2.5">
              <span className="relative">
                <ShoppingBag className="size-6" aria-hidden="true" />
                <span className="absolute -top-1.5 -right-2 grid h-5 min-w-5 place-items-center rounded-full bg-brand-ink px-1 text-[0.7rem] text-brand tabular-nums">
                  {cartCount(mineInCart)}
                </span>
              </span>
              Ver carrinho
            </span>
            <span className="tabular-nums">{formatCents(cartSubtotal(mineInCart))}</span>
          </Link>
        </div>
      )}

      <dialog
        ref={dialogRef}
        onClick={(e) => e.target === dialogRef.current && close()}
        onClose={() => { setProduct(null); setFotoAberta(false); }}
        className="mx-auto mt-auto mb-0 max-h-[94dvh] w-full max-w-lg overflow-hidden rounded-t-[1.75rem] bg-surface p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-[sheet-up_0.28s_ease-out] sm:my-auto sm:rounded-card"
        aria-label={product?.name ?? "Produto"}
      >
        {product && (
          <div className="relative flex max-h-[94dvh] flex-col">
            {/* O cabeçalho compacto.

                A foto abria a ficha em 4 por 3 na largura toda -- quase
                metade da tela de um celular -- e empurrava as escolhas
                para baixo da dobra. Numa pizza, que é onde mais se
                escolhe, o cliente abria a ficha e via foto.

                Agora ela é um quadradinho ao lado do nome, e quem quiser
                ver de perto toca nela. São uns 210 px devolvidos: o
                primeiro grupo aparece sem rolar.

                O bloco é fixo, e não rola junto: descendo uma lista de
                sabores dá para esquecer o que se está montando e por
                quanto. */}
            <div className="shrink-0 border-b border-line bg-surface">
              <span className="mx-auto mt-2.5 block h-1.5 w-12 rounded-full bg-line-strong sm:hidden" aria-hidden="true" />
              <div className="flex items-start gap-3 p-4 pt-3">
                {product.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setFotoAberta(true)}
                    className="relative size-22 shrink-0 overflow-hidden rounded-control border border-line bg-surface-2"
                    aria-label={`Ver a foto de ${product.name} em tamanho grande`}
                  >
                    <Image
                      src={product.imageUrl}
                      alt=""
                      width={240}
                      height={240}
                      sizes="88px"
                      className="size-full object-cover"
                    />
                    <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-black/55 text-white" aria-hidden="true">
                      <Search className="size-3" />
                    </span>
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl leading-tight font-extrabold">{product.name}</h3>
                  {product.description && <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">{product.description}</p>}
                  <Price p={product} flavors={pizzaFlavors} className="mt-1.5 text-base" />
                </div>
                <button
                  type="button"
                  onClick={close}
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-muted"
                  aria-label="Fechar"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              <div className="flex flex-col gap-4 p-5 pt-4">
                {product.available &&
                  groups.map((g, i) => (
                    <OptionGroupPicker
                      key={g.id}
                      group={g}
                      groups={groups}
                      selected={selected}
                      onToggle={toggleOption}
                      // no montador de pizza o primeiro grupo é o Tamanho
                      esconderDesligadas={!!slots && i === 0}
                    />
                  ))}
                {product.available && slots && (
                  <FlavorPicker flavors={pizzaFlavors} slots={slots} chosen={flavorIds} sizeName={sizeName} onToggle={toggleFlavor} />
                )}
                {product.available && addonsDoPrato.length > 0 && (
                  <AddonPicker addons={addonsDoPrato} picks={addonPicks} onChange={mudarAddon} />
                )}
                {canOrder && product.available && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-bold">Alguma observação?</span>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      maxLength={140}
                      rows={2}
                      placeholder="Ex.: sem cebola, ponto da carne..."
                      className="rounded-control border border-line bg-surface-2 px-4 py-3 text-base text-ink placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/30 focus:outline-none"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* ações fixas embaixo, sempre à mão do polegar */}
            <div className="border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {!canOrder || !product.available ? (
                <p className="rounded-control bg-surface-2 px-4 py-3 text-sm text-muted">
                  {!product.available ? "Este item acabou por hoje." : (closedMessage ?? "Não é possível pedir agora.")}
                </p>
              ) : conflict ? (
                <div className="flex flex-col gap-3 rounded-control border border-warning/40 bg-warning/10 p-4 text-sm">
                  <p>
                    Seu carrinho tem itens de <strong>{cart.restaurant?.name}</strong>. Cada pedido é de um restaurante só.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => add(true)}>
                      Começar um novo carrinho
                    </Button>
                    <Button size="sm" variant="ghost" onClick={close}>
                      Manter o outro
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {problems.length > 0 && <p className="text-center text-sm font-bold text-brand">{problems[0]}</p>}
                  <div className="flex items-center gap-3">
                    <QuantityStepper value={quantity} onChange={setQuantity} label={product.name} />
                    <Button size="lg" className="flex-1 justify-between rounded-2xl" onClick={() => add()} disabled={problems.length > 0}>
                      <span>Adicionar</span>
                      <span className="tabular-nums">{formatCents(itemPrice * quantity)}</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* A foto grande, por cima de tudo e só quando se pede.
                Toca em qualquer lugar para fechar: é o gesto que todo
                mundo já tenta primeiro numa foto aberta. */}
            {fotoAberta && product.imageUrl && (
              <button
                type="button"
                onClick={() => setFotoAberta(false)}
                className="absolute inset-0 z-10 grid place-items-center bg-black/85 p-4"
                aria-label="Fechar a foto"
              >
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  width={640}
                  height={640}
                  sizes="(min-width: 640px) 512px, 100vw"
                  className="max-h-full w-full rounded-card object-contain"
                />
              </button>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
