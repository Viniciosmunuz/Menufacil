import "server-only";

import { db } from "@/lib/db";
import { isOpenNow } from "@/lib/opening-hours";

import { canalDo, enviarTexto } from "./canal";
import { RESUMO_SEM_RESPOSTA_MIN } from "./confirmacao";
import { deveLembrar, LEMBRETES, LEMBRETE_DEPOIS_MIN, textoDoLembrete } from "./lembrete-regras";

// O lembrete de quem parou no resumo.
//
// Pedido dele em 20/12/2026: o cliente recebe o resumo com "me confirma se
// está tudo certo?" e some -- foi tomar banho, o celular apagou, esqueceu.
// O pedido morre ali sem ninguém ver. Um lembrete, um só, uns minutos
// depois, recupera boa parte disso sem encher o saco de ninguém.
//
// **De carona nas mensagens que chegam, e não num agendamento.** O cron da
// Vercel no plano atual é um por dia (ver `faxina.ts`). Então quem confere
// os resumos parados é cada mensagem nova que chega ao restaurante, no
// máximo uma vez por minuto. Numa noite de movimento chega mensagem a cada
// poucos minutos, e o lembrete sai entre 10 e uns 15 minutos depois do
// resumo. Numa noite parada ele pode atrasar, ou não sair -- e o pior caso
// é o de hoje, sem lembrete.

/** no máximo uma conferida por minuto, por restaurante, por instância */
const INTERVALO_MS = 60_000;
const ultimaConferida = new Map<string, number>();

/** a carona do webhook da uazapi: o restaurante vem pelo token da instância */
export async function lembrarPeloToken(token: string | undefined) {
  if (!token) return;
  const agora = Date.now();
  if (agora - (ultimaConferida.get(token) ?? 0) < INTERVALO_MS) return;
  ultimaConferida.set(token, agora);
  try {
    const ia = await db.atendenteIa.findUnique({ where: { uazapiToken: token }, select: { restaurantId: true } });
    if (ia) await lembrarResumosParados(ia.restaurantId);
  } catch (erro) {
    console.error("[ia/lembrete] falhou:", erro);
  }
}

export async function lembrarResumosParados(restaurantId: string) {
  const agora = Date.now();
  try {
    // os resumos que já passaram do tempo do lembrete e ainda valem
    const parados = await db.iaRascunho.findMany({
      where: {
        restaurantId,
        createdAt: {
          lte: new Date(agora - LEMBRETE_DEPOIS_MIN * 60_000),
          gte: new Date(agora - RESUMO_SEM_RESPOSTA_MIN * 60_000),
        },
      },
      select: { contato: true, createdAt: true, dados: true },
      take: 10,
    });
    if (parados.length === 0) return;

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
    if (!r || !ia?.ativo || !ia.fazPedidos) return;
    // loja fechada é loja fechada: ninguém recebe mensagem fora de hora
    if (!(r.status === "ACTIVE" && isOpenNow(r.openMode, r.openingHours))) return;
    const canal = canalDo(ia);
    if (!canal) return;

    for (const resumo of parados) {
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

      const checkout = (resumo.dados as { checkout?: { paymentMethod?: string } } | null)?.checkout;
      const texto = textoDoLembrete(checkout?.paymentMethod === "PIX");
      const foi = await enviarTexto(canal, { telefone: resumo.contato, texto }).catch((erro) => {
        console.error("[ia/lembrete] falha ao mandar:", erro);
        return false;
      });
      if (!foi) continue;
      // texto pronto: não conta no teto de respostas e marca que o lembrete já foi
      await db.iaMensagem.create({
        data: { restaurantId, contato: resumo.contato, papel: "IA", texto, automatica: true },
      });
      console.info(`[ia/lembrete] lembrete do resumo mandado · …${resumo.contato.slice(-4)}`);
    }
  } catch (erro) {
    // lembrete que falha não pode atrapalhar o atendimento
    console.error("[ia/lembrete] falhou:", erro);
  }
}
