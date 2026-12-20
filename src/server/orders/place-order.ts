import "server-only";

import { randomBytes } from "node:crypto";

import { z } from "zod";

import type { OrderStatus, OrderType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { formatCents, todayKey } from "@/lib/format";
import { isOpenNow, soRetirada } from "@/lib/opening-hours";
import { acceptsAddons, addonProblems, addonsPrice, addonsText, MAX_POR_ADDON, type Addon } from "@/lib/addons";
import { optionsPrice, optionsText, selectionProblems } from "@/lib/options";
import { flavorSlots, flavorsText, pizzaPrice, pizzaProblems, type PizzaFlavor } from "@/lib/pizza";
import { optionalText, parseMoneyToCents, phone, text } from "@/lib/validation";
import { prontoParaCobrar } from "@/server/pagamentos/conta";
import { queueNewOrderMessages } from "@/server/whatsapp/queue";
import { areaDoPedido } from "@/lib/area-de-entrega";

// Criação do pedido feito pelo cliente no site. Nada que vem do navegador é
// confiado: preço, taxa, disponibilidade e se o restaurante está aberto são
// conferidos aqui, com os dados do banco.
//
// Dois fluxos terminam aqui, e a diferença entre eles é pequena de
// propósito: o carrinho, o endereço, o preço e as regras do cardápio são
// conferidos do mesmo jeito nos dois. O que muda é só o fim.
//
// - WhatsApp (o de sempre): o pedido nasce e o cliente leva a conversa para
//   o WhatsApp do restaurante. No Pix, ele copia a chave e manda o
//   comprovante por lá.
// - 100% Delivery: o pedido nasce aguardando pagamento, o Pix é cobrado na
//   conta do próprio restaurante pelo Mercado Pago, e nada sai pelo
//   WhatsApp -- o cliente acompanha e conversa na própria página do pedido.

const MAX_LINES = 40;
const MAX_QTY = 50;
const RECENT_WINDOW_MS = 10 * 60 * 1000;
const MAX_RECENT_ORDERS = 5;

export class OrderError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

const itemsSchema = z
  .array(
    z.object({
      productId: z.string({ error: "Item inválido no carrinho." }).min(1, "Item inválido no carrinho.").max(40, "Item inválido no carrinho."),
      quantity: z
        .number({ error: "Quantidade inválida." })
        .int("Quantidade inválida.")
        .min(1, "Quantidade inválida.")
        .max(MAX_QTY, `Quantidade acima do permitido (máximo ${MAX_QTY} de cada).`),
      notes: z.string().trim().max(140, "Observação muito longa.").optional().default(""),
      optionIds: z.array(z.string().max(40), { error: "Opção inválida no carrinho." }).max(30).optional().default([]),
      flavorIds: z.array(z.string().max(40), { error: "Sabor inválido no carrinho." }).max(10).optional().default([]),
      addons: z
        .array(
          z.object({
            productId: z.string().min(1).max(40),
            quantity: z.number().int().min(1).max(MAX_POR_ADDON),
          }),
          { error: "Acompanhamento inválido no carrinho." },
        )
        .max(20)
        .optional()
        .default([]),
    }),
    { error: "Carrinho inválido." },
  )
  .min(1, "Seu carrinho está vazio.")
  .max(MAX_LINES, "Pedido com itens demais.");

export const checkoutSchema = z
  .object({
    customerName: text("Informe seu nome.", 80),
    customerWhatsapp: phone,
    type: z.enum(["DELIVERY", "PICKUP"], { error: "Escolha entrega ou retirada." }),
    street: optionalText(120),
    number: optionalText(20),
    complement: optionalText(80),
    neighborhood: optionalText(80),
    reference: optionalText(120),
    // O pino que o cliente marcou no mapa, quando marcou.
    //
    // É o que faz a rota chegar na porta e não na quadra: o mapa aberto
    // não tem os números das casas de cidade pequena, e quem sabe onde é
    // a porta é quem mora nela.
    destinoLat: z.coerce.number().min(-90).max(90).optional().catch(undefined),
    destinoLng: z.coerce.number().min(-180).max(180).optional().catch(undefined),
    notes: optionalText(300),
    paymentMethod: z.enum(["PIX", "CARD", "CASH"], { error: "Escolha a forma de pagamento." }),
    cardType: z.enum(["CREDIT", "DEBIT"]).optional().catch(undefined),
    needsChange: z.enum(["nao", "sim"]).optional().catch(undefined),
    changeFor: optionalText(20),
  })
  .superRefine((v, ctx) => {
    // Crédito ou débito deixou de travar o pedido.
    //
    // Em 24/11/2026 um cliente respondeu "manda a máquina" e a Lia
    // perguntou "crédito ou débito?" cinco vezes em quarenta minutos. Ele
    // nunca respondeu -- porque para ele a resposta já tinha sido dada:
    // leva a maquininha que eu escolho aí. O pedido morreu, e ele ficou
    // mandando "cadê a salada".
    //
    // Quem decide isso é o dedo na maquininha, na porta. O `paymentText`
    // já escreve só "Cartão" quando não há tipo, e o entregador sai com a
    // máquina do mesmo jeito -- ela faz os dois.
    //
    // No site continua sendo escolhido, porque lá é um toque e a
    // informação ajuda: quem obriga é o próprio formulário.
    // Troco é coisa da entrega: o entregador sai com a maleta e precisa
    // levar o dinheiro certo. Quem retira paga no balcão, onde tem caixa
    // -- exigir a resposta ali era travar o pedido por um dado que
    // ninguém ia usar.
    if (v.paymentMethod === "CASH" && v.type === "DELIVERY") {
      if (!v.needsChange) ctx.addIssue({ code: "custom", path: ["needsChange"], message: "Diga se precisa de troco." });
      if (v.needsChange === "sim") {
        const cents = parseMoneyToCents(v.changeFor);
        if (cents === null || Number.isNaN(cents) || cents <= 0 || cents > 10_000_00) {
          ctx.addIssue({ code: "custom", path: ["changeFor"], message: "Informe para quanto é o troco. Ex.: 100,00" });
        }
      }
    }
    if (v.type !== "DELIVERY") return;
    if (!v.street) ctx.addIssue({ code: "custom", path: ["street"], message: "Informe a rua." });
    if (!v.number) ctx.addIssue({ code: "custom", path: ["number"], message: "Informe o número (ou s/n)." });
    if (!v.neighborhood) ctx.addIssue({ code: "custom", path: ["neighborhood"], message: "Informe o bairro." });
    // Em Presidente Figueiredo o endereço sozinho não basta: rua sem placa,
    // casa sem número na fachada, e o entregador acaba ligando para o
    // cliente no meio da rua. A referência é o que resolve isso antes de
    // sair, então ela é pedida como o resto do endereço.
    if (!v.reference) {
      ctx.addIssue({ code: "custom", path: ["reference"], message: "Informe um ponto de referência. Ex.: casa azul ao lado da farmácia." });
    }
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export function parseItems(raw: unknown) {
  let data: unknown;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new OrderError("Não consegui ler o carrinho. Atualize a página e tente de novo.");
  }
  const parsed = itemsSchema.safeParse(data);
  if (!parsed.success) throw new OrderError(parsed.error.issues[0]?.message ?? "Carrinho inválido.");
  return parsed.data;
}

/** código público do pedido (vai no link de acompanhamento): difícil de adivinhar */
function orderCode() {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(12), (b) => alphabet[b % alphabet.length]).join("");
}

export type OrderItems = z.infer<typeof itemsSchema>;

/**
 * Confere o pedido e calcula os valores, sem gravar nada.
 *
 * É a primeira metade do `placeOrder`, separada para o Menu Fácil IA ler
 * o resumo ao cliente antes de criar: o total que ela mostra é este, o
 * mesmo que o pedido vai ter.
 */
/** o bairro do cliente na lista do restaurante, comparando sem acento nem caixa */
// o casamento do bairro com a área vive em lib/area-de-entrega, com teste
export { areaDoPedido };

export async function prepararPedido(params: {
  slug: string;
  input: CheckoutInput;
  items: OrderItems;
  /**
   * Itens acrescentados a um pedido que já existe (a Lia, no WhatsApp):
   * só o preço e a conferência dos itens valem. O mínimo e o freio de
   * pedidos seguidos já foram vistos quando o pedido foi feito.
   */
  acrescimo?: boolean;
}) {
  const { input, items } = params;

  const restaurant = await db.restaurant.findUnique({
    where: { slug: params.slug },
    include: {
      openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
      deliveryAreas: { where: { active: true }, select: { id: true, name: true, apelidos: true, feeCents: true } },
    },
  });
  if (!restaurant || restaurant.status !== "ACTIVE") throw new OrderError("Este restaurante não está recebendo pedidos.");
  if (!isOpenNow(restaurant.openMode, restaurant.openingHours)) {
    throw new OrderError("O restaurante fechou agora há pouco. Seu carrinho continua guardado.");
  }
  const type = input.type as OrderType;
  if (type === "DELIVERY" && !restaurant.deliveryEnabled) throw new OrderError("Este restaurante não faz entrega.", "type");
  // Entrega pausada agora. A tela já esconde o botão, mas quem estava com o
  // checkout aberto quando o balcão pausou ainda tem o formulário antigo na
  // mão -- e esse pedido entraria para entregar com ninguém para entregar.
  if (type === "DELIVERY" && soRetirada(restaurant.pickupOnlyUntil)) {
    throw new OrderError("O restaurante pausou as entregas por enquanto e está só com retirada no balcão.", "type");
  }
  if (type === "PICKUP" && !restaurant.pickupEnabled) throw new OrderError("Este restaurante não tem retirada no local.", "type");
  const method = input.paymentMethod;
  // o recurso é liberado pelo admin e ligado pelo dono: as duas coisas
  // valem, e quem confere é aqui, não a tela
  const cemPorCento = restaurant.fullDeliveryEnabled && restaurant.deliveryMode === "FULL_DELIVERY";
  // No 100% Delivery o Pix é o do Mercado Pago, na conta do próprio
  // restaurante -- não a chave copiada à mão. Sem conta ligada não há Pix
  // para oferecer, porque não haveria para onde mandar comprovante nenhum.
  const pixAceito = method !== "PIX" ? false : cemPorCento ? await prontoParaCobrar(restaurant.id) : !!restaurant.pixKey;
  const accepted = method === "PIX" ? pixAceito : method === "CARD" ? restaurant.acceptsCard : restaurant.acceptsCash;
  if (!accepted) throw new OrderError("O restaurante não aceita essa forma de pagamento. Escolha outra.", "paymentMethod");

  // produtos: deste restaurante, disponíveis, em categoria visível
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await db.product.findMany({
    where: { id: { in: ids }, restaurantId: restaurant.id },
    select: {
      id: true,
      name: true,
      priceCents: true,
      promoPriceCents: true,
      available: true,
      pizzaFlavors: true,
      allowAddons: true,
      category: { select: { active: true, somenteSalao: true } },
      optionGroups: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          minSelect: true,
          maxSelect: true,
          halfHalf: true,
          halfFromOptionId: true,
          options: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, priceCents: true, available: true } },
        },
      },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  // sabores de pizza: só busca o catálogo se alguma linha for pizza montada
  const temPizza = items.some((i) => flavorSlots(byId.get(i.productId) ?? {}));
  const flavors: PizzaFlavor[] = temPizza
    ? (
        await db.product.findMany({
          where: { restaurantId: restaurant.id, category: { pizzaFlavors: true, active: true } },
          orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
          select: {
            id: true,
            name: true,
            description: true,
            priceCents: true,
            promoPriceCents: true,
            available: true,
            category: { select: { id: true, name: true } },
            // o primeiro grupo de opções do sabor é a tabela de tamanhos
            optionGroups: {
              orderBy: { sortOrder: "asc" },
              take: 1,
              select: { options: { orderBy: { sortOrder: "asc" }, select: { name: true, priceCents: true, available: true } } },
            },
          },
        })
      ).map((f) => ({
        id: f.id,
        name: f.name,
        description: f.description,
        priceCents: f.promoPriceCents ?? f.priceCents,
        available: f.available,
        sizes: (f.optionGroups[0]?.options ?? []).map((o) => ({ name: o.name, priceCents: o.priceCents, available: o.available })),
        categoryId: f.category.id,
        categoryName: f.category.name,
      }))
    : [];

  // Acompanhamentos: só busca o catálogo se alguma linha trouxer escolha.
  //
  // O preço vem daqui, do banco, e não do carrinho -- é o mesmo arroz da
  // seção Acompanhamentos, pelo mesmo preço. Um carrinho adulterado que
  // mande "arroz por R$ 0" não muda nada: este valor é o que entra na conta.
  const temAddon = items.some((i) => i.addons.length > 0);
  const addons: Addon[] = temAddon
    ? (
        await db.product.findMany({
          where: { restaurantId: restaurant.id, category: { addons: true, active: true } },
          orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }],
          select: { id: true, name: true, priceCents: true, promoPriceCents: true, available: true },
        })
      ).map((a) => ({
        id: a.id,
        name: a.name,
        priceCents: a.promoPriceCents ?? a.priceCents,
        available: a.available,
      }))
    : [];

  const lines = items.map((item) => {
    const product = byId.get(item.productId);
    // a seção só do salão não é pedida pelo link nem pelo WhatsApp: ela
    // é a taxa de embalagem, que o garçom lança na comanda
    if (!product || !product.category.active || product.category.somenteSalao) {
      throw new OrderError("Um item do carrinho saiu do cardápio. Confira o carrinho e tente de novo.");
    }
    if (!product.available) throw new OrderError(`"${product.name}" esgotou. Tire do carrinho para continuar.`);
    // opções conferidas com o banco: o preço vem daqui, não do carrinho
    const problems = selectionProblems(product.optionGroups, item.optionIds);
    if (problems.length) {
      throw new OrderError(`"${product.name}" mudou no cardápio (${problems[0]}). Tire do carrinho e escolha de novo.`);
    }

    // pizza montada: os sabores também são conferidos aqui, e o preço é o do
    // mais caro entre eles — nunca a soma nem a média
    const slots = flavorSlots(product);
    // o tamanho vem do primeiro grupo de opções do montador
    const sizeName = slots ? (product.optionGroups[0]?.options.find((o) => item.optionIds.includes(o.id))?.name ?? null) : null;
    if (slots) {
      const pizzaRuins = pizzaProblems(flavors, item.flavorIds, slots, sizeName);
      if (pizzaRuins.length) throw new OrderError(`"${product.name}": ${pizzaRuins[0]}`);
    } else if (item.flavorIds.length) {
      throw new OrderError(`"${product.name}" não é uma pizza de sabores. Tire do carrinho e escolha de novo.`);
    }

    // acompanhamento só entra em prato que o restaurante liberou para isso
    if (item.addons.length && !acceptsAddons(product)) {
      throw new OrderError(`"${product.name}" não aceita acompanhamento. Tire do carrinho e escolha de novo.`);
    }
    const addonsRuins = addonProblems(addons, item.addons);
    if (addonsRuins.length) throw new OrderError(`"${product.name}": ${addonsRuins[0]}`);

    const base = slots ? pizzaPrice(flavors, item.flavorIds, sizeName) : (product.promoPriceCents ?? product.priceCents);
    const unit = base + optionsPrice(product.optionGroups, item.optionIds) + addonsPrice(addons, item.addons);
    const escolhas = [
      slots ? flavorsText(flavors, item.flavorIds, slots) : null,
      optionsText(product.optionGroups, item.optionIds),
      addonsText(addons, item.addons),
    ].filter(Boolean);

    return {
      productId: product.id,
      productName: product.name,
      optionsText: escolhas.length ? escolhas.join(" · ") : null,
      unitPriceCents: unit,
      quantity: item.quantity,
      notes: item.notes || null,
      totalCents: unit * item.quantity,
    };
  });

  const subtotalCents = lines.reduce((sum, l) => sum + l.totalCents, 0);
  if (!params.acrescimo && subtotalCents < restaurant.minOrderCents) {
    throw new OrderError(`O pedido mínimo deste restaurante é ${formatCents(restaurant.minOrderCents)}.`);
  }
  // A taxa nunca vem do formulário: ou é a do bairro escolhido, ou é a
  // única do restaurante. Com a lista cadastrada, bairro de fora dela não
  // passa daqui -- é esta linha que impede o pedido que o balcão não tem
  // como entregar.
  const area = type === "DELIVERY" ? areaDoPedido(restaurant.deliveryAreas, input.neighborhood) : null;
  if (type === "DELIVERY" && restaurant.deliveryAreas.length > 0 && !area) {
    throw new OrderError("Ainda não entregamos neste bairro. Dá para retirar no local.", "neighborhood");
  }
  const deliveryFeeCents = type === "DELIVERY" ? (area ? area.feeCents : restaurant.deliveryFeeCents) : 0;
  const totalCents = subtotalCents + deliveryFeeCents;

  // Na retirada o troco não existe, mesmo que venha preenchido: o campo
  // some da tela quando a pessoa troca entrega por retirada, e o que
  // ficou do caminho anterior não pode virar "troco para R$ 100" na
  // comanda de quem vai pagar no balcão.
  const changeForCents =
    method === "CASH" && type === "DELIVERY" && input.needsChange === "sim"
      ? parseMoneyToCents(input.changeFor)
      : null;
  if (changeForCents !== null && changeForCents < totalCents) {
    throw new OrderError(`O troco precisa ser para um valor igual ou maior que o total (${formatCents(totalCents)}).`, "changeFor");
  }
  // Pix: espera o pagamento; cartão e dinheiro: pagos na entrega ou no balcão
  const initialStatus: OrderStatus = method === "PIX" ? "AWAITING_PAYMENT" : "NEW";

  // freio contra envio repetido/abuso: poucos pedidos por WhatsApp em 10 min
  const recent = params.acrescimo
    ? 0
    : await db.order.count({
        where: { customerWhatsapp: input.customerWhatsapp, createdAt: { gte: new Date(Date.now() - RECENT_WINDOW_MS) } },
      });
  if (recent >= MAX_RECENT_ORDERS) {
    throw new OrderError("Você fez vários pedidos em pouco tempo. Aguarde alguns minutos ou fale com o restaurante.");
  }

  return { restaurant, type, method, cemPorCento, lines, subtotalCents, deliveryFeeCents, totalCents, changeForCents, initialStatus };
}

export async function placeOrder(params: {
  slug: string;
  input: CheckoutInput;
  items: OrderItems;
  /** anotado pelo Menu Fácil IA no WhatsApp, e não pelo cliente no site */
  pelaIa?: boolean;
}) {
  const { input } = params;
  const { restaurant, type, method, cemPorCento, lines, subtotalCents, deliveryFeeCents, totalCents, changeForCents, initialStatus } =
    await prepararPedido(params);

  const order = await db.$transaction(async (tx) => {
    const customer = await tx.customer.upsert({
      where: { whatsapp: input.customerWhatsapp },
      update: { name: input.customerName },
      create: { name: input.customerName, whatsapp: input.customerWhatsapp },
    });
    const address =
      type === "DELIVERY"
        ? await tx.address.create({
            data: {
              customerId: customer.id,
              street: input.street!,
              number: input.number!,
              complement: input.complement,
              neighborhood: input.neighborhood!,
              reference: input.reference,
              city: restaurant.city,
            },
          })
        : null;

    const today = todayKey();
    // número da comanda: recomeça em 1 a cada dia, como a comanda de papel.
    // Tudo numa instrução só, que trava a linha do restaurante: dois pedidos
    // ao mesmo tempo nunca saem com o mesmo número.
    const [{ orderSeq }] = await tx.$queryRaw<{ orderSeq: number }[]>`
      UPDATE "Restaurant"
      SET "orderSeq" = CASE WHEN "orderSeqDay" = ${today} THEN "orderSeq" + 1 ELSE 1 END,
          "orderSeqDay" = ${today}
      WHERE id = ${restaurant.id}
      RETURNING "orderSeq"
    `;

    const created = await tx.order.create({
      data: {
        restaurantId: restaurant.id,
        number: orderSeq,
        code: orderCode(),
        customerId: customer.id,
        customerName: input.customerName,
        customerWhatsapp: input.customerWhatsapp,
        addressId: address?.id,
        deliveryStreet: address?.street,
        deliveryNumber: address?.number,
        deliveryComplement: address?.complement,
        deliveryNeighborhood: address?.neighborhood,
        deliveryReference: address?.reference,
        // o pino do cliente já vem pronto: não há o que traduzir depois
        destinoLat: type === "DELIVERY" ? (input.destinoLat ?? null) : null,
        destinoLng: type === "DELIVERY" ? (input.destinoLng ?? null) : null,
        destinoEm: type === "DELIVERY" && input.destinoLat != null ? new Date() : null,
        type,
        origin: cemPorCento ? "FULL_DELIVERY" : "WHATSAPP",
        paymentMethod: method,
        status: initialStatus,
        notes: input.notes,
        subtotalCents,
        deliveryFeeCents,
        totalCents,
        items: { create: lines },
        feitoPelaIa: params.pelaIa === true,
        statusEvents: { create: { status: initialStatus, note: params.pelaIa ? "Pedido anotado pela IA no WhatsApp" : "Pedido feito pelo site" } },
        payment: {
          create: {
            method,
            status: "PENDING",
            provider: cemPorCento && method === "PIX" ? "MERCADO_PAGO" : "MANUAL",
            amountCents: totalCents,
            // a chave Pix é o retrato do que foi mostrado ao cliente; no
            // 100% Delivery não há chave na tela, o QR vem do Mercado Pago
            ...(method === "PIX" && !cemPorCento ? { pixKey: restaurant.pixKey, pixKeyType: restaurant.pixKeyType } : {}),
            cardType: method === "CARD" ? (input.cardType ?? null) : null,
            changeForCents,
          },
        },
      },
      include: { items: true, payment: { select: { cardType: true, changeForCents: true } } },
    });

    // as instruções do Pix entram na fila junto com o pedido; ao restaurante,
    // o pedido chega pelo WhatsApp do próprio cliente (página do pedido).
    // No 100% Delivery nada disso acontece: o cliente paga na própria
    // página, e mandar instruções de Pix por fora faria ele pagar duas vezes
    if (!cemPorCento) await queueNewOrderMessages(tx, { order: created, restaurant });
    return created;
  });

  return order;
}
