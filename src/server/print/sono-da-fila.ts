import "server-only";

import { unstable_cache } from "next/cache";

import { DEFAULT_PAPER } from "@/lib/ticket";
import { db } from "@/lib/db";
import { semCongelar } from "@/lib/sem-congelar";
import { podeDormir } from "@/lib/sono";

import { hashToken } from "./devices";
import { pendingOrders } from "./queue";

// A fila de impressão com a loja fechada, sem acordar o banco.
//
// O Print Fácil e o Menu Fácil PC perguntam pela fila a cada cinco
// segundos e pouco, 24 horas por dia, e cada pergunta fazia três coisas no
// banco: achar o aparelho, gravar o "estou vivo" e ler a fila. A Neon só
// deixa o banco dormir depois de cinco minutos sem consulta, então com a
// loja fechada ele ficava acordado a madrugada inteira, de graça para
// ninguém. Em 21/12/2026 o menufacil-db já tinha usado 92,9 das 100 horas
// grátis do mês, e passando delas a Neon desliga o banco até o mês virar:
// cardápio, painel, Lia e impressão, tudo junto.
//
// Com a loja fechada (a regra está em `src/lib/sono.ts`), a resposta sai
// de uma cópia guardada pela Vercel, fora do banco:
//
// - **Só a fila vazia sai da cópia.** Se a cópia diz que tem algo para
//   imprimir, a pergunta segue o caminho de sempre, pelo banco. O pior que
//   a cópia pode fazer é atrasar uma via, nunca imprimir uma errada.
// - **Toda gravação que mexe na fila derruba a cópia** (no cliente do
//   banco, `src/lib/db.ts`). Pedido do salão fora do horário, Pix que caiu
//   tarde, via pedida de novo: a próxima pergunta já vai ao banco.
// - **A cópia não vence sozinha.** Com a loja fechada não entra pedido, e
//   então não há o que perguntar ao banco: até 21/12/2026 ela vencia em
//   meia hora, e cada vencimento acordava o banco por cinco minutos para
//   descobrir que a fila seguia vazia. Agora só uma gravação derruba a
//   cópia -- e gravação já é banco acordado.
// - **O "estou vivo" não é gravado** enquanto a loja dorme. O painel mostra
//   "visto há tanto tempo" de madrugada, e volta a "conectado agora" na
//   primeira pergunta depois que a loja acorda.
//
// Com a loja aberta, ou perto de abrir, nada disto entra: tudo segue como
// sempre foi.

/** etiqueta da fila guardada; derrubada por `avisarQueAFilaMudou` */
export const ETIQUETA_DA_FILA = "fila-impressao";
/** etiqueta do aparelho guardado (aparelho, restaurante e horário) */
export const ETIQUETA_DOS_APARELHOS = "impressao-aparelhos";


const aparelhoGuardado = (tokenHash: string) =>
  unstable_cache(
    semCongelar(async () => {
      const aparelho = await db.printDevice.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          role: true,
          appKey: true,
          restaurantId: true,
          restaurant: {
            select: {
              receiptWidth: true,
              status: true,
              openMode: true,
              openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
            },
          },
        },
      });
      if (!aparelho?.restaurantId || !aparelho.restaurant) return null;
      return {
        id: aparelho.id,
        role: aparelho.role,
        soSalao: aparelho.appKey !== null,
        restaurantId: aparelho.restaurantId,
        papel: aparelho.restaurant.receiptWidth,
        ativo: aparelho.restaurant.status === "ACTIVE",
        openMode: aparelho.restaurant.openMode,
        horarios: aparelho.restaurant.openingHours,
      };
    }),
    // v2: a cópia passou a levar se a loja está ativa (22/12/2026)
    ["impressao-aparelho-v2", tokenHash],
    // o aparelho muda quase nunca, e toda mudança derruba a cópia
    { revalidate: false, tags: [ETIQUETA_DOS_APARELHOS] },
  )();

const filaGuardada = (restaurantId: string, role: Parameters<typeof pendingOrders>[1], deviceId: string, soSalao: boolean) =>
  unstable_cache(
    // só os ids: a cópia serve para saber se está vazia, nada mais
    semCongelar(async () => (await pendingOrders(restaurantId, role, deviceId, soSalao)).map((p) => p.id)),
    ["impressao-fila", restaurantId, String(role), deviceId, soSalao ? "salao" : "tudo"],
    { revalidate: false, tags: [ETIQUETA_DA_FILA] },
  )();

/**
 * A resposta da fila sem banco, quando a loja dorme e não há nada para
 * imprimir. `null` quer dizer "pergunte ao banco, como sempre": loja
 * aberta, aparelho sem restaurante, fila com pedido ou qualquer erro.
 */
export async function filaDormindo(request: Request): Promise<Response | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  try {
    const aparelho = await aparelhoGuardado(hashToken(token));
    if (!aparelho) return null;
    // Loja desativada dorme a qualquer hora. Pedido dele em 22/12/2026: o
    // Gostoso Burguer foi desativado, mas o celular que imprimia para ele
    // seguia perguntando a cada cinco segundos e segurava o banco acordado
    // pelo horário dela. Loja desativada não recebe pedido; reativar grava
    // no restaurante e derruba esta cópia na hora.
    if (aparelho.ativo && podeDormir(aparelho.openMode, aparelho.horarios) === null) return null;

    const fila = await filaGuardada(aparelho.restaurantId, aparelho.role, aparelho.id, aparelho.soSalao);
    if (fila.length > 0) return null;

    return Response.json({ pareado: true, papel_mm: aparelho.papel ?? DEFAULT_PAPER, pedidos: [] });
  } catch (erro) {
    // a cópia é economia, não pode virar via perdida: na dúvida, o banco
    console.warn("[impressao] fila guardada falhou, indo ao banco:", erro instanceof Error ? erro.message : erro);
    return null;
  }
}
