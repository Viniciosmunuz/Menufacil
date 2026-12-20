import "server-only";

import { db } from "@/lib/db";
import { cotacaoDoDolar } from "@/server/anthropic";

import { COTACAO_RESERVA, custoEmMicrodolares, diaDe, inicioDoMes, passouDoTeto, type Tokens } from "./gasto-regras";

// O gasto da Lia por restaurante e por dia (ver `gasto-regras.ts`).

/** soma uma resposta ao gasto de hoje do restaurante */
export async function registrarGasto(restaurantId: string, modelo: string, tokens: Tokens) {
  const micro = custoEmMicrodolares(modelo, tokens);
  const dia = diaDe(new Date());
  try {
    await db.iaGastoDia.upsert({
      where: { restaurantId_dia: { restaurantId, dia } },
      update: { microdolares: { increment: micro }, respostas: { increment: 1 } },
      create: { restaurantId, dia, microdolares: micro, respostas: 1 },
    });
  } catch (e) {
    // a conta não pode derrubar o atendimento: a resposta já foi
    console.error("[ia] não registrou o gasto:", e);
  }
}

/** hoje e o mês até hoje, em milionésimos de dólar */
export async function gastoDoRestaurante(restaurantId: string) {
  const dia = diaDe(new Date());
  const linhas = await db.iaGastoDia.findMany({
    where: { restaurantId, dia: { gte: inicioDoMes(dia) } },
    select: { dia: true, microdolares: true, respostas: true },
  });
  const hoje = linhas.find((l) => l.dia === dia);
  return {
    hojeMicro: hoje?.microdolares ?? 0,
    respostasHoje: hoje?.respostas ?? 0,
    mesMicro: linhas.reduce((s, l) => s + l.microdolares, 0),
    respostasMes: linhas.reduce((s, l) => s + l.respostas, 0),
  };
}

/** a cotação do dia, ou a de reserva */
export async function cotacaoParaOTeto() {
  return (await cotacaoDoDolar())?.valor ?? COTACAO_RESERVA;
}

/** o teto de hoje acabou? */
export async function tetoEstourado(restaurantId: string, tetoCentavos: number | null) {
  if (tetoCentavos == null) return false;
  const hoje = await db.iaGastoDia.findUnique({
    where: { restaurantId_dia: { restaurantId, dia: diaDe(new Date()) } },
    select: { microdolares: true },
  });
  return passouDoTeto(hoje?.microdolares ?? 0, tetoCentavos, await cotacaoParaOTeto());
}
