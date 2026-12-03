import "server-only";

import { db } from "@/lib/db";

// As contas que mantêm a plataforma de pé: Vercel, uazapi, domínio,
// Anthropic. Cada uma vence num dia e num cartão diferentes, e esquecer
// uma não derruba uma tela -- derruba o MenuFácil inteiro, para todos os
// restaurantes ao mesmo tempo.
//
// A conta do vencimento vive aqui, e não na página, porque ler o relógio
// durante o desenho de um componente é impuro -- a mesma razão de
// `filaDeEspera` morar em stats.ts.

/** a partir daqui o aviso aparece */
export const AVISA_COM_DIAS = 7;

export type EstadoDaAssinatura = "vencida" | "vence-logo" | "em-dia" | "desligada";

export type AssinaturaNaTela = {
  id: string;
  nome: string;
  nota: string | null;
  valorCents: number;
  cicloDias: number;
  venceEm: Date;
  ativa: boolean;
  /** negativo quando já venceu */
  dias: number;
  estado: EstadoDaAssinatura;
};

/**
 * Quantos dias faltam, contados por dia do calendário e não por hora.
 *
 * "Vence amanhã" tem de dizer 1 mesmo quando faltam 30 horas, e 0 no dia
 * em que vence, mesmo que a hora exata já tenha passado -- quem olha a
 * tela de manhã quer saber do dia, não de quantas horas faltam para as
 * 10:21. Contar por hora faria "vence hoje às 10:21" virar "vencida" às
 * 10:22, com o pagamento acontecendo no mesmo dia.
 */
export function diasAte(venceEm: Date, agora = new Date()) {
  const dia = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((dia(venceEm) - dia(agora)) / 86_400_000);
}

export function estadoDa(a: { venceEm: Date; ativa: boolean }, agora = new Date()): EstadoDaAssinatura {
  if (!a.ativa) return "desligada";
  const dias = diasAte(a.venceEm, agora);
  if (dias < 0) return "vencida";
  if (dias <= AVISA_COM_DIAS) return "vence-logo";
  return "em-dia";
}

/** "vence hoje" | "vence amanhã" | "em 5 dias" | "venceu há 2 dias" */
export function quandoVence(dias: number) {
  if (dias === 0) return "vence hoje";
  if (dias === 1) return "vence amanhã";
  if (dias > 1) return `em ${dias} dias`;
  if (dias === -1) return "venceu ontem";
  return `venceu há ${Math.abs(dias)} dias`;
}

/**
 * O próximo vencimento depois de pagar.
 *
 * Soma o ciclo **ao vencimento**, não ao dia de hoje: pagar com três dias
 * de atraso não pode empurrar todas as datas seguintes três dias para a
 * frente, senão em um ano a assinatura some do calendário.
 *
 * Mas se a data já ficou muito para trás -- assinatura esquecida, paga
 * meses depois --, somar um ciclo só devolveria outra data vencida, e o
 * aviso continuaria vermelho. Então anda de ciclo em ciclo até passar de
 * hoje.
 */
export function proximoVencimento(venceEm: Date, cicloDias: number, agora = new Date()) {
  const ciclo = Math.max(1, cicloDias) * 86_400_000;
  let proximo = venceEm.getTime() + ciclo;
  while (proximo <= agora.getTime()) proximo += ciclo;
  return new Date(proximo);
}

export async function assinaturas(agora = new Date()): Promise<AssinaturaNaTela[]> {
  const linhas = await db.assinatura.findMany({ orderBy: [{ ativa: "desc" }, { venceEm: "asc" }] });
  return linhas.map((a) => ({
    id: a.id,
    nome: a.nome,
    nota: a.nota,
    valorCents: a.valorCents,
    cicloDias: a.cicloDias,
    venceEm: a.venceEm,
    ativa: a.ativa,
    dias: diasAte(a.venceEm, agora),
    estado: estadoDa(a, agora),
  }));
}

/**
 * Só o que interessa ao alarme, para a visão geral do admin.
 *
 * Uma consulta curta e com `take`: ela roda em toda abertura da tela
 * inicial, e lá já existem outras.
 */
export async function assinaturasAVencer(agora = new Date()) {
  const limite = new Date(agora.getTime() + (AVISA_COM_DIAS + 1) * 86_400_000);
  const linhas = await db.assinatura.findMany({
    where: { ativa: true, venceEm: { lt: limite } },
    orderBy: { venceEm: "asc" },
    take: 10,
    select: { id: true, nome: true, valorCents: true, venceEm: true },
  });
  return linhas.map((a) => ({ ...a, dias: diasAte(a.venceEm, agora) }));
}

/** quanto a plataforma paga por mês, somando tudo que está ligado */
export function porMes(linhas: { valorCents: number; cicloDias: number; ativa: boolean }[]) {
  return Math.round(
    linhas.filter((a) => a.ativa).reduce((soma, a) => soma + (a.valorCents * 30) / Math.max(1, a.cicloDias), 0),
  );
}
