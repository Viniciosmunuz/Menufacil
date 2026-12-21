import type { QueMudou } from "@/lib/fila-mudou";

// Derruba as cópias da fila de impressão depois de uma gravação que mexe
// nela. Chamado pelo cliente do banco (`src/lib/db.ts`), com `await`, antes
// de devolver o resultado da gravação.
//
// **Com `await`, e não solto**: o `revalidateTag` precisa rodar dentro da
// requisição que gravou. Solto, ele cai fora do contexto e o Next recusa
// -- foi o que aconteceu com o cardápio em 2026 (veja `saved` em
// `src/app/painel/[restaurantId]/restaurante/actions.ts`).
//
// O Next só aplica a derrubada quando a requisição termina, e é isso que
// a torna segura dentro de uma transação: a cópia cai depois do commit, e
// a impressora não guarda de novo a fila de antes do pedido entrar.
//
// Fora de uma requisição (script, teste, render de página) o Next recusa
// a chamada. Aí a gravação segue normalmente e fica só o aviso no
// registro. A cópia não vence sozinha: o que ficar velho assim só volta
// ao certo na próxima gravação ou quando a loja acordar, meia hora antes
// de abrir.

/** as etiquetas moram em `src/server/print/sono-da-fila.ts`; repetidas aqui para não puxar o banco junto */
const ETIQUETA_DA_FILA = "fila-impressao";
const ETIQUETA_DOS_APARELHOS = "impressao-aparelhos";

export async function avisarQueAFilaMudou(mudou: QueMudou) {
  if (!mudou.fila && !mudou.aparelho) return;
  try {
    const { revalidateTag } = await import("next/cache");
    // "max", e não `{ expire: 0 }`: o `expire: 0` faz toda ação do painel
    // que grava pedido redesenhar a página inteira e jogar fora o que o
    // navegador já tinha guardado -- mais CPU da Vercel a cada clique. Com
    // "max" a pergunta seguinte da impressora ainda leva a cópia velha e
    // manda buscar a nova; a de cinco segundos depois já vem certa.
    if (mudou.fila) revalidateTag(ETIQUETA_DA_FILA, "max");
    if (mudou.aparelho) revalidateTag(ETIQUETA_DOS_APARELHOS, "max");
  } catch (erro) {
    console.warn("[impressao] não deu para derrubar a fila guardada:", erro instanceof Error ? erro.message : erro);
  }
}
