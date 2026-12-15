import "server-only";

import { cookies } from "next/headers";

import { db } from "@/lib/db";
import type { CurrentUser } from "@/server/auth/dal";
import { dummyPasswordCheck, verifyPassword } from "@/server/auth/password";
import { SESSION_COOKIE, hashDoToken } from "@/server/auth/session";

/**
 * A trava da tela de Pagamentos.
 *
 * É a tela que mostra quanto entrou por Pix e que conecta a conta do
 * Mercado Pago -- a única do painel em que se mexe na conta bancária.
 * Estar logado não basta para abri-la: o computador do balcão fica aceso
 * o dia inteiro com o painel aberto, e quem senta nele por um minuto não
 * deveria ver o caixa do mês nem desconectar a conta que recebe.
 *
 * Quem abre: qualquer dono ativo deste restaurante, com a senha que ele
 * usa para entrar -- sem senha nova para decorar --, ou o admin do
 * MenuFácil com a dele, para dar suporte sem pedir a senha de ninguém.
 *
 * A liberação vive na linha da sessão, e não num cookie próprio: sair da
 * conta apaga a linha, e a liberação vai junto. Vale por quinze minutos,
 * que é tempo de conferir o valor, sair para ver um pedido e voltar sem
 * redigitar.
 */

export const MINUTOS_LIBERADOS = 15;

/** o hash do token desta sessão, ou null se não há sessão */
async function tokenDaSessao() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? hashDoToken(token) : null;
}

/** esta sessão já pode abrir a tela? */
export async function pagamentosLiberados(): Promise<boolean> {
  const tokenHash = await tokenDaSessao();
  if (!tokenHash) return false;

  const sessao = await db.session.findUnique({ where: { tokenHash }, select: { pagamentosAte: true } });
  return Boolean(sessao?.pagamentosAte && sessao.pagamentosAte > new Date());
}

/** libera esta sessão pelos próximos quinze minutos */
async function liberar() {
  const tokenHash = await tokenDaSessao();
  if (!tokenHash) return;
  await db.session.updateMany({
    where: { tokenHash },
    data: { pagamentosAte: new Date(Date.now() + MINUTOS_LIBERADOS * 60_000) },
  });
}

/**
 * Confere a senha e libera.
 *
 * Devolve `true` quando a senha era de alguém que pode abrir. A conta
 * logada não entra na conferência por si: o garçom logado no balcão não
 * abre esta tela com a senha dele, só com a de um dono.
 */
export async function abrirComSenha(restaurantId: string, usuario: CurrentUser, senha: string): Promise<boolean> {
  const donos = await db.restaurantOwner.findMany({
    where: { restaurantId, user: { status: "ACTIVE" } },
    select: { user: { select: { passwordHash: true } } },
  });

  const hashes = donos.map((d) => d.user.passwordHash);

  // o admin abre com a senha dele, para atender o dono sem pedir a senha
  // dele -- mas só o admin: para os outros papéis a senha da conta logada
  // não vale nada aqui
  if (usuario.role === "ADMIN") {
    const eu = await db.user.findUnique({ where: { id: usuario.id }, select: { passwordHash: true } });
    if (eu) hashes.push(eu.passwordHash);
  }

  // sem ninguém para conferir, a espera é a mesma de uma senha errada
  if (hashes.length === 0) {
    await dummyPasswordCheck(senha);
    return false;
  }

  for (const hash of hashes) {
    if (await verifyPassword(senha, hash)) {
      await liberar();
      return true;
    }
  }
  return false;
}
