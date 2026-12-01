"use client";

import { Bike, ClipboardList, Clock, CreditCard, Map as MapIcon, MapPin, Phone, Pizza, Plus, QrCode, Store, Trash2 } from "lucide-react";
import { memo, useCallback, useState } from "react";

import { ImageField } from "@/components/panel/image-field";

import { AjusteDaCapa } from "./enquadrar-capa";
import { SectionForm, type SectionState } from "@/components/panel/section-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MoneyInput, centsToInput } from "@/components/ui/money-input";
import type { OpenMode, PixKeyType } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { formatCents, formatPhone } from "@/lib/format";
import { WEEKDAYS, type OpeningHourData } from "@/lib/opening-hours";
import { PIX_KEY_TYPES, formatPixKey, pixKeyTypeLabel } from "@/lib/pix";

import { saveAddress, saveContact, saveDelivery, saveDeliveryAreas, saveHours, saveInfo, savePayment, savePaymentMethods, savePizza } from "./actions";

export type RestaurantFormData = {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  capaEscala: number;
  capaFocoX: number;
  capaFocoY: number;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  openMode: OpenMode;
  hours: OpeningHourData[];
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFeeCents: number;
  minOrderCents: number;
  deliveryTimeMin: number | null;
  deliveryTimeMax: number | null;
  pixKey: string | null;
  pixKeyType: PixKeyType | null;
  pixHolderName: string | null;
  paymentInstructions: string | null;
  acceptsCard: boolean;
  acceptsCash: boolean;
  pizzaMaxFlavors: number;
  /** categorias do cardápio, para escolher quais são catálogo de sabores */
  menuCategories: { id: string; name: string; pizzaFlavors: boolean; products: number }[];
};

/** valor do campo: o que a pessoa digitou (se voltou com erro) ou o salvo */
const pick = (values: Record<string, string> | undefined, key: string, saved: string | null | undefined) =>
  values && key in values ? values[key] : (saved ?? "");

// ---- O que cada gaveta diz quando está fechada --------------------------
//
// Não é enfeite: é o que faz a tela inteira caber numa tela. Fechada, a
// linha responde "qual é a taxa de entrega", "atendo quantos bairros",
// "o Pix está lá" -- as perguntas que antes custavam rolar meia página.
// Quando falta algo que trava o restaurante (o WhatsApp, a chave Pix), é
// a falta que vai escrita, porque é a única coisa ali que importa.

/** junta os pedaços que existem, ignorando os vazios */
const emLinha = (...partes: (string | null | undefined | false)[]) =>
  partes.filter(Boolean).join(" · ");

const resumoInfo = (r: RestaurantFormData) => {
  const fotos = r.logoUrl && r.coverUrl ? "logo e capa" : r.logoUrl ? "falta a foto de capa" : r.coverUrl ? "falta o logo" : "sem fotos";
  return emLinha(r.name, fotos);
};

const resumoContato = (r: RestaurantFormData) =>
  r.whatsapp ? emLinha(formatPhone(r.whatsapp), r.instagram && `@${r.instagram}`) : "Falta o WhatsApp dos pedidos";

const resumoEndereco = (r: RestaurantFormData) => {
  if (!r.city) return "Falta o endereço";
  const rua = emLinha([r.street, r.number].filter(Boolean).join(", ") || null, r.neighborhood);
  return rua ? `${rua} — ${r.city}` : r.city;
};

const resumoHorario = (r: RestaurantFormData) => {
  if (r.openMode === "OPEN") return "Aberto agora, até você mudar";
  if (r.openMode === "CLOSED") return "Fechado agora, até você mudar";
  const abertos = r.hours.filter((h) => !h.closed);
  if (abertos.length === 0) return "Nenhum dia aberto";
  // todos no mesmo horário é o caso comum, e dá a linha mais curta
  const mesmo = abertos.every((h) => h.opensAt === abertos[0].opensAt && h.closesAt === abertos[0].closesAt);
  const dias = abertos.length === 7 ? "Todo dia" : `${abertos.length} dias`;
  return mesmo ? `${dias}, ${abertos[0].opensAt} às ${abertos[0].closesAt}` : `${dias}, horários diferentes`;
};

const resumoEntrega = (r: RestaurantFormData) => {
  if (!r.deliveryEnabled && !r.pickupEnabled) return "Não está recebendo pedido";
  const tempo = r.deliveryTimeMin && r.deliveryTimeMax ? `${r.deliveryTimeMin} a ${r.deliveryTimeMax} min` : null;
  const entrega = r.deliveryEnabled ? emLinha(`Entrega ${formatCents(r.deliveryFeeCents)}`, tempo) : null;
  return emLinha(entrega, r.pickupEnabled && (r.deliveryEnabled ? "retirada no local" : "Só retirada no local"));
};

const resumoBairros = (areas: AreaData[]) =>
  areas.length === 0
    ? "Entrega para qualquer endereço, taxa única"
    : `${areas.length} ${areas.length === 1 ? "bairro" : "bairros"}`;

// a chave em si, não o tipo dela: "Celular" não diz se é o número certo,
// e é justamente isso que se quer conferir de relance
const resumoPix = (r: RestaurantFormData) =>
  r.pixKey ? emLinha(formatPixKey(r.pixKeyType, r.pixKey), r.pixHolderName) : "Falta a chave Pix";

const resumoFormas = (r: RestaurantFormData) =>
  emLinha(r.acceptsCard && "Aceita cartão", r.acceptsCash && "Aceita dinheiro") || "Só Pix";

const resumoPizza = (r: RestaurantFormData) =>
  r.pizzaMaxFlavors === 0
    ? "Não trabalho com pizza"
    : emLinha(
        `Até ${r.pizzaMaxFlavors} ${r.pizzaMaxFlavors === 1 ? "sabor" : "sabores"}`,
        r.menuCategories.some((c) => c.pizzaFlavors) ? null : "falta marcar a categoria dos sabores",
      );

export function InfoSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm id="informacoes" icone={<Store />} tom="warning" title="Informações e fotos" resumo={resumoInfo(r)} action={saveInfo} restaurantId={r.id}>
      {(s) => (
        <>
          {/* duas colunas: de um lado quem é o restaurante (nome e logo),
              do outro a foto grande. Antes o nome ocupava a largura toda e
              as duas fotos se espremiam embaixo, cada uma de um tamanho. */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-5">
              <Field label="Nome do restaurante" htmlFor="name" error={s.fieldErrors?.name}>
                <Input id="name" name="name" required maxLength={80} defaultValue={pick(s.values, "name", r.name)} aria-invalid={!!s.fieldErrors?.name} />
              </Field>
              <ImageField name="logo" removeName="removeLogo" label="Logo" currentUrl={r.logoUrl} shape="round" maxSide={800} />
            </div>
            <div className="flex flex-col gap-3">
              <ImageField
                name="cover"
                removeName="removeCover"
                label="Foto de capa"
                currentUrl={r.coverUrl}
                hint="1600 x 460 pixels (7:2) preenche a faixa inteira."
              />
              {/* O ajuste fica fora do formulário de propósito: ele
                  grava sozinho ao soltar o controle, e passar pelo
                  Salvar faria cada arrasto regravar nome, descrição e
                  as duas fotos. */}
              <AjusteDaCapa
                // foto nova, ajuste novo: a `key` remonta o controle
                key={r.coverUrl ?? "sem-capa"}
                restaurantId={r.id}
                coverUrl={r.coverUrl}
                logoUrl={r.logoUrl}
                nome={r.name}
                inicial={{ escala: r.capaEscala, focoX: r.capaFocoX, focoY: r.capaFocoY }}
              />
            </div>
          </div>

          {/* A Lia lê isto para responder "vocês são o quê?", e o cardápio
              mostra embaixo do nome. Estava no banco desde sempre e não
              tinha campo em tela nenhuma: ninguém conseguia preencher. */}
          <Field label="Sobre o restaurante" htmlFor="description" error={s.fieldErrors?.description}>
            <Textarea
              id="description"
              name="description"
              maxLength={300}
              rows={2}
              placeholder="Ex.: Lanches, pizzas e porções. Entregamos em toda Presidente Figueiredo."
              defaultValue={pick(s.values, "description", r.description)}
            />
          </Field>
        </>
      )}
    </SectionForm>
  );
}

/**
 * Contato.
 *
 * Em cima fica o que o cliente realmente vê: o WhatsApp dos pedidos e o
 * Instagram, que o cardápio mostra. O telefone fixo e o e-mail saíram da
 * primeira vista em 16/11/2026 -- o fixo só aparece quando a Lia recita
 * os contatos, e o e-mail do restaurante não vai a lugar nenhum hoje:
 * nem ao cardápio, nem à Lia. Continuam ali embaixo, a um clique, porque
 * escondê-los não é apagá-los: quem já preencheu continua enxergando e
 * mudando, e o campo segue indo junto no envio.
 */
export function ContactSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm
      id="contato" icone={<Phone />} tom="agua"
      title="Contato"
      resumo={resumoContato(r)}
      action={saveContact}
      restaurantId={r.id}
    >
      {(s) => (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
            <Field label="WhatsApp dos pedidos" htmlFor="whatsapp" error={s.fieldErrors?.whatsapp} className="col-span-2 sm:col-span-1">
              <Input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" defaultValue={pick(s.values, "whatsapp", formatPhone(r.whatsapp))} placeholder="(92) 99999-0000" aria-invalid={!!s.fieldErrors?.whatsapp} />
            </Field>
            <Field label="Instagram" htmlFor="instagram" error={s.fieldErrors?.instagram} className="col-span-2 sm:col-span-1">
              <Input id="instagram" name="instagram" defaultValue={pick(s.values, "instagram", r.instagram ? `@${r.instagram}` : "")} placeholder="@seurestaurante" aria-invalid={!!s.fieldErrors?.instagram} />
            </Field>
          </div>
          <OutrosContatos r={r} s={s} />
        </div>
      )}
    </SectionForm>
  );
}

/** o telefone fixo e o e-mail, fechados até alguém precisar deles */
function OutrosContatos({ r, s }: { r: RestaurantFormData; s: SectionState }) {
  // quem já tem algum salvo, ou voltou com erro num deles, abre à mostra:
  // esconder o que está preenchido faria o dono achar que sumiu
  const [aberto, setAberto] = useState(
    Boolean(r.phone || r.email || s.fieldErrors?.phone || s.fieldErrors?.email),
  );

  if (!aberto) {
    return (
      <>
        {/* fechados, os campos continuam no envio com o valor de hoje:
            sem isso, salvar o contato apagaria o que está guardado */}
        <input type="hidden" name="phone" value={formatPhone(r.phone)} />
        <input type="hidden" name="email" value={r.email ?? ""} />
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="self-start text-sm font-bold text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          + telefone fixo e e-mail
        </button>
      </>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
      <Field label="Telefone fixo" htmlFor="phone" error={s.fieldErrors?.phone} className="col-span-2 sm:col-span-1">
        <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={pick(s.values, "phone", formatPhone(r.phone))} placeholder="(92) 3000-0000" aria-invalid={!!s.fieldErrors?.phone} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={s.fieldErrors?.email} className="col-span-2 sm:col-span-1">
        <Input id="email" name="email" type="email" inputMode="email" defaultValue={pick(s.values, "email", r.email)} aria-invalid={!!s.fieldErrors?.email} />
      </Field>
    </div>
  );
}

export function AddressSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm id="endereco" icone={<MapPin />} tom="danger" title="Endereço" resumo={resumoEndereco(r)} action={saveAddress} restaurantId={r.id}>
      {(s) => (
        /* A mesma grade de seis no celular: o que é curto por natureza
           divide a linha (número com complemento, estado com CEP), e o que
           é nome escrito fica inteiro -- rua, bairro e cidade em meia tela
           de celular dão um campo em que não se lê o que se digitou. */
        <div className="grid grid-cols-6 gap-x-3 gap-y-5 sm:gap-x-5">
          <Field label="Rua / avenida" htmlFor="street" error={s.fieldErrors?.street} className="col-span-6 sm:col-span-4">
            <Input id="street" name="street" maxLength={120} defaultValue={pick(s.values, "street", r.street)} autoComplete="address-line1" />
          </Field>
          <Field label="Número" htmlFor="number" error={s.fieldErrors?.number} className="col-span-2">
            <Input id="number" name="number" maxLength={20} defaultValue={pick(s.values, "number", r.number)} />
          </Field>
          <Field label="Complemento" htmlFor="complement" error={s.fieldErrors?.complement} className="col-span-4 sm:col-span-3">
            <Input id="complement" name="complement" maxLength={80} defaultValue={pick(s.values, "complement", r.complement)} />
          </Field>
          <Field label="Bairro" htmlFor="neighborhood" error={s.fieldErrors?.neighborhood} className="col-span-6 sm:col-span-3">
            <Input id="neighborhood" name="neighborhood" maxLength={80} defaultValue={pick(s.values, "neighborhood", r.neighborhood)} />
          </Field>
          <Field label="Cidade" htmlFor="city" error={s.fieldErrors?.city} className="col-span-6 sm:col-span-3">
            <Input id="city" name="city" required maxLength={80} defaultValue={pick(s.values, "city", r.city)} aria-invalid={!!s.fieldErrors?.city} />
          </Field>
          <Field label="Estado" htmlFor="state" error={s.fieldErrors?.state} className="col-span-2 sm:col-span-1">
            <Input id="state" name="state" maxLength={2} defaultValue={pick(s.values, "state", r.state)} className="uppercase" aria-invalid={!!s.fieldErrors?.state} />
          </Field>
          <Field label="CEP" htmlFor="zipCode" error={s.fieldErrors?.zipCode} className="col-span-4 sm:col-span-2">
            <Input id="zipCode" name="zipCode" inputMode="numeric" maxLength={9} defaultValue={pick(s.values, "zipCode", r.zipCode)} aria-invalid={!!s.fieldErrors?.zipCode} />
          </Field>
        </div>
      )}
    </SectionForm>
  );
}

const openModes: { value: OpenMode; title: string; text: string }[] = [
  { value: "AUTO", title: "Seguir o horário", text: "Abre e fecha sozinho pelos horários abaixo." },
  { value: "OPEN", title: "Aberto agora", text: "Fica aberto até você mudar." },
  { value: "CLOSED", title: "Fechado agora", text: "Não recebe pedidos até você mudar." },
];

function DayRow({
  weekday,
  saved,
  values,
  error,
}: {
  weekday: number;
  saved?: OpeningHourData;
  values?: Record<string, string>;
  error?: string;
}) {
  // voltou com erro: mantém o que a pessoa marcou; senão, o que está salvo
  const [open, setOpen] = useState(values ? values[`day${weekday}_open`] === "on" : saved ? !saved.closed : false);
  const time = (field: "opensAt" | "closesAt", fallback: string) =>
    values?.[`day${weekday}_${field}`] || saved?.[field] || fallback;
  return (
    <div className={cn("rounded-control border px-4 py-3", open ? "border-line bg-surface-2" : "border-line/60")}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <label className="flex min-w-32 cursor-pointer items-center gap-3 font-bold">
          <input
            type="checkbox"
            name={`day${weekday}_open`}
            checked={open}
            onChange={(e) => setOpen(e.target.checked)}
            className="size-5 accent-brand"
          />
          {WEEKDAYS[weekday]}
        </label>
        <div className={cn("items-center gap-2", open ? "flex" : "hidden")}>
            <Input
              type="time"
              name={`day${weekday}_opensAt`}
              defaultValue={time("opensAt", "18:00")}
              aria-label={`${WEEKDAYS[weekday]}: abre às`}
              className="h-11 w-32"
            />
            <span className="text-sm text-muted">às</span>
            <Input
              type="time"
              name={`day${weekday}_closesAt`}
              defaultValue={time("closesAt", "23:00")}
              aria-label={`${WEEKDAYS[weekday]}: fecha às`}
              className="h-11 w-32"
            />
        </div>
        {!open && <span className="text-sm text-faint">Fechado</span>}
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

export function HoursSection({ r }: { r: RestaurantFormData }) {
  const [mode, setMode] = useState<OpenMode>(r.openMode);
  return (
    <SectionForm
      id="horarios" icone={<Clock />} tom="info"
      title="Horário de funcionamento"
      resumo={resumoHorario(r)}
      action={saveHours}
      restaurantId={r.id}
    >
      {(s) => (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Como abrir e fechar">
            {openModes.map((m) => (
              <label
                key={m.value}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-control border px-4 py-3",
                  mode === m.value ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong",
                )}
              >
                <input
                  type="radio"
                  name="openMode"
                  value={m.value}
                  checked={mode === m.value}
                  onChange={() => setMode(m.value)}
                  className="mt-1 size-4 accent-brand"
                />
                <span>
                  <span className="block font-bold">{m.title}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3, 4, 5, 6].map((weekday) => (
              <DayRow
                key={weekday}
                weekday={weekday}
                saved={r.hours.find((h) => h.weekday === weekday)}
                values={s.values}
                error={s.fieldErrors?.[`day${weekday}`]}
              />
            ))}
          </div>
        </>
      )}
    </SectionForm>
  );
}

export type AreaData = { id: string; name: string; apelidos: string[]; feeCents: number };

/**
 * Os bairros que o restaurante atende.
 *
 * Enquanto a lista está vazia, o cliente digita o bairro e paga a taxa
 * única -- é como o sistema sempre funcionou. Cadastrou o primeiro bairro,
 * a lista passa a mandar: quem não está nela não consegue pedir entrega, e
 * cada bairro cobra a sua taxa.
 *
 * O aviso em cima disso não é decoração: é a única chance de o dono
 * entender que uma lista pela metade deixa cliente de fora.
 */
type Linha = { chave: string; name: string; fee: string; apelidos: string };

/**
 * Uma linha da lista de bairros.
 *
 * Vive fora da seção e passa por memo de propósito: sem isso, uma letra
 * digitada em qualquer bairro redesenha todas as linhas, e com dezessete
 * delas num celular mediano a digitação engasga. As funções que ela
 * recebe são estáveis (useCallback), senão o memo não serve para nada.
 */
const LinhaDeBairro = memo(function LinhaDeBairro({
  linha,
  numero,
  mexer,
  tirar,
}: {
  linha: Linha;
  numero: number;
  mexer: (chave: string, campo: "name" | "fee" | "apelidos", valor: string) => void;
  tirar: (chave: string) => void;
}) {
  /**
   * O campo dos outros nomes fica escondido até alguém precisar dele.
   *
   * A maioria dos bairros não tem segundo nome, e uma lista de dezessete
   * campos vazios faz o dono procurar o que preencher onde não há nada.
   * Quem já tem apelido salvo abre com o campo à mostra.
   */
  const [abrirApelidos, setAbrirApelidos] = useState(Boolean(linha.apelidos));

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[1fr_2.75rem] items-center gap-3 sm:grid-cols-[1fr_9rem_2.75rem]">
      <Input
        name="areaName"
        aria-label={`Bairro ${numero}`}
        maxLength={60}
        placeholder="Ex.: Centro"
        value={linha.name}
        onChange={(e) => mexer(linha.chave, "name", e.target.value)}
        className="col-span-2 sm:col-span-1"
      />
      <MoneyInput
        name="areaFee"
        aria-label={`Taxa do bairro ${numero}`}
        value={linha.fee}
        onChange={(e) => mexer(linha.chave, "fee", e.target.value)}
      />
      <button
        type="button"
        onClick={() => tirar(linha.chave)}
        aria-label={`Tirar ${linha.name || `o bairro ${numero}`} da lista`}
        className="grid size-11 place-items-center rounded-control border border-line text-faint transition-colors hover:border-danger hover:text-danger"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
      </div>

      {/* O campo vai ao servidor mesmo fechado, e sempre: é a posição
          dele na lista que casa o apelido com o bairro certo. Faltando
          numa linha, todos os seguintes grudariam no bairro errado. */}
      {abrirApelidos ? (
        <div className="flex flex-col gap-1">
          <Input
            name="areaApelidos"
            aria-label={`Outros nomes do bairro ${numero}`}
            placeholder="Outros nomes do bairro (ex.: Hotel Calleb)"
            value={linha.apelidos}
            onChange={(e) => mexer(linha.chave, "apelidos", e.target.value)}
          />
        </div>
      ) : (
        <>
          <input type="hidden" name="areaApelidos" value={linha.apelidos} />
          <button
            type="button"
            onClick={() => setAbrirApelidos(true)}
            className="self-start text-xs font-bold text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            + outros nomes deste lugar
          </button>
        </>
      )}
    </div>
  );
});

export function DeliveryAreasSection({ r, areas }: { r: RestaurantFormData; areas: AreaData[] }) {
  const [linhas, setLinhas] = useState(() =>
    areas.length ? areas.map((a) => ({ chave: a.id, name: a.name, fee: centsToInput(a.feeCents), apelidos: a.apelidos.join(", ") })) : [],
  );
  const [colando, setColando] = useState(false);
  const [colado, setColado] = useState("");
  /**
   * A taxa que a próxima linha já vem preenchida.
   *
   * É a da última linha, não a taxa única do restaurante: quem cobra o
   * mesmo em toda a cidade -- o caso comum -- digita o valor uma vez e o
   * resto vem junto. Quem cobra diferente por bairro troca linha a linha.
   */
  const taxaPadrao = linhas.length ? linhas[linhas.length - 1].fee : centsToInput(r.deliveryFeeCents);
  const nova = () => setLinhas((l) => [...l, { chave: `novo-${Date.now()}-${l.length}`, name: "", fee: taxaPadrao, apelidos: "" }]);

  /**
   * Cola uma lista inteira de uma vez.
   *
   * Aceita um bairro por linha e também separados por vírgula, porque é
   * assim que a lista costuma chegar: copiada de um WhatsApp. Todos entram
   * com a mesma taxa, que é o caso comum -- quem cobra diferente por bairro
   * ajusta as linhas depois.
   */
  /** muda um campo de uma linha; é o estado que manda, não o DOM */
  const mexer = useCallback(
    (chave: string, campo: "name" | "fee" | "apelidos", valor: string) =>
      setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, [campo]: valor } : x))),
    [],
  );
  const tirar = useCallback((chave: string) => setLinhas((l) => l.filter((x) => x.chave !== chave)), []);

  const colar = () => {
    const nomes = colado
      .split(/[\n,;]+/)
      .map((t) => t.trim().replace(/^(bairro|b\.)\s+/i, ""))
      .filter(Boolean);
    const jaTem = new Set(linhas.map((l) => l.name.trim().toLowerCase()));
    const novas: typeof linhas = [];
    for (const name of nomes) {
      const chave = name.toLowerCase();
      if (jaTem.has(chave)) continue; // colou duas vezes: não duplica
      jaTem.add(chave);
      novas.push({ chave: `colado-${Date.now()}-${novas.length}`, name, fee: taxaPadrao, apelidos: "" });
    }
    setLinhas((l) => [...l, ...novas]);
    setColado("");
    setColando(false);
  };

  return (
    <SectionForm id="area" icone={<MapIcon />} tom="uva" title="Bairros que você atende" resumo={resumoBairros(areas)} action={saveDeliveryAreas} restaurantId={r.id}>
      {(s) => (
        <>
          {linhas.length === 0 ? (
            <Alert tone="info">
              Sem bairro cadastrado, você entrega para <strong>qualquer endereço</strong> e todo mundo paga a mesma taxa. Cadastre os
              bairros para que só quem mora neles consiga pedir entrega.
            </Alert>
          ) : (
            <Alert tone="warning">
              Quem não estiver em um destes bairros <strong>não consegue pedir entrega</strong> — o site oferece a retirada no local.
              Confira se não faltou nenhum.
            </Alert>
          )}

          {linhas.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="hidden grid-cols-[1fr_9rem_2.75rem] gap-3 text-xs font-extrabold tracking-wide text-faint uppercase sm:grid">
                <span>Bairro</span>
                <span>Taxa de entrega</span>
                <span className="sr-only">Remover</span>
              </div>
              {linhas.map((linha, i) => (
                <LinhaDeBairro key={linha.chave} linha={linha} numero={i + 1} mexer={mexer} tirar={tirar} />
              ))}
            </div>
          )}

          {s.fieldErrors?.areas && <p className="text-sm text-danger">{s.fieldErrors.areas}</p>}

          {colando ? (
            <div className="flex flex-col gap-3">
              <Field
                label="Cole a lista de bairros"
                htmlFor="colar-bairros"
              >
                <Textarea
                  id="colar-bairros"
                  rows={5}
                  value={colado}
                  onChange={(e) => setColado(e.target.value)}
                  placeholder={"Centro\nSão José\nVila Nova"}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={colar} disabled={!colado.trim()}>
                  Pôr na lista
                </Button>
                <Button type="button" variant="secondary" size="sm" onClick={() => setColando(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={nova}>
                <Plus className="size-4" aria-hidden="true" />
                Adicionar bairro
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => setColando(true)}>
                <ClipboardList className="size-4" aria-hidden="true" />
                Colar vários
              </Button>
            </div>
          )}
        </>
      )}
    </SectionForm>
  );
}

export function DeliverySection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm id="entrega" icone={<Bike />} tom="agua" title="Entrega e retirada" resumo={resumoEntrega(r)} action={saveDelivery} restaurantId={r.id}>
      {(s) => (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Checkbox name="deliveryEnabled" defaultChecked={s.values ? s.values.deliveryEnabled === "on" : r.deliveryEnabled} label="Faz entrega" />
            <Checkbox name="pickupEnabled" defaultChecked={s.values ? s.values.pickupEnabled === "on" : r.pickupEnabled} label="Retirada no local" />
          </div>
          {s.fieldErrors?.pickupEnabled && <p className="text-sm text-danger">{s.fieldErrors.pickupEnabled}</p>}
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
            <Field label="Taxa de entrega" htmlFor="deliveryFee" error={s.fieldErrors?.deliveryFee}>
              <MoneyInput id="deliveryFee" name="deliveryFee" defaultValue={pick(s.values, "deliveryFee", centsToInput(r.deliveryFeeCents))} aria-invalid={!!s.fieldErrors?.deliveryFee} />
            </Field>
            <Field label="Pedido mínimo" htmlFor="minOrder" error={s.fieldErrors?.minOrder}>
              <MoneyInput id="minOrder" name="minOrder" defaultValue={pick(s.values, "minOrder", centsToInput(r.minOrderCents))} aria-invalid={!!s.fieldErrors?.minOrder} />
            </Field>
            <Field label="Tempo de entrega: de (minutos)" htmlFor="deliveryTimeMin" error={s.fieldErrors?.deliveryTimeMin} className="self-end">
              <Input id="deliveryTimeMin" name="deliveryTimeMin" inputMode="numeric" defaultValue={pick(s.values, "deliveryTimeMin", r.deliveryTimeMin?.toString())} placeholder="30" aria-invalid={!!s.fieldErrors?.deliveryTimeMin} />
            </Field>
            <Field label="até (minutos)" htmlFor="deliveryTimeMax" error={s.fieldErrors?.deliveryTimeMax} className="self-end">
              <Input id="deliveryTimeMax" name="deliveryTimeMax" inputMode="numeric" defaultValue={pick(s.values, "deliveryTimeMax", r.deliveryTimeMax?.toString())} placeholder="50" aria-invalid={!!s.fieldErrors?.deliveryTimeMax} />
            </Field>
          </div>
        </>
      )}
    </SectionForm>
  );
}

export function PaymentMethodsSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm
      id="formas-de-pagamento" icone={<CreditCard />} tom="success"
      title="Cartão e dinheiro"
      resumo={resumoFormas(r)}
      action={savePaymentMethods}
      restaurantId={r.id}
    >
      {(s) => (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <Checkbox
            name="acceptsCard"
            defaultChecked={s.values ? s.values.acceptsCard === "on" : r.acceptsCard}
            label="Aceita cartão"
          />
          <Checkbox
            name="acceptsCash"
            defaultChecked={s.values ? s.values.acceptsCash === "on" : r.acceptsCash}
            label="Aceita dinheiro"
          />
        </div>
      )}
    </SectionForm>
  );
}

export function PaymentSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm
      id="pagamento" icone={<QrCode />} tom="success"
      title="Pagamento por Pix"
      resumo={resumoPix(r)}
      action={savePayment}
      restaurantId={r.id}
    >
      {(s) => (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[12rem_1fr]">
          <Field label="Tipo da chave" htmlFor="pixKeyType" error={s.fieldErrors?.pixKeyType}>
            <Select id="pixKeyType" name="pixKeyType" required defaultValue={pick(s.values, "pixKeyType", r.pixKeyType)} aria-invalid={!!s.fieldErrors?.pixKeyType}>
              <option value="" disabled>
                Escolha
              </option>
              {PIX_KEY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {pixKeyTypeLabel[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Chave Pix" htmlFor="pixKey" error={s.fieldErrors?.pixKey}>
            <Input
              id="pixKey"
              name="pixKey"
              required
              maxLength={120}
              autoComplete="off"
              defaultValue={pick(s.values, "pixKey", r.pixKey ? formatPixKey(r.pixKeyType, r.pixKey) : "")}
              aria-invalid={!!s.fieldErrors?.pixKey}
            />
          </Field>
          <Field
            label="Nome de quem recebe"
            htmlFor="pixHolderName"
            error={s.fieldErrors?.pixHolderName}
            className="sm:col-span-2"
          >
            <Input id="pixHolderName" name="pixHolderName" required maxLength={80} defaultValue={pick(s.values, "pixHolderName", r.pixHolderName)} aria-invalid={!!s.fieldErrors?.pixHolderName} />
          </Field>
          <Field
            label="Recado para o cliente"
            htmlFor="paymentInstructions"
            error={s.fieldErrors?.paymentInstructions}
            className="sm:col-span-2"
          >
            <Textarea id="paymentInstructions" name="paymentInstructions" maxLength={300} rows={2} placeholder="Ex.: Confirmamos o pagamento em até 5 minutos." defaultValue={pick(s.values, "paymentInstructions", r.paymentInstructions)} />
          </Field>
        </div>
      )}
    </SectionForm>
  );
}

/**
 * Pizza: quantos sabores cabem numa pizza e quais categorias do cardápio
 * são o catálogo de sabores. Ao salvar, o sistema cria a "Pizza 1 sabor",
 * a "Pizza 2 sabores" e assim por diante, até o número escolhido.
 */
export function PizzaSection({ r }: { r: RestaurantFormData }) {
  return (
    <SectionForm
      id="pizza" icone={<Pizza />} tom="warning"
      title="Pizza"
      resumo={resumoPizza(r)}
      action={savePizza}
      restaurantId={r.id}
    >
      {(s) => (
        <>
          <Field
            label="Máximo de sabores numa pizza"
            htmlFor="pizzaMaxFlavors"
            error={s.fieldErrors?.pizzaMaxFlavors}
          >
            <Select
              id="pizzaMaxFlavors"
              name="pizzaMaxFlavors"
              defaultValue={pick(s.values, "pizzaMaxFlavors", String(r.pizzaMaxFlavors))}
              aria-invalid={!!s.fieldErrors?.pizzaMaxFlavors}
            >
              <option value="0">Não trabalho com pizza</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  Até {n} {n === 1 ? "sabor" : "sabores"}
                </option>
              ))}
            </Select>
          </Field>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-bold">Categorias de sabores</legend>
            <p className="mb-2 text-sm text-muted">
              Os itens das categorias marcadas deixam de aparecer soltos e viram sabores dentro da pizza.
            </p>
            {r.menuCategories.length === 0 ? (
              <p className="text-sm text-muted">Você ainda não tem categorias no cardápio.</p>
            ) : (
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {r.menuCategories.map((c) => (
                  <Checkbox
                    key={c.id}
                    name="saborCategoria"
                    value={c.id}
                    defaultChecked={c.pizzaFlavors}
                    label={c.name}
                    hint={`${c.products} ${c.products === 1 ? "item" : "itens"}`}
                  />
                ))}
              </div>
            )}
            {s.fieldErrors?.saborCategoria && <p className="text-sm text-danger">{s.fieldErrors.saborCategoria}</p>}
          </fieldset>
        </>
      )}
    </SectionForm>
  );
}
