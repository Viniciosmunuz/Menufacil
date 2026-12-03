"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { parseMoneyToCents } from "@/lib/validation";
import { requireAdmin } from "@/server/auth/dal";
import { proximoVencimento } from "@/server/assinaturas";

/**
 * A data vem do campo `date` do navegador: "2026-12-12".
 *
 * Montada com `new Date("2026-12-12")` ela viraria meia-noite em UTC, que
 * no Brasil é o dia **anterior** às 21:00 -- e a assinatura apareceria
 * vencendo um dia antes. Por isso os três números são montados à mão, no
 * fuso de quem está olhando o servidor, ao meio-dia: longe das duas
 * bordas do dia, nenhum fuso a empurra para a véspera nem para o dia
 * seguinte.
 */
function dataDoCampo(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

function limpar(formData: FormData) {
  const nome = String(formData.get("nome") ?? "").trim().slice(0, 80);
  const nota = String(formData.get("nota") ?? "").trim().slice(0, 300) || null;
  const valorCents = parseMoneyToCents(String(formData.get("valor") ?? ""));
  const cicloDias = Number(formData.get("cicloDias") ?? 30);
  const venceEm = dataDoCampo(String(formData.get("venceEm") ?? ""));

  if (!nome) return { error: "Falta o nome." };
  if (valorCents === null || Number.isNaN(valorCents) || valorCents < 0) return { error: "Valor inválido." };
  if (!Number.isInteger(cicloDias) || cicloDias < 1 || cicloDias > 3650) return { error: "Ciclo inválido." };
  if (!venceEm) return { error: "Falta a data do próximo vencimento." };

  return { dados: { nome, nota, valorCents, cicloDias, venceEm } };
}

export type EstadoDoForm = { ok?: boolean; error?: string };

export async function salvarAssinatura(_prev: EstadoDoForm, formData: FormData): Promise<EstadoDoForm> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const r = limpar(formData);
  if ("error" in r) return { error: r.error };

  if (id) await db.assinatura.update({ where: { id }, data: r.dados });
  else await db.assinatura.create({ data: r.dados });

  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin");
  return { ok: true };
}

/**
 * Paguei: empurra para o ciclo seguinte.
 *
 * É o botão que faz esta tela valer a pena. Sem ele, manter a lista em dia
 * exigiria abrir o formulário e digitar a data nova todo mês -- e o que dá
 * trabalho todo mês é o que para de ser feito no terceiro.
 */
export async function marcarPaga(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const a = await db.assinatura.findUnique({ where: { id }, select: { venceEm: true, cicloDias: true } });
  if (!a) return;
  await db.assinatura.update({ where: { id }, data: { venceEm: proximoVencimento(a.venceEm, a.cicloDias) } });
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin");
}

/** liga e desliga: fica na lista, mas para de cobrar e de avisar */
export async function alternarAtiva(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const a = await db.assinatura.findUnique({ where: { id }, select: { ativa: true } });
  if (!a) return;
  await db.assinatura.update({ where: { id }, data: { ativa: !a.ativa } });
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin");
}

export async function apagarAssinatura(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.assinatura.delete({ where: { id } });
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin");
}
