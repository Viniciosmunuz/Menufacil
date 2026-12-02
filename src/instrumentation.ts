import type { Instrumentation } from "next";

/**
 * O gancho de erro do Next: tudo que quebra no servidor passa aqui.
 *
 * Vale para a tela que não renderizou, a Server Action que estourou, a
 * rota de API que caiu -- inclusive o webhook do Mercado Pago, que é o
 * lugar onde um erro custa dinheiro de verdade. Não é código nosso
 * chamando: é o próprio Next que avisa, e por isso pega até o que
 * nenhum `try` previu.
 *
 * O que ele NÃO pega: o que já foi tratado num `catch` e segue em
 * silêncio (a Anthropic recusando, o canal do WhatsApp desconectado).
 * Esses chamam `registrarErro` na mão, no ponto onde falham.
 *
 * E não pega o que quebra no navegador do cliente -- para isso o
 * cardápio precisaria de um `global-error.tsx` que mandasse o aviso de
 * volta. Ficou de fora desta rodada, de propósito: é mais superfície
 * aberta ao público e merece ser medido à parte.
 */
export const onRequestError: Instrumentation.onRequestError = async (erro, requisicao, contexto) => {
  // Este arquivo roda nos dois tempos de execução do Next, e o de borda
  // não tem o Prisma. Sem esta linha, o registrador quebraria justamente
  // ao tentar registrar.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { registrarErro } = await import("@/server/erros/registrar");
  await registrarErro({
    erro,
    rota: requisicao.path,
    origem: `${contexto.routerKind}:${contexto.routeType}`,
  });
};
