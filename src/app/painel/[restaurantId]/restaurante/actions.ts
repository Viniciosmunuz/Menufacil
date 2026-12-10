"use server";

import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";

import type { OpenMode } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { TIME_PATTERN, fimDoTurno, soRetirada } from "@/lib/opening-hours";
import { isPixKeyType, normalizePixKey } from "@/lib/pix";
import { temaValido } from "@/lib/temas";
import {
  checkbox,
  fieldErrors,
  formObject,
  optionalPhone,
  optionalState,
  optionalText,
  parseMoneyToCents,
  text,
  type FieldErrors,
} from "@/lib/validation";
import { requireRestaurantAccess, type RestaurantAccess } from "@/server/auth/dal";
import { derrubarCardapio } from "@/server/public/restaurants";
import { panelAudit } from "@/server/panel";
import { activationChecklist } from "@/server/restaurants/checklist";
import { setFlavorCategories, syncPizzaProducts } from "@/server/restaurants/pizza";
import { ImageError, deleteImage, hasFile, saveImage } from "@/server/storage";

// "Meu restaurante": cada bloco da tela salva separado. Todas as ações
// conferem o acesso ao restaurante (dono dele ou admin) antes de tudo.

export type SectionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
  savedAt?: number;
};

type Parsed<T> = { data: T } | { state: SectionState };

function parse<T extends z.ZodType>(schema: T, formData: FormData): Parsed<z.infer<T>> {
  const values = formObject(formData);
  const result = schema.safeParse(values);
  if (!result.success) return { state: { fieldErrors: fieldErrors(result.error), values } };
  return { data: result.data };
}

async function access(formData: FormData) {
  return requireRestaurantAccess(String(formData.get("restaurantId") ?? ""));
}

/**
 * Seção salva: atualiza o painel e derruba o cardápio guardado.
 *
 * Toda seção desta tela muda o que o cliente vê no link -- horário,
 * bairro de entrega, forma de pagamento, nome da casa. Sem derrubar o
 * cache, a mudança levaria até um minuto para chegar nele.
 *
 * **Com `await`, e não solta.** Na primeira versão isto era
 * `void derrubarCardapio(...)`: a promessa ficava correndo sozinha e o
 * `revalidateTag` acabava rodando depois que a ação já tinha terminado,
 * fora do contexto dela. O Next recusa -- "can't be called during
 * render" -- e o cardápio não era derrubado. Apareceu em produção no
 * primeiro fim de semana da Lia, ao salvar a tela do restaurante.
 */
async function saved(acc: RestaurantAccess): Promise<SectionState> {
  await derrubarCardapio(acc.restaurant.slug);
  refresh();
  return { ok: true, savedAt: Date.now() };
}

// ---- Informações e fotos ------------------------------------------------

const infoSchema = z.object({
  name: text("Informe o nome do restaurante.", 80),
  removeLogo: checkbox,
  removeCover: checkbox,
});

export async function saveInfo(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(infoSchema, formData);
  if ("state" in parsed) return parsed.state;
  const { name, removeLogo, removeCover } = parsed.data;

  const current = await db.restaurant.findUniqueOrThrow({
    where: { id: acc.restaurant.id },
    select: { logoUrl: true, coverUrl: true },
  });

  const logo = formData.get("logo");
  const cover = formData.get("cover");
  let logoUrl = removeLogo ? null : current.logoUrl;
  let coverUrl = removeCover ? null : current.coverUrl;
  try {
    if (hasFile(logo)) logoUrl = await saveImage({ restaurantId: acc.restaurant.id, kind: "logo", file: logo });
    if (hasFile(cover)) coverUrl = await saveImage({ restaurantId: acc.restaurant.id, kind: "cover", file: cover });
  } catch (error) {
    if (error instanceof ImageError) return { error: error.message, values: formObject(formData) };
    throw error;
  }

  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: { name, logoUrl, coverUrl } });
  if (logoUrl !== current.logoUrl) await deleteImage(current.logoUrl);
  if (coverUrl !== current.coverUrl) await deleteImage(current.coverUrl);

  await panelAudit(acc, "restaurant.info", { name });
  return saved(acc);
}

// ---- Contato ------------------------------------------------------------

const contactSchema = z.object({
  whatsapp: optionalPhone,
  phone: optionalPhone,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || z.email().safeParse(v).success, "E-mail inválido."),
  instagram: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "") : null))
    .refine((v) => v === null || /^[A-Za-z0-9._]{1,30}$/.test(v), "Use só o nome do perfil, por exemplo @meurestaurante."),
});

export async function saveContact(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(contactSchema, formData);
  if ("state" in parsed) return parsed.state;

  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: parsed.data });
  await panelAudit(acc, "restaurant.contact");
  return saved(acc);
}

// ---- Endereço -----------------------------------------------------------

const addressSchema = z.object({
  street: optionalText(120),
  number: optionalText(20),
  complement: optionalText(80),
  neighborhood: optionalText(80),
  city: text("Informe a cidade.", 80),
  state: optionalState,
  zipCode: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v.replace(/\D/g, "") : null))
    .refine((v) => v === null || /^\d{8}$/.test(v), "CEP com 8 números."),
});

export async function saveAddress(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(addressSchema, formData);
  if ("state" in parsed) return parsed.state;

  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: parsed.data });
  await panelAudit(acc, "restaurant.address");
  return saved(acc);
}

// ---- Horários -----------------------------------------------------------

const OPEN_MODES: OpenMode[] = ["AUTO", "OPEN", "CLOSED"];

export async function saveHours(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const values = formObject(formData);
  const errors: FieldErrors = {};

  const openMode = String(formData.get("openMode") ?? "AUTO") as OpenMode;
  if (!OPEN_MODES.includes(openMode)) errors.openMode = "Escolha uma opção.";

  const days = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const open = formData.get(`day${weekday}_open`) === "on";
    const opensAt = String(formData.get(`day${weekday}_opensAt`) ?? "");
    const closesAt = String(formData.get(`day${weekday}_closesAt`) ?? "");
    if (open) {
      if (!TIME_PATTERN.test(opensAt) || !TIME_PATTERN.test(closesAt)) {
        errors[`day${weekday}`] = "Informe a hora de abrir e de fechar.";
      } else if (opensAt === closesAt) {
        errors[`day${weekday}`] = "A hora de abrir e de fechar não podem ser iguais.";
      }
    }
    return {
      weekday,
      closed: !open,
      opensAt: TIME_PATTERN.test(opensAt) ? opensAt : "18:00",
      closesAt: TIME_PATTERN.test(closesAt) ? closesAt : "23:00",
    };
  });
  if (Object.keys(errors).length) return { fieldErrors: errors, values };

  const restaurantId = acc.restaurant.id;
  await db.$transaction([
    db.restaurant.update({ where: { id: restaurantId }, data: { openMode } }),
    ...days.map((d) =>
      db.openingHour.upsert({
        where: { restaurantId_weekday: { restaurantId, weekday: d.weekday } },
        update: { opensAt: d.opensAt, closesAt: d.closesAt, closed: d.closed },
        create: { restaurantId, ...d },
      }),
    ),
  ]);
  await panelAudit(acc, "restaurant.hours", { openMode });
  return saved(acc);
}

/** botão rápido do início do painel: abrir/fechar agora ou voltar ao automático */
/**
 * Joga fora a tela inteira do painel, menu lateral e selos do alto
 * incluídos.
 *
 * O `refresh` sozinho não bastava. O painel guarda meio minuto de
 * navegação por aba (`staleTimes` no next.config), e nesse meio minuto
 * cabe o layout -- que é onde moram os selos de "Aberto" e da IA. Dava
 * para fechar a loja no botão, ver o cartão virar "Fechado manualmente"
 * e o selo do canto continuar verde, dizendo "Aberto", até os trinta
 * segundos passarem ou a janela recarregar. Foi o que ele viu em
 * 08/12/2026: os dois na mesma tela, discordando.
 *
 * Trinta segundos de atraso numa lista de pedidos não machucam ninguém.
 * No interruptor da casa, machucam: é a única coisa da tela que diz se
 * o restaurante está vendendo.
 */
function derrubarOPainel(restaurantId: string) {
  revalidatePath(`/painel/${restaurantId}`, "layout");
  refresh();
}

export async function setOpenMode(formData: FormData) {
  const acc = await access(formData);
  const openMode = String(formData.get("openMode") ?? "") as OpenMode;
  if (!OPEN_MODES.includes(openMode)) return;
  // Abrir ou fechar no botão limpa as conversas da IA, igual ao botão de
  // esquecer conversas da tela dela -- pedido dele em 15/11/2026: cada
  // expediente começa do zero, sem histórico, sem rascunho de pedido e sem
  // o silêncio de depois de chamar alguém. Pedido criado não é tocado.
  const [, conversa, rascunhos] = await db.$transaction([
    db.restaurant.update({ where: { id: acc.restaurant.id }, data: { openMode } }),
    db.iaMensagem.deleteMany({ where: { restaurantId: acc.restaurant.id } }),
    db.iaRascunho.deleteMany({ where: { restaurantId: acc.restaurant.id } }),
  ]);
  await panelAudit(acc, "restaurant.open_mode", { openMode, conversasApagadas: conversa.count, rascunhosApagados: rascunhos.count });
  // a mais urgente das invalidações: o dono fechou a loja no botão, e o
  // link não pode continuar aceitando pedido nem por um minuto
  await derrubarCardapio(acc.restaurant.slug);
  derrubarOPainel(acc.restaurant.id);
}

/**
 * Pausa e despausa a entrega, sem mexer na decisão permanente de fazê-la.
 *
 * O balcão liga isto quando o entregador sumiu ou a cozinha não dá conta --
 * situação de meia hora, não de configuração. Por isso não é um liga/desliga
 * guardado: grava-se ATÉ QUANDO vale, e o fim é o fechamento daquela noite.
 * Assim o modo se apaga sozinho e ninguém passa o dia seguinte sem entregar
 * por ter esquecido ligado.
 */
export async function alternarSoRetirada(formData: FormData) {
  const acc = await access(formData);
  const restaurant = await db.restaurant.findUniqueOrThrow({
    where: { id: acc.restaurant.id },
    select: { pickupOnlyUntil: true, openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } } },
  });

  // já ligado volta ao normal na hora; desligado vale até o fim do turno
  const ate = soRetirada(restaurant.pickupOnlyUntil) ? null : fimDoTurno(restaurant.openingHours);
  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: { pickupOnlyUntil: ate } });
  await panelAudit(acc, "restaurant.so_retirada", { ligado: ate !== null, ate: ate?.toISOString() ?? null });
  await derrubarCardapio(acc.restaurant.slug);
  derrubarOPainel(acc.restaurant.id);
}

// ---- Entrega e retirada -------------------------------------------------

const minutes = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 600), "Use minutos, de 0 a 600.");

const deliverySchema = z
  .object({
    deliveryEnabled: checkbox,
    pickupEnabled: checkbox,
    deliveryFee: z.string().optional(),
    minOrder: z.string().optional(),
    deliveryTimeMin: minutes,
    deliveryTimeMax: minutes,
  })
  .superRefine((v, ctx) => {
    if (!v.deliveryEnabled && !v.pickupEnabled) {
      ctx.addIssue({ code: "custom", path: ["pickupEnabled"], message: "Deixe pelo menos entrega ou retirada ligada." });
    }
    for (const key of ["deliveryFee", "minOrder"] as const) {
      const cents = parseMoneyToCents(v[key]);
      if (cents !== null && (Number.isNaN(cents) || cents > 100_000_00)) {
        ctx.addIssue({ code: "custom", path: [key], message: "Valor inválido. Exemplo: 5,00" });
      }
    }
    if (v.deliveryTimeMin !== null && v.deliveryTimeMax !== null && v.deliveryTimeMin > v.deliveryTimeMax) {
      ctx.addIssue({ code: "custom", path: ["deliveryTimeMax"], message: "O tempo máximo precisa ser maior que o mínimo." });
    }
  });

export async function saveDelivery(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(deliverySchema, formData);
  if ("state" in parsed) return parsed.state;
  const d = parsed.data;

  await db.restaurant.update({
    where: { id: acc.restaurant.id },
    data: {
      deliveryEnabled: d.deliveryEnabled,
      pickupEnabled: d.pickupEnabled,
      deliveryFeeCents: parseMoneyToCents(d.deliveryFee) ?? 0,
      minOrderCents: parseMoneyToCents(d.minOrder) ?? 0,
      deliveryTimeMin: d.deliveryTimeMin,
      deliveryTimeMax: d.deliveryTimeMax,
    },
  });
  await panelAudit(acc, "restaurant.delivery");
  return saved(acc);
}

// ---- Área de entrega ----------------------------------------------------
//
// A lista inteira é gravada de uma vez: apaga e regrava dentro de uma
// transação. É mais simples do que casar linha por linha, e o volume é de
// algumas dezenas de bairros -- não de milhares.
//
// Lista vazia tem significado: quer dizer "entrego em qualquer endereço",
// que é como o sistema sempre funcionou. Por isso dá para salvar vazia.

export async function saveDeliveryAreas(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const nomes = formData.getAll("areaName").map((v) => String(v).trim());
  const taxas = formData.getAll("areaFee").map((v) => String(v));
  const outros = formData.getAll("areaApelidos").map((v) => String(v));

  const areas: { name: string; apelidos: string[]; feeCents: number; position: number }[] = [];
  /** cada nome e cada apelido, para não deixar o mesmo lugar em dois lugares */
  const vistos = new Set<string>();
  for (let i = 0; i < nomes.length; i++) {
    const name = nomes[i];
    if (!name) continue; // linha em branco é linha que o dono desistiu de preencher
    if (name.length > 60) return { fieldErrors: { areas: `"${name.slice(0, 20)}..." é um nome longo demais para um bairro.` } };
    const chave = name.toLowerCase();
    if (vistos.has(chave)) return { fieldErrors: { areas: `"${name}" está na lista duas vezes.` } };
    vistos.add(chave);

    // Os outros nomes vêm numa linha só, separados por vírgula: é como
    // alguém escreveria de cabeça, e poupa um botão de "adicionar" para
    // cada apelido.
    const apelidos: string[] = [];
    for (const bruto of (outros[i] ?? "").split(",")) {
      const apelido = bruto.trim();
      if (!apelido) continue;
      if (apelido.length > 60) return { fieldErrors: { areas: `"${apelido.slice(0, 20)}..." é um nome longo demais.` } };
      const k = apelido.toLowerCase();
      // Apelido repetido mandaria o mesmo nome para duas taxas, e o
      // pedido pegaria a primeira -- erro caro e silencioso.
      if (vistos.has(k)) return { fieldErrors: { areas: `"${apelido}" está na lista duas vezes.` } };
      vistos.add(k);
      apelidos.push(apelido);
    }

    areas.push({ name, apelidos, feeCents: parseMoneyToCents(taxas[i]) ?? 0, position: areas.length });
  }

  await db.$transaction([
    db.deliveryArea.deleteMany({ where: { restaurantId: acc.restaurant.id } }),
    ...(areas.length ? [db.deliveryArea.createMany({ data: areas.map((a) => ({ ...a, restaurantId: acc.restaurant.id })) })] : []),
  ]);
  await panelAudit(acc, "restaurant.delivery_areas");
  return saved(acc);
}

// ---- Pagamento (Pix) ----------------------------------------------------

const paymentSchema = z.object({
  pixKeyType: z.string().refine(isPixKeyType, "Escolha o tipo da chave."),
  pixKey: text("Informe a chave Pix.", 120),
  pixHolderName: text("Informe o nome de quem recebe.", 80),
  paymentInstructions: optionalText(300),
});

export async function savePayment(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(paymentSchema, formData);
  if ("state" in parsed) return parsed.state;
  const { pixKeyType, pixKey, pixHolderName, paymentInstructions } = parsed.data;
  if (!isPixKeyType(pixKeyType)) return { fieldErrors: { pixKeyType: "Escolha o tipo da chave." } };

  const key = normalizePixKey(pixKeyType, pixKey);
  if ("error" in key) return { fieldErrors: { pixKey: key.error }, values: formObject(formData) };

  await db.restaurant.update({
    where: { id: acc.restaurant.id },
    data: { pixKeyType, pixKey: key.value, pixHolderName, paymentInstructions },
  });
  await panelAudit(acc, "restaurant.payment", { pixKeyType });
  return saved(acc);
}

// ---- Cartão e dinheiro (pagos na entrega ou no balcão) --------------------

const paymentMethodsSchema = z.object({ acceptsCard: checkbox, acceptsCash: checkbox });

export async function savePaymentMethods(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const parsed = parse(paymentMethodsSchema, formData);
  if ("state" in parsed) return parsed.state;
  const { acceptsCard, acceptsCash } = parsed.data;
  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: { acceptsCard, acceptsCash } });
  await panelAudit(acc, "restaurant.payment_methods", { acceptsCard, acceptsCash });
  return saved(acc);
}

// ---- Pedir publicação ---------------------------------------------------

export async function requestReview(formData: FormData) {
  const acc = await access(formData);
  if (!(await activationChecklist(acc.restaurant.id)).ready) return;
  const { count } = await db.restaurant.updateMany({
    where: { id: acc.restaurant.id, status: "DRAFT" },
    data: { status: "PENDING_REVIEW" },
  });
  if (count) await panelAudit(acc, "restaurant.status", { from: "DRAFT", to: "PENDING_REVIEW" });
  refresh();
}

// ---- Pizza --------------------------------------------------------------

const MAX_SABORES = 8;

/**
 * Liga a pizza no restaurante: até quantos sabores cabem numa pizza e quais
 * categorias do cardápio são o catálogo de sabores. O resto o sistema faz:
 * cria a "Pizza de 1 sabor", a de 2, e assim por diante.
 */
export async function savePizza(_prev: SectionState, formData: FormData): Promise<SectionState> {
  const acc = await access(formData);
  const max = Number(formData.get("pizzaMaxFlavors") ?? 0);
  if (!Number.isInteger(max) || max < 0 || max > MAX_SABORES) {
    return { fieldErrors: { pizzaMaxFlavors: `Escolha de 0 a ${MAX_SABORES} sabores.` } };
  }

  const categorias = formData.getAll("saborCategoria").map(String).filter(Boolean);
  if (max > 0 && categorias.length === 0) {
    return { fieldErrors: { saborCategoria: "Marque pelo menos uma categoria de sabores." } };
  }

  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: { pizzaMaxFlavors: max } });
  await setFlavorCategories(acc.restaurant.id, max > 0 ? categorias : []);
  await syncPizzaProducts(acc.restaurant.id, max);
  await panelAudit(acc, "restaurant.pizza", { sabores: max, categorias: categorias.length });
  return saved(acc);
}

/**
 * O enquadramento da foto de capa: aproximar e mover.
 *
 * A faixa da capa é muito mais larga que alta, então a foto chega
 * cortada em cima e embaixo -- e o que o dono queria mostrar quase
 * sempre está justo na parte que some. Era o mesmo problema dos banners
 * (ver `enquadrarBanner`), e a saída é a mesma: ele ajeita olhando a
 * prévia, sem precisar recortar a foto por fora.
 *
 * Fica numa ação à parte, e não dentro do `saveInfo`: o ajuste é um
 * arrasto que grava ao soltar, e passar pelo formulário inteiro faria
 * cada movimento regravar nome, descrição e fotos.
 */
export async function enquadrarCapa(formData: FormData) {
  const acc = await access(formData);

  const preso = (nome: string, minimo: number, maximo: number, padrao: number) => {
    const n = Number(formData.get(nome));
    return Number.isFinite(n) ? Math.min(maximo, Math.max(minimo, Math.round(n))) : padrao;
  };

  await db.restaurant.update({
    where: { id: acc.restaurant.id },
    data: {
      capaEscala: preso("escala", 100, 200, 100),
      capaFocoX: preso("focoX", 0, 100, 50),
      capaFocoY: preso("focoY", 0, 100, 50),
    },
  });

  await derrubarCardapio(acc.restaurant.slug);
  refresh();
}

/**
 * A paleta do restaurante, escolhida em Configurações.
 *
 * Muda o painel do dono e o cardápio que o cliente abre pelo link. Quem
 * pinta é o CSS: aqui só fica o nome do tema (ver `lib/temas.ts`).
 *
 * O cardápio guardado precisa cair junto -- a página vem do cache, e sem
 * isso a cor nova só apareceria no minuto seguinte.
 */
export async function salvarTema(formData: FormData) {
  const acc = await access(formData);
  const tema = String(formData.get("tema") ?? "");
  if (!temaValido(tema)) return;
  await db.restaurant.update({ where: { id: acc.restaurant.id }, data: { tema } });
  await panelAudit(acc, "restaurant.tema", { tema });
  await derrubarCardapio(acc.restaurant.slug);
  derrubarOPainel(acc.restaurant.id);
}
