import "server-only";

import { db } from "@/lib/db";
import { isOpenNow } from "@/lib/opening-hours";
import { algumaLojaAberta } from "@/server/sono";

import { canalDo, enviarTexto } from "./canal";
import { RESUMO_SEM_RESPOSTA_MIN } from "./confirmacao";
import { deveLembrar, jaLembrado, LEMBRETES, LEMBRETE_DEPOIS_MIN, textoDoLembrete } from "./lembrete-regras";

// O lembrete de quem parou no resumo.
//
// Pedido dele em 20/12/2026: o cliente recebe o resumo com "me confirma se
// está tudo certo?" e some -- foi tomar banho, o celular apagou, esqueceu.
// O pedido morre ali sem ninguém ver. Um lembrete, um só, uns minutos
// depois, recupera boa parte disso sem encher o saco de ninguém.
//
// **Num agendamento de minuto em minuto, desde 22/12/2026.** Antes ele ia
// de carona nas mensagens que chegavam ao restaurante pela uazapi: sem
// mensagem nova entre 10 e 30 minutos depois do resumo, o lembrete não
// saía, e em restaurante da Kapso ou da Z-API nunca saía. Agora o cron da
// Vercel (ver `vercel.json`) chama `/api/ia/lembretes` a cada minuto, e o
// lembrete sai uns 3 minutos depois do resumo, chegue mensagem ou não.
//
// **Sem acordar o banco à toa.** Lembrete só sai com loja aberta. Com
// todas fechadas -- pelo horário ou no botão --, a resposta sai da cópia
// dos horários guardada pela Vercel (ver `src/server/sono.ts`), sem
// consulta nenhuma. Com alguma loja aberta é uma consulta por minuto, e
// nessa hora o banco já está acordado pela impressora e pelos pedidos. O
// texto é pronto: lembrete não gasta IA.

export type ResultadoDosLembretes = { lojaAberta: boolean; mandados: number };

export async function lembrarResumosParados(): Promise<ResultadoDosLembretes> {
  if (!(await algumaLojaAberta())) return { lojaAberta: false, mandados: 0 };

  const agora = Date.now();
  let mandados = 0;
  try {
    // os resumos que já passaram do tempo do lembrete e ainda valem
    const parados = await db.iaRascunho.findMany({
      where: {
        createdAt: {
          lte: new Date(agora - LEMBRETE_DEPOIS_MIN * 60_000),
          gte: new Date(agora - RESUMO_SEM_RESPOSTA_MIN * 60_000),
        },
      },
      select: { id: true, restaurantId: true, contato: true, createdAt: true, dados: true },
      orderBy: { createdAt: "asc" },
      take: 50,
    });
    const pendentes = parados.filter((p) => !jaLembrado(p.dados));
    if (pendentes.length === 0) return { lojaAberta: true, mandados };

    const porRestaurante = new Map<string, typeof pendentes>();
    for (const p of pendentes) porRestaurante.set(p.restaurantId, [...(porRestaurante.get(p.restaurantId) ?? []), p]);

    for (const [restaurantId, resumos] of porRestaurante) {
      mandados += await lembrarNoRestaurante(restaurantId, resumos, agora);
    }
  } catch (erro) {
    // lembrete que falha não pode atrapalhar o atendimento
    console.error("[ia/lembrete] falhou:", erro);
  }
  return { lojaAberta: true, mandados };
}

type Parado = { id: string; contato: string; createdAt: Date; dados: unknown };

async function lembrarNoRestaurante(restaurantId: string, resumos: Parado[], agora: number) {
  const r = await db.restaurant.findUnique({
    where: { id: restaurantId },
    select: {
      status: true,
      openMode: true,
      openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
      atendenteIa: {
        select: {
          ativo: true,
          fazPedidos: true,
          phoneNumberId: true,
          zapiChannelId: true,
          uazapiBaseUrl: true,
          uazapiToken: true,
        },
      },
    },
  });
  const ia = r?.atendenteIa;
  if (!r || !ia?.ativo || !ia.fazPedidos) return 0;
  // loja fechada é loja fechada: ninguém recebe mensagem fora de hora
  if (!(r.status === "ACTIVE" && isOpenNow(r.openMode, r.openingHours))) return 0;
  const canal = canalDo(ia);
  if (!canal) return 0;

  let mandados = 0;
  for (const resumo of resumos) {
    // o telefone de quem conversa: sem número não há para onde mandar
    if (!/^\d{10,15}$/.test(resumo.contato)) continue;

    const depois = await db.iaMensagem.findMany({
      where: { restaurantId, contato: resumo.contato, createdAt: { gt: resumo.createdAt } },
      orderBy: { createdAt: "asc" },
      select: { papel: true, texto: true },
    });
    const decisao = deveLembrar({
      agora,
      resumoEm: resumo.createdAt.getTime(),
      depois: depois.map((m) => ({ papel: m.papel, ehLembrete: LEMBRETES.includes(m.texto) })),
    });
    if (!decisao) continue;

    // **Uma vez só, mesmo com duas chamadas ao mesmo tempo.** A Vercel pode
    // entregar o mesmo minuto do cron duas vezes. Quem marca o resumo
    // primeiro manda; o outro não acha nada para marcar. A marca vai no
    // próprio rascunho (`dados.lembradoEm`) para não precisar de coluna
    // nova -- e um resumo novo (pedido mudou) troca os dados e zera a marca.
    // `$queryRaw` e não `$executeRaw`: este último derruba a cópia da fila
    // da impressora (ver `src/lib/fila-mudou.ts`), e aqui não há por quê.
    const marcados = await db.$queryRaw<{ id: string }[]>`
      UPDATE "IaRascunho"
      SET "dados" = jsonb_set("dados", '{lembradoEm}', to_jsonb(now()))
      WHERE "id" = ${resumo.id} AND "createdAt" = ${resumo.createdAt} AND NOT ("dados" ? 'lembradoEm')
      RETURNING "id"`;
    if (marcados.length === 0) continue;

    const checkout = (resumo.dados as { checkout?: { paymentMethod?: string } } | null)?.checkout;
    const texto = textoDoLembrete(checkout?.paymentMethod === "PIX");
    // não tenta de novo se falhar: melhor um lembrete a menos do que dois
    const foi = await enviarTexto(canal, { telefone: resumo.contato, texto }).catch((erro) => {
      console.error("[ia/lembrete] falha ao mandar:", erro);
      return false;
    });
    if (!foi) continue;
    // texto pronto: não conta no teto de respostas e marca que o lembrete já foi
    await db.iaMensagem.create({
      data: { restaurantId, contato: resumo.contato, papel: "IA", texto, automatica: true },
    });
    mandados++;
    const minutos = Math.round((agora - resumo.createdAt.getTime()) / 60_000);
    console.info(`[ia/lembrete] lembrete do resumo mandado ${minutos} min depois · …${resumo.contato.slice(-4)}`);
  }
  return mandados;
}
