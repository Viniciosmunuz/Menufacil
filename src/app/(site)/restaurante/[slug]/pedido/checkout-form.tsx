"use client";

import { Banknote, Bike, CreditCard, QrCode, ShoppingBag, Store, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { cartSubtotal, setQuantity as setCartQuantity, useCart } from "@/components/site/cart-store";
import { WhatsappInput } from "@/components/site/whatsapp-input";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { copyToClipboard } from "@/components/ui/copy-button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import type { CardType, PaymentMethod } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { formatCents, normalizePhone, pareceCelular } from "@/lib/format";
import { selectionProblems, type OptionGroupData } from "@/lib/options";
import { cardTypeLabel } from "@/lib/payment";

import { submitOrder, type CheckoutState } from "./actions";
import { MarcarNoMapa } from "./marcar-no-mapa";

type RestaurantInfo = {
  id: string;
  slug: string;
  name: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  /**
   * Entrega pausada pelo balcão agora (faltou entregador, cozinha cheia).
   * Diferente de deliveryEnabled, que é a decisão permanente de entregar.
   */
  soRetirada: boolean;
  deliveryFeeCents: number;
  /** com entregadores ligados, o cliente pode marcar a casa no mapa */
  comEntregador?: boolean;
  /** onde o restaurante fica, para o mapa abrir perto */
  local?: { lat: number; lng: number } | null;
  minOrderCents: number;
  deliveryTime: string | null;
  address: string | null;
  open: boolean;
  /** formas que o restaurante aceita (Pix só com chave cadastrada) */
  payments: { pix: boolean; card: boolean; cash: boolean };
  /**
   * 100% Delivery ligado: o pedido se resolve inteiro aqui dentro, e o
   * cliente não é mandado para o WhatsApp de ninguém.
   */
  fullDelivery: boolean;
  /**
   * 100% Delivery com a conta do Mercado Pago de pé: o Pix é pago aqui
   * dentro. O QR nasce na tela do pedido, logo depois de confirmar -- não há
   * chave para copiar nem comprovante para mandar por fora.
   */
  pixOnline: boolean;
  /** mostrada antes do pedido e copiada ao fazer o pedido (só no fluxo do WhatsApp) */
  pix: { key: string; display: string; holder: string | null } | null;
  /**
   * Os bairros atendidos, com a taxa de cada um. Lista vazia quer dizer
   * que o restaurante ainda não cadastrou área de entrega: aí o bairro é
   * digitado e a taxa é a única do restaurante, como sempre foi.
   */
  areas: { id: string; name: string; apelidos: string[]; feeCents: number }[];
  /** produtos que dá para pedir agora e as opções de cada um */
  menu: Record<string, OptionGroupData[]>;
};

/**
 * Dois nomes de bairro são o mesmo?
 *
 * Compara sem acento e sem caixa, igual o servidor faz na hora de aceitar
 * o pedido -- o endereço guardado pode ter sido digitado à mão, antes de
 * a lista existir.
 */
const mesmoBairro = (a: string, b: string) =>
  a
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase() ===
  b
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** o que o cliente escolhe quando o bairro dele não está na lista */
const FORA = "__fora__";

const chipClasses = (selected: boolean) =>
  cn(
    "flex h-11 cursor-pointer items-center gap-2 rounded-control border px-4 font-bold",
    selected ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface-2 text-muted hover:border-line-strong",
  );

// dados do cliente lembrados neste aparelho, para o próximo pedido
const SAVED_KEY = "mf_cliente";
const noop = () => () => {};
const readSaved = () => {
  try {
    return localStorage.getItem(SAVED_KEY);
  } catch {
    return null;
  }
};
const SAVED_FIELDS = ["customerName", "customerWhatsapp", "street", "number", "complement", "neighborhood", "reference"];

export function CheckoutForm({ restaurant }: { restaurant: RestaurantInfo }) {
  const cart = useCart();
  /** null enquanto ele não mexeu na lista; aí vale o bairro do último pedido */
  const [bairroEscolhido, setBairro] = useState<string | null>(null);
  /** o ponto dentro da área, quando ela tem mais de um lugar atendido */
  const [pontoEscolhido, setPonto] = useState<string | null>(null);
  const savedRaw = useSyncExternalStore(noop, readSaved, () => null);
  const saved: Record<string, string> = (() => {
    try {
      return savedRaw ? JSON.parse(savedRaw) : {};
    } catch {
      return {};
    }
  })();
  const [state, action] = useActionState<CheckoutState, FormData>(submitOrder, {});
  // com a entrega pausada o pedido nasce como retirada: deixar DELIVERY
  // marcado numa tela que nem mostra entrega daria um erro no envio sem a
  // pessoa entender o que escolheu de errado
  const entregaDisponivel = restaurant.deliveryEnabled && !restaurant.soRetirada;
  const [type, setType] = useState<"DELIVERY" | "PICKUP">(
    (state.values?.type as "DELIVERY" | "PICKUP" | undefined) ?? (entregaDisponivel ? "DELIVERY" : "PICKUP"),
  );
  const [remember, setRemember] = useState(true);
  const available = (["PIX", "CARD", "CASH"] as PaymentMethod[]).filter((m) =>
    m === "PIX" ? restaurant.payments.pix : m === "CARD" ? restaurant.payments.card : restaurant.payments.cash,
  );
  // sem forma de pagamento marcada: a escolha é do cliente, não do sistema
  const [method, setMethod] = useState<PaymentMethod | undefined>(state.values?.paymentMethod as PaymentMethod | undefined);
  const [missingPayment, setMissingPayment] = useState(false);
  const [cardType, setCardType] = useState<CardType | undefined>(state.values?.cardType as CardType | undefined);
  const [needsChange, setNeedsChange] = useState<"nao" | "sim" | undefined>(state.values?.needsChange as "nao" | "sim" | undefined);
  // revisão antes de criar o pedido: o formulário só segue depois do "Confirmar pedido"
  const formRef = useRef<HTMLFormElement>(null);
  const reviewRef = useRef<HTMLDialogElement>(null);
  const confirmed = useRef(false);
  const [review, setReview] = useState<{ place: string[]; payment: string; notes: string; whatsapp: string } | null>(null);

  /**
   * O número preenchido não tem cara de WhatsApp.
   *
   * Quem já pediu com o número errado tinha ele de volta no campo, sem
   * nada indicando, e só descobria o problema quando o aviso do pedido
   * não chegava. O campo não é limpo -- apagar o que a pessoa digitou um
   * dia é pior do que mostrar que precisa de conserto.
   *
   * É calculado, e não guardado. O que está salvo no aparelho só chega
   * depois que a página hidrata; um `useState` nasceria com o campo vazio
   * e nunca mais olharia o número de novo -- foi o que aconteceu na
   * primeira tentativa, e o número errado passou sem marca nenhuma.
   */
  const [numeroDigitado, setNumeroDigitado] = useState<string | null>(null);
  const numeroEmUso = numeroDigitado ?? saved.customerWhatsapp ?? "";
  const numeroSuspeito =
    numeroEmUso.replace(/\D/g, "").length > 2 && !pareceCelular(normalizePhone(numeroEmUso));
  const conferirNumero = (valor: string) => setNumeroDigitado(valor);

  // erro num campo: rola até ele (no celular o botão fica longe do topo)
  useEffect(() => {
    if (!state.fieldErrors) return;
    document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state]);

  const mine = cart.restaurant?.id === restaurant.id && cart.items.length > 0;
  if (!mine) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <ShoppingBag className="size-10 text-faint" aria-hidden="true" />
        <p className="text-lg font-extrabold">Seu carrinho está vazio</p>
        <Link href={`/restaurante/${restaurant.slug}`} className={buttonClasses("primary")}>
          Ver o cardápio de {restaurant.name}
        </Link>
      </Card>
    );
  }

  // itens que saíram do cardápio, esgotaram ou mudaram de opções depois de irem para o carrinho
  const stale = cart.items.filter((i) => {
    const groups = restaurant.menu[i.productId];
    // os sabores da pizza são conferidos no servidor, que tem o catálogo
    return !groups || selectionProblems(groups, i.optionIds ?? []).length > 0;
  });
  const staleNotice = stale.length > 0 && (
    <Alert tone="warning" className="flex flex-col items-start gap-2">
      <span>
        {stale.length === 1 ? "Este item saiu do cardápio ou mudou" : "Estes itens saíram do cardápio ou mudaram"}:{" "}
        <strong>{stale.map((i) => i.name).join(", ")}</strong>. Tire do carrinho e, se quiser, escolha de novo no cardápio.
      </span>
      <Button size="sm" variant="secondary" onClick={() => stale.forEach((i) => setCartQuantity(i.key, 0))}>
        Tirar do carrinho
      </Button>
    </Alert>
  );
  const firstError = state.error ?? (state.fieldErrors ? Object.values(state.fieldErrors)[0] : undefined);

  const subtotal = cartSubtotal(cart);
  // Com área cadastrada, a taxa é a do bairro escolhido. Antes de
  // escolher, mostra a mais barata -- prometer a mais cara espanta, e
  // prometer grátis para depois cobrar é pior ainda.
  const porArea = restaurant.areas.length > 0;
  // O bairro do último pedido só volta se o restaurante ainda atender lá:
  // o dono pode ter tirado o bairro da lista desde então, e aí é melhor o
  // campo vir vazio do que mandar a pessoa para um pedido que vai ser
  // recusado no fim.
  const salvo = state.values?.neighborhood ?? saved.neighborhood ?? "";
  // O que ficou do último pedido pode ser o nome da área ("BR-174") ou o
  // de um ponto dentro dela ("Hotel Calleb"): quem volta a pedir escolheu
  // o ponto, e é ele que foi guardado no endereço.
  const areaLembrada = porArea
    ? (restaurant.areas.find(
        (a) => mesmoBairro(a.name, salvo) || a.apelidos.some((p) => mesmoBairro(p, salvo)),
      ) ?? null)
    : null;
  const bairroLembrado = areaLembrada?.name ?? "";
  const pontoLembrado = areaLembrada?.apelidos.find((p) => mesmoBairro(p, salvo)) ?? "";

  const bairro = bairroEscolhido ?? bairroLembrado;
  const areaEscolhida = restaurant.areas.find((a) => a.name === bairro) ?? null;

  /**
   * A área tem pontos: aí o bairro sozinho não serve.
   *
   * Na BR-174 o restaurante entrega no Hotel Calleb e na fábrica de
   * gelo, e não na rodovia inteira. Deixar "BR-174" ser uma resposta
   * completa faria quem mora na estrada, longe dos dois, pedir uma
   * entrega que ninguém vai fazer -- e descobrir isso depois de pagar.
   */
  const pontos = areaEscolhida?.apelidos ?? [];
  const ponto = pontoEscolhido ?? (areaEscolhida?.name === bairroLembrado ? pontoLembrado : "");
  /** o que vai no endereço do pedido, e o que o entregador lê na porta */
  const bairroFinal = pontos.length > 0 ? ponto : bairro;
  const fee =
    type !== "DELIVERY"
      ? 0
      : porArea
        ? (areaEscolhida?.feeCents ?? Math.min(...restaurant.areas.map((a) => a.feeCents)))
        : restaurant.deliveryFeeCents;
  const total = subtotal + fee;
  // O cartão "Entrega" promete um valor antes de o cliente dizer onde mora.
  // Com bairros, o honesto é "a partir de": o barato ele vai ver, e o caro
  // não chega como surpresa no fim.
  const taxaNoCartao = !porArea
    ? restaurant.deliveryFeeCents > 0
      ? formatCents(restaurant.deliveryFeeCents)
      : "Grátis"
    : areaEscolhida
      ? areaEscolhida.feeCents > 0
        ? formatCents(areaEscolhida.feeCents)
        : "Grátis"
      : `A partir de ${formatCents(Math.min(...restaurant.areas.map((a) => a.feeCents)))}`;
  const missing = Math.max(0, restaurant.minOrderCents - subtotal);
  const err = state.fieldErrors ?? {};
  const v = (key: string) => state.values?.[key] ?? saved[key] ?? "";

  const items = JSON.stringify(
    cart.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      notes: i.notes,
      optionIds: i.optionIds ?? [],
      flavorIds: i.flavorIds ?? [],
      addons: i.addons ?? [],
    })),
  );

  /** o que aparece na revisão: o endereço, o pagamento e a observação recém-preenchidos */
  function reviewFrom(data: FormData) {
    const field = (name: string) => String(data.get(name) ?? "").trim();
    const place =
      type === "DELIVERY"
        ? [
            `${field("street")}, nº ${field("number")}`,
            field("neighborhood"),
            field("complement") && `Complemento: ${field("complement")}`,
            field("reference") && `Referência: ${field("reference")}`,
          ]
        : ["Retirada no local", restaurant.address ?? ""];
    const payment =
      method === "PIX"
        ? "Pix"
        : method === "CARD"
          ? `Cartão${cardType ? ` de ${cardTypeLabel[cardType].toLowerCase()}` : ""}`
          : // "sem troco" só faz sentido onde o troco foi perguntado. Na
            // retirada a frase sobrava, e respondia uma pergunta que a
            // tela não fez.
            type !== "DELIVERY"
            ? "Dinheiro"
            : `Dinheiro${needsChange === "sim" && field("changeFor") ? `, troco para R$ ${field("changeFor")}` : ", sem troco"}`;
    return { place: place.filter(Boolean) as string[], payment, notes: field("notes"), whatsapp: field("customerWhatsapp") };
  }


  /** o "Corrigir" da revisão: fecha, volta ao campo e deixa o cursor nele */
  function corrigirNumero() {
    reviewRef.current?.close();
    const campo = document.getElementById("customerWhatsapp");
    campo?.scrollIntoView({ behavior: "smooth", block: "center" });
    // o foco espera a rolagem começar, senão o navegador do celular
    // puxa a tela de volta para o topo ao abrir o teclado
    setTimeout(() => (campo as HTMLInputElement | null)?.focus(), 300);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    // sem forma de pagamento não dá para seguir: avisa e leva até a escolha
    if (!method) {
      event.preventDefault();
      setMissingPayment(true);
      document.getElementById("formas-de-pagamento")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    // primeiro toque: mostra a revisão em vez de já criar o pedido
    if (!confirmed.current) {
      event.preventDefault();
      setReview(reviewFrom(new FormData(event.currentTarget)));
      reviewRef.current?.showModal();
      return;
    }
    confirmed.current = false;
    // copia ainda no toque do botão (depois o navegador não deixa): a pessoa
    // sai do WhatsApp para o banco com a chave pronta para colar. No 100%
    // Delivery não há chave: o copia e cola nasce com o QR, na tela seguinte
    if (method === "PIX" && restaurant.pix) void copyToClipboard(restaurant.pix.key);
    try {
      if (!remember) {
        localStorage.removeItem(SAVED_KEY);
        return;
      }
      const data = new FormData(event.currentTarget);
      const toSave = Object.fromEntries(SAVED_FIELDS.map((k) => [k, String(data.get(k) ?? saved[k] ?? "")]));
      localStorage.setItem(SAVED_KEY, JSON.stringify(toSave));
    } catch {
      // sem armazenamento: só não lembra
    }
  }

  function confirmOrder() {
    confirmed.current = true;
    reviewRef.current?.close();
    formRef.current?.requestSubmit();
  }

  /** o nome, o desenho e a explicação de cada forma de pagamento */
  const fichaDoPagamento = (m: "PIX" | "CARD" | "CASH") =>
    ({
      PIX: {
        title: "Pix",
        text: restaurant.pixOnline ? "Pague agora pelo QR, aqui mesmo." : "Pague e mande o comprovante no WhatsApp.",
        Icon: QrCode,
      },
      CARD: {
        title: "Cartão",
        text: type === "DELIVERY" ? "Crédito ou débito. O entregador leva a maquininha." : "Crédito ou débito, no balcão.",
        Icon: CreditCard,
      },
      CASH: { title: "Dinheiro", text: type === "DELIVERY" ? "Pague ao receber." : "Pague na retirada.", Icon: Banknote },
    })[m];

  const option = (value: "DELIVERY" | "PICKUP", enabled: boolean, title: string, text: string, Icon: typeof Bike) => (
    <label
      className={cn(
        "flex cursor-pointer flex-col gap-0.5 rounded-control border px-2.5 py-2",
        !enabled && "cursor-not-allowed opacity-50",
        type === value ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong",
      )}
    >
      {/* Em meia tela de celular não cabe tudo numa linha só. A bolinha,
          o desenho e o nome ficam em cima; o que explica desce inteiro,
          porque "Praça da Cultura, Box 1 - Centro" cortado no meio não
          diz onde é.

          Tudo um ponto menor que o resto do formulário. Estas duas não
          são campo para preencher: são uma escolha que já vem decidida
          quase sempre, e do tamanho dos outros cartões elas pareciam o
          assunto principal da tela. */}
      <span className="flex items-center gap-1.5">
        <input
          type="radio"
          name="type"
          value={value}
          checked={type === value}
          disabled={!enabled}
          onChange={() => setType(value)}
          className="size-3.5 shrink-0 accent-brand"
        />
        <Icon className="size-4 shrink-0 text-brand" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-bold">{title}</span>
      </span>
      <span className="text-xs leading-snug text-muted">{enabled ? text : "Este restaurante não oferece."}</span>
    </label>
  );

  return (
    <>
      <form ref={formRef} action={action} onSubmit={onSubmit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6">
        <input type="hidden" name="slug" value={restaurant.slug} />
        <input type="hidden" name="items" value={items} />
        {/* armadilha para robôs: o atributo hidden tira o campo da tela mesmo
            se o CSS ainda não tiver carregado, e o robô continua caindo nele */}
        <div hidden aria-hidden="true">
          <label htmlFor="website">Site</label>
          <input type="text" id="website" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {staleNotice}
          {state.error && <Alert tone="danger">{state.error}</Alert>}
          {state.fieldErrors && !state.error && <Alert tone="danger">Confira os campos marcados em vermelho.</Alert>}

          {/* recria os campos quando o servidor devolve: o reset volta ao que foi digitado */}
          <Fragment key={JSON.stringify(state.values ?? null) + (savedRaw ? "1" : "0")}>
            <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
              <h2 className="text-base font-extrabold">Seus dados</h2>
              <Field label="Seu nome" htmlFor="customerName" error={err.customerName}>
                <Input id="customerName" name="customerName" required maxLength={80} autoComplete="name" defaultValue={v("customerName")} aria-invalid={!!err.customerName} />
              </Field>
              {/* Precisa ser o número que tem WhatsApp, e não qualquer
                  telefone: é por ele que o restaurante avisa que o pedido
                  saiu, confirma endereço e liga quando o entregador não
                  acha a casa. Número sem WhatsApp vira pedido que ninguém
                  consegue resolver. No 100% Delivery a conversa acontece
                  na página do pedido, então ali o WhatsApp é o caminho de
                  quando dá problema -- e continua sendo necessário. */}
              <Field
                label="Seu WhatsApp, para avisar do pedido"
                htmlFor="customerWhatsapp"
                error={
                  err.customerWhatsapp ??
                  (numeroSuspeito ? "Confira este número: ele precisa ter DDD e o 9 na frente, como (92) 99999-0000." : undefined)
                }
                hint="É nele que você recebe o status do pedido."
              >
                <WhatsappInput
                  id="customerWhatsapp"
                  name="customerWhatsapp"
                  required
                  defaultValue={v("customerWhatsapp")}
                  aria-invalid={!!err.customerWhatsapp || numeroSuspeito}
                  onBlur={(e) => conferirNumero(e.currentTarget.value)}
                />
              </Field>
            </Card>

            <Card className="flex flex-col gap-3.5 p-4 sm:p-5">
              <h2 className="text-base font-extrabold">Como você quer receber?</h2>
              {/* Com a entrega pausada a opção some em vez de aparecer
                  apagada: um botão desabilitado faz a pessoa tentar clicar e
                  achar que o site travou. O que fica é a retirada, com a
                  explicação logo abaixo -- porque sumir sem dizer por quê é
                  pior do que não ter a opção. */}
              <div
                // Lado a lado em qualquer largura, e não só a partir de
                // 640 px: empilhadas, as duas tomavam quase um terço da
                // tela do celular antes de o cliente chegar no endereço.
                className={cn("grid gap-2", restaurant.soRetirada ? "grid-cols-1" : "grid-cols-2")}
                role="radiogroup"
                aria-label="Entrega ou retirada"
              >
                {!restaurant.soRetirada &&
                  option(
                    "DELIVERY",
                    restaurant.deliveryEnabled,
                    "Entrega",
                    `${taxaNoCartao}${restaurant.deliveryTime ? ` · ${restaurant.deliveryTime}` : ""}`,
                    Bike,
                  )}
                {option("PICKUP", restaurant.pickupEnabled, "Retirada no local", restaurant.address ?? "Busque no restaurante.", Store)}
              </div>
              {restaurant.soRetirada && (
                <p className="rounded-control border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
                  <strong className="font-bold">No momento o restaurante está só com retirada no balcão.</strong> As entregas voltam mais
                  tarde — seu pedido fica pronto para você buscar.
                </p>
              )}
              {err.type && <p className="text-sm text-danger">{err.type}</p>}

              {type === "DELIVERY" && (
                // Seis colunas desde o celular, e não só a partir de 640 px:
                // "Número" cabe em duas num telefone estreito, e empilhado
                // ele tomava uma linha inteira para três dígitos.
                <div className="grid grid-cols-6 gap-3">
                  <Field label="Rua" htmlFor="street" error={err.street} className="col-span-4">
                    <Input id="street" name="street" required maxLength={120} autoComplete="address-line1" defaultValue={v("street")} aria-invalid={!!err.street} />
                  </Field>
                  <Field label="Número" htmlFor="number" error={err.number} className="col-span-2">
                    <Input id="number" name="number" required maxLength={20} defaultValue={v("number")} aria-invalid={!!err.number} />
                  </Field>
                  <Field
                    label="Bairro"
                    htmlFor="neighborhood"
                    error={err.neighborhood}
                    hint={porArea && areaEscolhida ? `Entrega ${areaEscolhida.feeCents > 0 ? formatCents(areaEscolhida.feeCents) : "grátis"}.` : undefined}
                    className="col-span-6 sm:col-span-3"
                  >
                    {porArea ? (
                      <div className="flex flex-col gap-2">
                        <Select
                          id="neighborhood"
                          // O que o servidor recebe é o campo escondido lá
                          // embaixo: com pontos, o bairro do pedido é o
                          // ponto, não a área.
                          name="area"
                          required
                          value={bairro}
                          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                            setBairro(e.target.value);
                            // trocar de bairro zera o ponto: o Hotel Calleb
                            // não existe dentro do Centro
                            setPonto(null);
                          }}
                          aria-invalid={!!err.neighborhood}
                        >
                          <option value="">Escolha o seu bairro</option>
                          {restaurant.areas.map((a) => (
                            <option key={a.id} value={a.name}>
                              {a.name}
                            </option>
                          ))}
                          <option value={FORA}>Meu bairro não está na lista</option>
                        </Select>

                        {pontos.length > 0 && (
                          <>
                            {/* Entre os dois seletores, e não embaixo:
                                aqui ela explica o seletor que vem logo
                                abaixo, antes de a pessoa se perguntar por
                                que apareceu outro campo. Embaixo, virava
                                nota de rodapé de algo que já foi
                                respondido. */}
                            <p className="text-xs text-muted">
                              Em {bairro} entregamos só nestes lugares.
                            </p>
                            <Select
                              id="ponto"
                              name="ponto"
                              required
                              value={ponto}
                              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPonto(e.target.value)}
                              aria-label={`Onde você está em ${bairro}`}
                              aria-invalid={!!err.neighborhood}
                            >
                              <option value="">Escolha o local</option>
                              {pontos.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </Select>
                          </>
                        )}

                        <input type="hidden" name="neighborhood" value={bairroFinal} />
                      </div>
                    ) : (
                      <Input id="neighborhood" name="neighborhood" required maxLength={80} defaultValue={v("neighborhood")} aria-invalid={!!err.neighborhood} />
                    )}
                  </Field>
                  <Field label="Complemento" htmlFor="complement" error={err.complement} hint="Opcional." className="col-span-6 sm:col-span-3">
                    <Input id="complement" name="complement" maxLength={80} autoComplete="address-line2" defaultValue={v("complement")} />
                  </Field>
                  <Field
                    label="Ponto de referência"
                    htmlFor="reference"
                    error={err.reference}
                    hint="O que ajuda o entregador a achar: uma cor, um comércio ao lado, uma esquina."
                    className="col-span-6"
                  >
                    <Input
                      id="reference"
                      name="reference"
                      required
                      maxLength={120}
                      defaultValue={v("reference")}
                      placeholder="Ex.: casa azul ao lado da farmácia"
                      aria-invalid={!!err.reference}
                    />
                  </Field>
                  {/* O pino da casa: só onde o restaurante tem entregadores,
                      porque é só ali que ele serve para alguma coisa -- é o
                      que leva a moto até a porta. */}
                  {restaurant.comEntregador && <MarcarNoMapa centro={restaurant.local ?? null} />}

                  {bairro === FORA && (
                    <Alert tone="warning" className="col-span-6 flex flex-col items-start gap-3">
                      <span>
                        <strong>Ainda não entregamos no seu bairro.</strong> Você pode retirar no local
                        {restaurant.address ? `: ${restaurant.address}` : ""}.
                      </span>
                      {restaurant.pickupEnabled && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setType("PICKUP");
                            setBairro("");
                          }}
                        >
                          Quero retirar no local
                        </Button>
                      )}
                    </Alert>
                  )}
                </div>
              )}
            </Card>

            <Card className="flex flex-col gap-3 p-4 sm:p-5" id="formas-de-pagamento">
              <h2 className="text-base font-extrabold">Como você vai pagar?</h2>
              {available.length === 0 ? (
                <Alert tone="warning">Este restaurante ainda não configurou as formas de pagamento.</Alert>
              ) : (
                // Três colunas desde o celular. O que explica cada forma
                // saiu de dentro do botão e virou uma linha só, embaixo,
                // falando da escolhida: "Pague agora pelo QR, aqui mesmo"
                // não cabe num terço de tela, e repetido três vezes era
                // mais texto do que escolha.
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento">
                  {available.map((m) => {
                    const info = fichaDoPagamento(m);
                    return (
                      <label
                        key={m}
                        className={cn(
                          "flex cursor-pointer flex-col items-center gap-1 rounded-control border px-2 py-2.5 text-center",
                          method === m ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong",
                        )}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={m}
                          checked={method === m}
                          onChange={() => {
                            setMethod(m);
                            setMissingPayment(false);
                          }}
                          className="sr-only"
                        />
                        <info.Icon className="size-5 shrink-0 text-brand" aria-hidden="true" />
                        <span className="text-sm font-bold">{info.title}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {method && <p className="text-sm leading-snug text-muted">{fichaDoPagamento(method).text}</p>}
              {(err.paymentMethod || missingPayment) && (
                <p className="text-sm font-bold text-danger">{err.paymentMethod ?? "Escolha como você vai pagar."}</p>
              )}

              {method === "PIX" && restaurant.pix && (
                <div className="rounded-control border border-line bg-surface-2 p-4">
                  <p className="text-sm text-muted">Chave Pix</p>
                  <p className="mt-0.5 font-mono text-lg font-bold break-all">{restaurant.pix.display}</p>
                  {restaurant.pix.holder && <p className="mt-1 text-sm text-muted">Nome: {restaurant.pix.holder}</p>}
                  <p className="mt-2 text-sm font-semibold text-brand">
                    Ao fazer o pedido, a chave já fica copiada. Pague no app do banco e mande o comprovante na conversa do WhatsApp.
                  </p>
                </div>
              )}

              {method === "CARD" && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-bold">Crédito ou débito?</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo do cartão">
                    {(["CREDIT", "DEBIT"] as CardType[]).map((c) => (
                      <label key={c} className={chipClasses(cardType === c)}>
                        <input
                          type="radio"
                          name="cardType"
                          value={c}
                          required
                          checked={cardType === c}
                          onChange={() => setCardType(c)}
                          className="size-4 accent-brand"
                        />
                        {cardTypeLabel[c]}
                      </label>
                    ))}
                  </div>
                  {err.cardType && <p className="text-sm text-danger">{err.cardType}</p>}
                </div>
              )}

              {/* Troco só na entrega: o entregador sai com a maleta e
                  precisa levar o dinheiro certo. Quem retira paga no
                  balcão, onde tem caixa -- perguntar ali é um passo a
                  mais por uma informação que ninguém usa. */}
              {method === "CASH" && type === "DELIVERY" && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-bold">Precisa de troco?</p>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Troco">
                    {(
                      [
                        ["nao", "Não preciso"],
                        ["sim", "Sim, preciso"],
                      ] as const
                    ).map(([value, label]) => (
                      <label key={value} className={chipClasses(needsChange === value)}>
                        <input
                          type="radio"
                          name="needsChange"
                          value={value}
                          checked={needsChange === value}
                          onChange={() => setNeedsChange(value)}
                          className="size-4 accent-brand"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {err.needsChange && <p className="text-sm text-danger">{err.needsChange}</p>}
                  {needsChange === "sim" && (
                    <Field label="Troco para quanto?" htmlFor="changeFor" error={err.changeFor} hint={`O total é ${formatCents(total)}.`} className="sm:max-w-xs">
                      <MoneyInput id="changeFor" name="changeFor" required defaultValue={state.values?.changeFor ?? ""} placeholder="100,00" aria-invalid={!!err.changeFor} />
                    </Field>
                  )}
                </div>
              )}
            </Card>

            <Card className="flex flex-col gap-4">
              <Field label="Observações do pedido" htmlFor="notes" error={err.notes} hint="Opcional. Ex.: portão, interfone, ponto da carne.">
                <Textarea id="notes" name="notes" maxLength={300} rows={2} defaultValue={state.values?.notes ?? ""} />
              </Field>
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-brand" />
                Lembrar meus dados neste aparelho
              </label>
            </Card>
          </Fragment>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[5.75rem]">
          <Card className="flex flex-col gap-4 p-5">
            <div>
              <p className="text-sm text-muted">Pedido em</p>
              <p className="font-extrabold">{restaurant.name}</p>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {cart.items.map((i) => (
                <li key={i.key} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-bold">{i.quantity}x</span> {i.name}
                    {i.optionsText && <span className="block text-ink/80">{i.optionsText}</span>}
                    {i.notes && <span className="block text-muted">Obs.: {i.notes}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatCents(i.unitPriceCents * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <Link href={`/restaurante/${restaurant.slug}`} className="text-sm font-bold text-brand hover:underline">
              Adicionar mais itens
            </Link>
            <dl className="flex flex-col gap-1.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums">{formatCents(subtotal)}</dd>
              </div>
              {type === "DELIVERY" && (
                <div className="flex justify-between">
                  <dt className="text-muted">Taxa de entrega</dt>
                  <dd className="tabular-nums">{fee > 0 ? formatCents(fee) : "Grátis"}</dd>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatCents(total)}</dd>
              </div>
            </dl>
            {method && (
              <div className="rounded-control border border-line bg-surface-2 p-3 text-sm">
                <p className="font-bold">
                  Pagamento: {method === "PIX" ? "Pix" : method === "CARD" ? `Cartão${cardType ? ` de ${cardTypeLabel[cardType].toLowerCase()}` : ""}` : "Dinheiro"}
                </p>
                <p className="text-muted">
                  {method === "PIX"
                    ? restaurant.pixOnline
                      ? "O QR do Pix aparece na próxima tela."
                      : "A chave é copiada ao fazer o pedido."
                    : type === "DELIVERY"
                      ? "Você paga ao receber o pedido."
                      : "Você paga na retirada."}
                </p>
              </div>
            )}
            {missing > 0 && <Alert tone="warning">Faltam {formatCents(missing)} para o pedido mínimo.</Alert>}
            {!restaurant.open && <Alert tone="warning">O restaurante está fechado agora.</Alert>}
            {staleNotice}
            {/* o aviso também fica aqui: no celular, o topo do formulário está longe do botão */}
            {(firstError || missingPayment) && <Alert tone="danger">{firstError ?? "Escolha como você vai pagar."}</Alert>}
            {/* Duas coisas verdadeiras e fáceis de confundir, por isso em duas
                linhas curtas em vez de uma caixa colorida:

                1. o pedido é gravado no sistema assim que o cliente confirma,
                   e daí já aparece no painel e na impressora do restaurante;
                2. o WhatsApp abre em seguida com o pedido escrito, e ainda
                   falta o cliente tocar em enviar ali.

                O texto mais antigo dizia só a 2, como se o pedido dependesse
                do envio — assustava. A versão seguinte disse só a 1, e o
                cliente fechava o WhatsApp sem mandar nada. Agora diz as duas,
                na ordem em que acontecem. */}
            {restaurant.fullDelivery ? (
              /* no 100% Delivery não há WhatsApp no caminho: o que o cliente
                 precisa saber é que ele acompanha tudo na tela seguinte, e
                 que o pedido só vai para a cozinha depois de pago */
              <p className="text-sm leading-snug text-muted">
                Ao confirmar, você vai para a{" "}
                <strong className="font-bold text-ink">tela do seu pedido</strong>
                {method === "PIX" ? ", com o QR do Pix. O restaurante recebe assim que o pagamento cair" : ". O restaurante recebe na hora"}
                , e de lá você acompanha cada passo e fala com eles.
              </p>
            ) : (
              <p className="text-sm leading-snug text-muted">
                Ao confirmar, <strong className="font-bold text-ink">seu pedido já entra no restaurante</strong>. Em seguida o
                WhatsApp abre com o pedido escrito: <strong className="font-bold text-ink">toque em enviar</strong> para falar
                com eles e acompanhar.
              </p>
            )}
            <SubmitButton size="lg" pendingText="Enviando pedido..." disabled={missing > 0 || !restaurant.open || stale.length > 0} className="w-full justify-between">
              <span>Fazer pedido</span>
              <span className="tabular-nums">{formatCents(total)}</span>
            </SubmitButton>
            <p className="text-center text-xs text-faint">Os valores são conferidos pelo restaurante na hora do pedido.</p>
          </Card>
        </aside>
      </form>

      {/* revisão: a mesma folha do cardápio, para conferir tudo antes de confirmar */}
      <dialog
        ref={reviewRef}
        onClick={(e) => e.target === reviewRef.current && reviewRef.current?.close()}
        className="mx-auto mt-auto mb-0 max-h-[94dvh] w-full max-w-lg overflow-hidden rounded-t-[1.75rem] bg-surface p-0 text-ink backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-[sheet-up_0.28s_ease-out] sm:my-auto sm:rounded-card"
        aria-label="Confira seu pedido"
      >
        {review && (
          <div className="flex max-h-[94dvh] flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="text-xl font-extrabold">Confira seu pedido</h2>
              <button
                type="button"
                onClick={() => reviewRef.current?.close()}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-ink hover:bg-surface-3"
                aria-label="Fechar"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain p-5">
              <ul className="flex flex-col gap-3">
                {cart.items.map((i) => (
                  <li key={i.key} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-bold">{i.name}</span>
                      {i.optionsText && <span className="block text-sm text-ink/80">{i.optionsText}</span>}
                      {i.notes && <span className="block text-sm text-muted">Obs.: {i.notes}</span>}
                      <span className="block text-sm text-muted">
                        {i.quantity}x {formatCents(i.unitPriceCents)}
                      </span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{formatCents(i.unitPriceCents * i.quantity)}</span>
                  </li>
                ))}
              </ul>

              <dl className="flex flex-col gap-1.5 border-t border-line pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular-nums">{formatCents(subtotal)}</dd>
                </div>
                {type === "DELIVERY" && (
                  <div className="flex justify-between">
                    <dt className="text-muted">Entrega</dt>
                    <dd className="tabular-nums">{fee > 0 ? formatCents(fee) : "Grátis"}</dd>
                  </div>
                )}
                <div className="flex justify-between text-lg font-extrabold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatCents(total)}</dd>
                </div>
              </dl>

              {/* O número em destaque, antes de confirmar.
                  É o último momento em que o cliente ainda pode consertar
                  sozinho. Depois do pedido criado, número errado vira
                  aviso que não chega e ninguém no balcão sabe por quê:
                  a uazapi só responde "is not on WhatsApp". */}
              <div className="rounded-control border border-line bg-surface-2 p-4">
                <p className="text-sm font-bold">Avisaremos neste WhatsApp</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xl font-extrabold tabular-nums">{review.whatsapp}</p>
                  <button
                    type="button"
                    onClick={corrigirNumero}
                    className="rounded-control border border-line px-3 py-1.5 text-sm font-bold text-brand hover:border-line-strong"
                  >
                    Corrigir
                  </button>
                </div>
              </div>

              <div className="rounded-control border border-line bg-surface-2 p-4 text-sm">
                <p className="font-bold">{type === "DELIVERY" ? "Endereço da entrega" : "Retirada"}</p>
                {review.place.map((line) => (
                  <p key={line} className="text-muted">
                    {line}
                  </p>
                ))}
                <p className="mt-2 font-bold">Pagamento</p>
                <p className="text-muted">{review.payment}</p>
                {review.notes && (
                  <>
                    <p className="mt-2 font-bold">Observações</p>
                    <p className="text-muted">{review.notes}</p>
                  </>
                )}
              </div>
            </div>

            {/* ações fixas embaixo, sempre à mão do polegar */}
            <div className="flex flex-col gap-2 border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <Button size="lg" onClick={confirmOrder} className="w-full justify-between">
                <span>Confirmar pedido</span>
                <span className="tabular-nums">{formatCents(total)}</span>
              </Button>
              <Button size="lg" variant="ghost" onClick={() => reviewRef.current?.close()} className="w-full">
                Voltar e editar
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
