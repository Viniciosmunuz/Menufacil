import "server-only";

import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import { isOpenNow } from "@/lib/opening-hours";
import { semCongelar } from "@/lib/sem-congelar";
import { podeDormir } from "@/lib/sono";

// Quem está dormindo agora, sem perguntar ao banco.
//
// O horário de cada restaurante fica guardado pela Vercel, fora do banco,
// e só cai quando alguém grava um restaurante ou um horário (o cliente do
// banco derruba a etiqueta; veja `src/lib/fila-mudou.ts`). Assim o widget e
// a página do cardápio sabem, de madrugada, que a loja está fechada sem
// acordar a Neon para isso -- a regra de quando dorme está em
// `src/lib/sono.ts`.
//
// Com a loja aberta nada muda: quem pergunta aqui recebe "acordado" e
// segue o caminho de sempre.

/** a mesma etiqueta do aparelho guardado da impressora: cai com restaurante e horário */
export const ETIQUETA_DOS_HORARIOS = "impressao-aparelhos";
/** a mesma etiqueta da fila de impressão: cai com pedido, pagamento e via */
export const ETIQUETA_DOS_PEDIDOS = "fila-impressao";

const horariosGuardados = unstable_cache(
  semCongelar(async () =>
    db.restaurant.findMany({
      select: {
        id: true,
        slug: true,
        status: true,
        openMode: true,
        openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
      },
    }),
  ),
  ["horarios-dos-restaurantes"],
  { revalidate: false, tags: [ETIQUETA_DOS_HORARIOS] },
);

/** o restaurante (por id ou slug) está dormindo agora? Na dúvida, não. */
export async function estaDormindo(qual: { id?: string; slug?: string }): Promise<boolean> {
  try {
    const todos = await horariosGuardados();
    const r = todos.find((t) => (qual.id ? t.id === qual.id : t.slug === qual.slug));
    return !!r && podeDormir(r.openMode, r.openingHours) !== null;
  } catch (erro) {
    console.warn("[sono] horário guardado falhou:", erro instanceof Error ? erro.message : erro);
    return false;
  }
}

/** todos os restaurantes no ar estão dormindo? Na dúvida, não. */
export async function todosDormindo(): Promise<boolean> {
  try {
    const ativos = (await horariosGuardados()).filter((t) => t.status === "ACTIVE");
    return ativos.length > 0 && ativos.every((r) => podeDormir(r.openMode, r.openingHours) !== null);
  } catch (erro) {
    console.warn("[sono] horário guardado falhou:", erro instanceof Error ? erro.message : erro);
    return false;
  }
}

/**
 * Alguma loja no ar está aberta agora, pelo horário ou no botão? Na dúvida, sim.
 *
 * Para o que só acontece com loja aberta (o lembrete de resumo da Lia, ver
 * `src/server/ia/lembrete.ts`). É mais estreita que `todosDormindo`: loja
 * fechada no botão nunca dorme, mas também não recebe mensagem nenhuma.
 */
export async function algumaLojaAberta(): Promise<boolean> {
  try {
    return (await horariosGuardados()).some((r) => r.status === "ACTIVE" && isOpenNow(r.openMode, r.openingHours));
  } catch (erro) {
    console.warn("[sono] horário guardado falhou:", erro instanceof Error ? erro.message : erro);
    return true;
  }
}
