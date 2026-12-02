"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth/dal";

/**
 * Marca uma causa como resolvida: ela sai da lista.
 *
 * Não apaga. Se o mesmo defeito acontecer outra vez, o `registrarErro`
 * desmarca sozinho e o celular volta a apitar -- é assim que se descobre
 * que o conserto não pegou.
 */
export async function resolverErro(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.erroDoSistema.update({ where: { id }, data: { resolvido: true } });
  revalidatePath("/admin/erros");
}

/** voltou a interessar: devolve para a lista de abertos */
export async function reabrirErro(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.erroDoSistema.update({ where: { id }, data: { resolvido: false } });
  revalidatePath("/admin/erros");
}

/** limpa de vez o que já foi resolvido, para a lista não virar depósito */
export async function limparResolvidos() {
  await requireAdmin();
  await db.erroDoSistema.deleteMany({ where: { resolvido: true } });
  revalidatePath("/admin/erros");
}
