import "server-only";

import { db } from "@/lib/db";
import { impressaoDigital } from "@/lib/impressao-digital";
import { avisarAdminDeErro } from "@/server/push/avisos";

// Saber que quebrou antes de o dono ligar.
//
// Decidido em 01/12/2026, olhando o sistema inteiro: era o único buraco
// que não dava para tapar com mais tela. Os logs da Vercel têm tudo, mas
// são um lugar onde se vai procurar -- e até 01/12/2026 quem avisava que
// o MenuFácil tinha quebrado era o dono do restaurante, por telefone,
// depois de o cliente desistir.
//
// Três peças, e nenhum serviço novo: o gancho do Next
// (`src/instrumentation.ts`) pega o que ninguém tratou, esta função
// guarda e apita, e `/admin/erros` é onde se olha com calma.
//
// Não usar Sentry foi escolha: mais uma conta, mais uma chave e mais um
// plano para uma coisa que o sistema já sabe fazer -- ele já manda aviso
// para celular, e manda bem.

/**
 * Quanto tempo a mesma causa fica em silêncio depois de avisar.
 *
 * Sem este freio, um deploy ruim em horário de pico vira trezentos
 * avisos em dez minutos, e o resultado previsível é desligar os avisos
 * -- aí o próximo erro de verdade não chega a ninguém.
 */
const SILENCIO_MS = 30 * 60 * 1000;

/**
 * O freio de dentro da própria máquina, antes de encostar no banco.
 *
 * A Neon cobra tempo de banco acordado, e erro em rajada (uma rota
 * quebrada sendo chamada mil vezes por minuto) escreveria mil vezes.
 * Cada função da Vercel tem o seu mapa e ele morre com ela, então isto
 * não é garantia -- é o corte do pior caso, que é o que importa.
 */
const GUARDA_MS = 60_000;
const VISTOS = new Map<string, number>();

function daErro(erro: unknown): { mensagem: string; pilha: string | null } {
  if (erro instanceof Error) {
    return {
      mensagem: erro.message || erro.name,
      // as primeiras linhas bastam para achar o arquivo; o resto é node_modules
      pilha: erro.stack ? erro.stack.split("\n").slice(0, 12).join("\n").slice(0, 4000) : null,
    };
  }
  return { mensagem: String(erro).slice(0, 500), pilha: null };
}

/**
 * Registra um erro e, se for o caso, apita no celular do admin.
 *
 * **Nunca levanta exceção.** Ela é chamada de dentro de `catch` e de
 * dentro do gancho do Next; se ela mesma quebrasse, derrubaria a tela
 * que estava tentando salvar, e o erro de verdade sumiria atrás do erro
 * do registrador.
 *
 * `mensagem` entra no lugar de `erro` quando o defeito não é uma
 * exceção: resposta 401 de um serviço de fora, canal do WhatsApp
 * desconectado, chave faltando. É justamente esse tipo que falhava em
 * silêncio.
 */
export async function registrarErro(entrada: {
  erro?: unknown;
  mensagem?: string;
  /** a rota, a URL ou o ponto do sistema onde aconteceu */
  rota?: string | null;
  /** quem registrou: "App Router:route", "ia/anthropic", "uazapi/envio" */
  origem: string;
  restaurantId?: string | null;
}): Promise<void> {
  try {
    const { mensagem, pilha } =
      entrada.mensagem !== undefined ? { mensagem: entrada.mensagem.slice(0, 500), pilha: null } : daErro(entrada.erro);
    if (!mensagem) return;

    const rota = entrada.rota ?? null;
    const chave = impressaoDigital(rota, `${entrada.origem} ${mensagem}`);

    const agora = Date.now();
    const visto = VISTOS.get(chave);
    if (visto && agora - visto < GUARDA_MS) return;
    // o mapa não pode crescer sem fim numa função de vida longa
    if (VISTOS.size > 200) VISTOS.clear();
    VISTOS.set(chave, agora);

    // Sempre aparece no log também, mesmo registrando.
    //
    // O log é o que funciona quando o banco é justamente o que caiu -- e
    // nesse caso é o único lugar onde o erro vai existir.
    console.error(`[erro] ${entrada.origem} · ${rota ?? "sem rota"} · ${mensagem}`);

    const linha = await db.erroDoSistema.upsert({
      where: { chave },
      create: {
        chave,
        mensagem,
        pilha,
        rota,
        origem: entrada.origem,
        restaurantId: entrada.restaurantId ?? null,
      },
      update: {
        vezes: { increment: 1 },
        ultimaEm: new Date(),
        // a mensagem e a pilha mais recentes substituem as antigas: é a
        // última vez que interessa quando se vai consertar
        mensagem,
        pilha,
        // voltou a acontecer: deixa de estar resolvido e volta a avisar
        resolvido: false,
        restaurantId: entrada.restaurantId ?? undefined,
      },
      select: { id: true, vezes: true, avisadoEm: true },
    });

    // O `avisadoEm` que volta do upsert é o de ANTES desta vez, porque o
    // update não mexe nele -- é exatamente o que se precisa comparar.
    if (linha.avisadoEm && agora - linha.avisadoEm.getTime() < SILENCIO_MS) return;

    await db.erroDoSistema.update({ where: { id: linha.id }, data: { avisadoEm: new Date() } });
    await avisarAdminDeErro({ mensagem, rota, vezes: linha.vezes });
  } catch (falha) {
    // o registrador falhou: sobra o log, e a tela de quem chamou segue viva
    console.error("[erro] não deu para registrar o erro:", falha instanceof Error ? falha.message : falha);
  }
}
