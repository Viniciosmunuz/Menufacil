"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { PLANOS, competenciaLabel, competenciasSeguidas, mensalidadeDe } from "@/lib/cobranca";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/format";
import { FEATURES, type FeatureKey } from "@/lib/features";
import { STATUS_TRANSITIONS, isStatusTransition } from "@/lib/restaurant-status";
import {
  checkbox,
  email,
  fieldErrors,
  formObject,
  optionalPhone,
  optionalState,
  optionalText,
  parseMoneyToCents,
  slug,
  text,
  type FieldErrors,
} from "@/lib/validation";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth/dal";
import { MIN_PASSWORD_LENGTH } from "@/server/auth/password";
import { linkOwner, prepareTemporaryPassword, resetOwnerPassword, type NewCredentials } from "@/server/owners";
import { activationChecklist } from "@/server/restaurants/checklist";
import { clonarCardapio } from "@/server/restaurants/clonar-cardapio";
import { excluirRestaurante } from "@/server/restaurants/delete";
import { availableSlug, isSlugTaken } from "@/server/restaurants/slug";

// Ações do admin sobre os restaurantes. Server actions são endpoints
// públicos: cada uma confere de novo que quem chama é admin.

export type AdminFormState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
  credentials?: NewCredentials;
  restaurantId?: string;
};

/** erro esperado dentro de uma transação: desfaz tudo e vira mensagem */
class ActionError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

// ---- Cadastro ----------------------------------------------------------

const createSchema = z
  .object({
    name: text("Informe o nome do restaurante.", 80),
    city: text("Informe a cidade.", 80),
    state: optionalState,
    whatsapp: optionalPhone,
    leadId: optionalText(40),
    ownerMode: z.enum(["new", "later"], { error: "Escolha como fica o acesso do dono." }),
    ownerName: optionalText(80),
    ownerEmail: optionalText(120),
    ownerPhone: optionalPhone,
  })
  .superRefine((v, ctx) => {
    if (v.ownerMode !== "new") return;
    if (!v.ownerName) ctx.addIssue({ code: "custom", path: ["ownerName"], message: "Informe o nome do dono." });
    if (!v.ownerEmail || !email().safeParse(v.ownerEmail).success) {
      ctx.addIssue({ code: "custom", path: ["ownerEmail"], message: "Informe um e-mail válido." });
    }
  });

export async function createRestaurant(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const values = formObject(formData);
  const parsed = createSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };

  const data = parsed.data;
  const ownerEmail = data.ownerEmail?.toLowerCase() ?? null;
  const temp = data.ownerMode === "new" ? await prepareTemporaryPassword() : null;
  const newSlug = await availableSlug(data.name);

  let result: { restaurantId: string; credentials: NewCredentials | null; ownerLinked: boolean };
  try {
    result = await db.$transaction(async (tx) => {
      const restaurant = await tx.restaurant.create({
        data: {
          name: data.name,
          slug: newSlug,
          city: data.city,
          state: data.state,
          whatsapp: data.whatsapp,
        },
      });

      let credentials: NewCredentials | null = null;
      if (data.ownerMode === "new" && ownerEmail && temp) {
        const owner = await linkOwner(tx, {
          restaurantId: restaurant.id,
          name: data.ownerName!,
          email: ownerEmail,
          phone: data.ownerPhone,
          ...temp,
        });
        if (!owner.ok) throw new ActionError(owner.error, "ownerEmail");
        credentials = owner.credentials;
      }

      if (data.leadId) {
        await tx.restaurantLead.updateMany({ where: { id: data.leadId }, data: { handled: true } });
      }
      return { restaurantId: restaurant.id, credentials, ownerLinked: data.ownerMode === "new" };
    });
  } catch (error) {
    if (error instanceof ActionError) {
      return { fieldErrors: error.field ? { [error.field]: error.message } : undefined, error: error.field ? undefined : error.message, values };
    }
    throw error;
  }

  await audit({
    actorUserId: admin.id,
    action: "restaurant.create",
    restaurantId: result.restaurantId,
    details: { name: data.name, slug: newSlug, ownerEmail, newOwnerAccount: !!result.credentials },
  });

  // conta nova: a senha provisória aparece uma vez nesta tela
  if (result.credentials) {
    return { ok: true, credentials: result.credentials, restaurantId: result.restaurantId };
  }
  redirect(`/admin/restaurantes/${result.restaurantId}${result.ownerLinked ? "?dono=existente" : ""}`);
}

// ---- Recursos liberados ------------------------------------------------

/**
 * Liga e desliga recurso a recurso no restaurante. Esconder o botão no
 * painel não basta: quem confere é o servidor, em cada tela do recurso.
 */
export async function setRestaurantFeatures(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const restaurantId = String(formData.get("restaurantId") ?? "");
  const marcados = new Set(formData.getAll("recurso").filter((v): v is string => typeof v === "string"));

  const before = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: Object.fromEntries(FEATURES.map((f) => [f.key, true])) as Record<FeatureKey, true>,
  });
  if (!before) return { error: "Restaurante não encontrado." };

  // o recurso fora do ar não aparece na tela, e por isso não vem marcado:
  // gravá-lo como desligado apagaria a configuração de quem já usava, e no
  // dia em que ele voltar o restaurante teria de ser religado na mão
  const data = Object.fromEntries(
    FEATURES.filter((f) => !f.foraDoAr).map((f) => [f.key, marcados.has(f.key)]),
  ) as Partial<Record<FeatureKey, boolean>>;
  // Tirar o 100% Delivery devolve o restaurante ao Pedido pelo WhatsApp. O
  // servidor já barraria o fluxo pelo recurso desligado, mas deixar
  // "deliveryMode" apontando para um modo proibido faria o painel dele
  // mostrar uma escolha que não vale -- e, religado o recurso meses depois,
  // ele voltaria cobrando Pix sem ninguém pedir.
  const voltaParaWhatsApp = !data.fullDeliveryEnabled;
  await db.restaurant.update({
    where: { id: restaurantId },
    data: { ...data, ...(voltaParaWhatsApp ? { deliveryMode: "WHATSAPP" as const } : {}) },
    select: { id: true },
  });

  const changes = Object.fromEntries(
    FEATURES.filter((f) => !f.foraDoAr && before[f.key] !== data[f.key]).map((f) => [f.key, data[f.key] ? "ligado" : "desligado"]),
  );
  if (Object.keys(changes).length === 0) return { ok: true, message: "Nada mudou." };

  await audit({ actorUserId: admin.id, restaurantId, action: "restaurant.features", details: { changes } });
  refresh();
  return { ok: true, message: "Recursos salvos." };
}

// ---- Dados básicos -----------------------------------------------------

const basicsSchema = z.object({
  restaurantId: z.string().min(1),
  name: text("Informe o nome do restaurante.", 80),
  slug,
  city: text("Informe a cidade.", 80),
  state: optionalState,
  featured: checkbox,
});

export async function updateRestaurantBasics(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const values = formObject(formData);
  const parsed = basicsSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const data = parsed.data;

  const before = await db.restaurant.findUnique({
    where: { id: data.restaurantId },
    select: { name: true, slug: true, city: true, state: true, featured: true },
  });
  if (!before) return { error: "Restaurante não encontrado." };
  if (await isSlugTaken(data.slug, data.restaurantId)) {
    return { fieldErrors: { slug: "Esse endereço já é de outro restaurante." }, values };
  }

  await db.restaurant.update({
    where: { id: data.restaurantId },
    data: {
      name: data.name,
      slug: data.slug,
      city: data.city,
      state: data.state,
      featured: data.featured,
    },
  });

  const after = { name: data.name, slug: data.slug, city: data.city, state: data.state, featured: data.featured };
  const changes = Object.fromEntries(
    (Object.keys(after) as (keyof typeof after)[])
      .filter((k) => before[k] !== after[k])
      .map((k) => [k, [before[k], after[k]]]),
  );
  await audit({
    actorUserId: admin.id,
    action: "restaurant.update",
    restaurantId: data.restaurantId,
    details: { changes },
  });

  refresh();
  return { ok: true, message: "Dados salvos." };
}

// ---- Status ------------------------------------------------------------

export async function changeRestaurantStatus(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const restaurantId = String(formData.get("restaurantId") ?? "");
  const transition = formData.get("transition");
  if (!isStatusTransition(transition)) return { error: "Ação inválida." };
  const rule = STATUS_TRANSITIONS[transition];

  const restaurant = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: { status: true, activatedAt: true },
  });
  if (!restaurant) return { error: "Restaurante não encontrado." };

  if (rule.needsChecklist) {
    const lista = await activationChecklist(restaurantId);
    if (!lista.ready) {
      // dizer o que falta, pelo nome: senão o admin fica olhando um botão
      // desligado sem saber o que fazer
      return { error: `Para publicar, falta: ${lista.faltando.join(", ")}.` };
    }
  }

  // a condição de status no where evita duas mudanças ao mesmo tempo
  const { count } = await db.restaurant.updateMany({
    where: { id: restaurantId, status: { in: rule.from } },
    data: {
      status: rule.to,
      ...(rule.to === "ACTIVE" && !restaurant.activatedAt ? { activatedAt: new Date() } : {}),
    },
  });
  if (count === 0) return { error: "O status mudou enquanto você olhava. Atualize a página." };

  await audit({
    actorUserId: admin.id,
    action: "restaurant.status",
    restaurantId,
    details: { from: restaurant.status, to: rule.to },
  });

  refresh();
  return { ok: true };
}

// ---- Donos -------------------------------------------------------------

const ownerSchema = z.object({
  restaurantId: z.string().min(1),
  name: text("Informe o nome do dono.", 80),
  email: email(),
  phone: optionalPhone,
  // opcional: o admin escolhe a senha provisória; o dono troca no primeiro acesso
  password: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || (v.length >= MIN_PASSWORD_LENGTH && v.length <= 72), `A senha precisa ter de ${MIN_PASSWORD_LENGTH} a 72 caracteres.`),
});

export async function addOwner(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const values = formObject(formData);
  const parsed = ownerSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const data = parsed.data;

  const restaurant = await db.restaurant.findUnique({ where: { id: data.restaurantId }, select: { id: true } });
  if (!restaurant) return { error: "Restaurante não encontrado." };

  const temp = await prepareTemporaryPassword(data.password);
  const result = await db.$transaction((tx) =>
    linkOwner(tx, { restaurantId: data.restaurantId, name: data.name, email: data.email, phone: data.phone, ...temp }),
  );
  if (!result.ok) return { fieldErrors: { email: result.error }, values };

  await audit({
    actorUserId: admin.id,
    action: "owner.add",
    restaurantId: data.restaurantId,
    details: { email: data.email, newAccount: !!result.credentials },
  });

  refresh();
  if (result.credentials) return { ok: true, credentials: result.credentials };
  return { ok: true, message: `${data.email} já tinha conta e agora também gerencia este restaurante, com a senha que já usa.` };
}

const ownerRefSchema = z.object({ restaurantId: z.string().min(1), userId: z.string().min(1) });

/** o usuário precisa ser dono deste restaurante: nunca mexe em conta de admin */
async function findOwnership(restaurantId: string, userId: string) {
  return db.restaurantOwner.findFirst({
    where: { restaurantId, userId, user: { role: "RESTAURANT_OWNER" } },
    select: { id: true, user: { select: { email: true } } },
  });
}

export async function resetOwnerPasswordAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = ownerRefSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Dono inválido." };
  const { restaurantId, userId } = parsed.data;

  const ownership = await findOwnership(restaurantId, userId);
  if (!ownership) return { error: "Esse dono não está ligado a este restaurante." };

  const credentials = await resetOwnerPassword(userId);
  await audit({
    actorUserId: admin.id,
    action: "owner.password_reset",
    restaurantId,
    details: { email: ownership.user.email },
  });

  refresh();
  return { ok: true, credentials };
}

export async function removeOwner(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = ownerRefSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Dono inválido." };
  const { restaurantId, userId } = parsed.data;

  const ownership = await findOwnership(restaurantId, userId);
  if (!ownership) return { error: "Esse dono não está ligado a este restaurante." };

  await db.restaurantOwner.delete({ where: { id: ownership.id } });
  await audit({ actorUserId: admin.id, action: "owner.remove", restaurantId, details: { email: ownership.user.email } });

  refresh();
  return { ok: true };
}

// ---- Excluir de vez ----------------------------------------------------

// Desativar e bloquear tiram do site guardando tudo. Isto apaga mesmo, e
// não tem volta: por isso o caminho é comprido de propósito — o
// restaurante precisa estar fora do ar e o admin precisa digitar o nome
// dele. O servidor confere as duas coisas de novo aqui, porque esconder o
// botão não impede ninguém de chamar a ação na mão.
export async function deleteRestaurant(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const resultado = await excluirRestaurante({
    restaurantId: String(formData.get("restaurantId") ?? ""),
    nomeDigitado: String(formData.get("confirmacao") ?? ""),
    actorUserId: admin.id,
  });
  if (!resultado.ok) return { error: resultado.error };

  redirect(`/admin/restaurantes?excluido=${encodeURIComponent(resultado.name)}`);
}

// ---- Cobrança -----------------------------------------------------------

const planoSchema = z.object({
  restaurantId: z.string().min(1),
  plan: z.enum(["", "DELIVERY", "IA"]),
  billingDay: z.string().trim(),
  /** o valor combinado, em reais; vazio = o preço de tabela do plano */
  mensalidade: z.string().trim().default(""),
});

/** define (ou tira) o plano e o dia de vencimento do restaurante */
export async function setPlano(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = planoSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Dados inválidos." };
  const { restaurantId, plan, billingDay } = parsed.data;

  // sem plano, o dia some junto: um vencimento órfão só serviria para a
  // tela cobrar um valor que ninguém definiu
  if (!plan) {
    await db.restaurant.update({
      where: { id: restaurantId },
      data: { plan: null, billingDay: null, mensalidadeCents: null },
      select: { id: true },
    });
    await audit({ actorUserId: admin.id, restaurantId, action: "admin.plano", details: { plano: null } });
    refresh();
    return { ok: true, message: "Restaurante sem plano. Ele sai da cobrança." };
  }

  const dia = Number(billingDay);
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) {
    return { fieldErrors: { billingDay: "O dia do vencimento vai de 1 a 31." } };
  }

  // O valor combinado. Vazio volta ao preço de tabela, e é assim que se
  // desfaz um desconto: apagando o campo, não procurando onde desligar.
  const combinado = parsed.data.mensalidade ? parseMoneyToCents(parsed.data.mensalidade) : null;
  if (parsed.data.mensalidade && (combinado === null || combinado <= 0)) {
    return { fieldErrors: { mensalidade: "Valor inválido. Deixe vazio para cobrar o preço do plano." } };
  }

  await db.restaurant.update({
    where: { id: restaurantId },
    data: { plan, billingDay: dia, mensalidadeCents: combinado },
    select: { id: true },
  });
  await audit({ actorUserId: admin.id, restaurantId, action: "admin.plano", details: { plano: plan, dia, combinado } });
  refresh();
  const quanto = formatCents(combinado ?? PLANOS[plan].centavos);
  return { ok: true, message: `Plano ${PLANOS[plan].nome}, ${quanto} todo dia ${dia}.` };
}

/**
 * Registra uma mensalidade recebida.
 *
 * O MenuFácil não cobra ninguém: quem cobra é o Vinicios, por fora. Isto é
 * só a anotação de que entrou, para a próxima pergunta ("pagou setembro?")
 * ter uma resposta com data em vez de memória.
 *
 * Dá para marcar vários meses de uma vez, e isso não é atalho de tela: o
 * restaurante que fecha seis meses adiantados paga uma vez e fica seis
 * meses em dia. Cada mês vira a sua própria linha, com o valor daquele
 * mês -- um registro de R$ 900 em dezembro não responderia "paguei
 * março?".
 */
export async function registrarMensalidade(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const restaurantId = String(formData.get("restaurantId") ?? "");
  const competencia = String(formData.get("competencia") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!/^\d{4}-\d{2}$/.test(competencia)) return { error: "Mês inválido." };

  const meses = Math.min(Math.max(Number(formData.get("meses") ?? 1) || 1, 1), 12);

  const restaurant = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: { plan: true, mensalidadeCents: true },
  });
  if (!restaurant?.plan) return { error: "Defina o plano antes de registrar um pagamento." };

  // o valor é gravado junto: mudar o preço amanhã não pode reescrever o que
  // foi recebido ontem
  const amountCents = mensalidadeDe(restaurant);
  const competencias = competenciasSeguidas(competencia, meses);
  for (const c of competencias) {
    await db.restaurantPayment.upsert({
      where: { restaurantId_competencia: { restaurantId, competencia: c } },
      create: { restaurantId, competencia: c, amountCents, note },
      update: { amountCents, note, paidAt: new Date() },
    });
  }
  await audit({
    actorUserId: admin.id,
    restaurantId,
    action: "admin.mensalidade",
    details: { competencias, centavos: amountCents },
  });
  refresh();
  const total = formatCents(amountCents * competencias.length);
  return {
    ok: true,
    message:
      competencias.length === 1
        ? `${competenciaLabel(competencia)} marcado como pago.`
        : `${competencias.length} meses pagos: de ${competenciaLabel(competencias[0])} a ${competenciaLabel(competencias.at(-1)!)} · ${total}.`,
  };
}

/** desfaz o registro, para quando a anotação foi engano */
export async function desfazerMensalidade(formData: FormData) {
  const admin = await requireAdmin();
  const restaurantId = String(formData.get("restaurantId") ?? "");
  const competencia = String(formData.get("competencia") ?? "");
  await db.restaurantPayment.deleteMany({ where: { restaurantId, competencia } });
  await audit({ actorUserId: admin.id, restaurantId, action: "admin.mensalidade_desfeita", details: { competencia } });
  refresh();
}

const clonarSchema = z.object({
  destinoId: text("Restaurante de destino não informado."),
  origemId: text("Escolha de onde copiar o cardápio."),
  substituir: checkbox,
});

/**
 * Copia o cardápio de outro restaurante para este.
 *
 * Fica no admin, e não no painel do dono, porque mexe em dois
 * restaurantes ao mesmo tempo: quem clona precisa enxergar os dois, e
 * um dono só enxerga o dele.
 */
export async function clonarCardapioAction(
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = clonarSchema.safeParse(formObject(formData));
  if (!parsed.success) return { error: "Escolha de onde copiar o cardápio." };
  const { destinoId, origemId, substituir } = parsed.data;

  if (origemId === destinoId) return { error: "Escolha outro restaurante: a origem é este mesmo." };

  const [origem, destino] = await Promise.all([
    db.restaurant.findUnique({ where: { id: origemId }, select: { name: true } }),
    db.restaurant.findUnique({ where: { id: destinoId }, select: { name: true } }),
  ]);
  if (!origem || !destino) return { error: "Restaurante não encontrado." };

  let feito;
  try {
    feito = await clonarCardapio({ origemId, destinoId, substituir });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não deu para copiar o cardápio." };
  }

  await audit({
    actorUserId: admin.id,
    action: "restaurant.menu_cloned",
    restaurantId: destinoId,
    details: { de: origem.name, substituiu: substituir, ...feito },
  });

  refresh();
  return {
    ok: true,
    message:
      `Cardápio de ${origem.name} copiado: ${feito.categorias} categorias, ${feito.produtos} produtos` +
      `${feito.grupos > 0 ? `, ${feito.grupos} grupos de opções e ${feito.opcoes} opções` : ""}.` +
      " Confira a impressora de cada categoria na tela de impressão: ela não vem junto.",
  };
}
