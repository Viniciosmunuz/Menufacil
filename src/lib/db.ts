import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

// Um cliente só por processo. Em desenvolvimento o hot reload recarrega os
// módulos, então o cliente fica guardado no globalThis para não abrir uma
// conexão nova a cada edição.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * A conexão que morreu enquanto a função dormia.
 *
 * A função da Vercel fica congelada entre um acesso e outro, e nesse tempo
 * o banco fecha a conexão do outro lado. No acesso seguinte o cano velho
 * não existe mais, e a consulta quebra antes de sair. Entre 27/11 e
 * 03/12/2026 isso derrubou a página do cardápio 24 vezes, para até 16
 * pessoas diferentes -- cliente que abriu o link da Lia e não viu cardápio
 * nenhum.
 *
 * São quatro erros com o mesmo fundo: conexão fechada pelo servidor, TLS
 * cortado antes de completar, autenticação estourando o tempo e conexão
 * terminada sem aviso. O código vem no `code` quando o Prisma reconhece, e
 * no texto quando ele só repassa o que o driver disse -- por isso os dois
 * caminhos.
 */
const CODIGOS_DE_CONEXAO = new Set([
  "P1001", // não alcançou o servidor
  "P1002", // o servidor demorou demais para responder
  "P1017", // o servidor fechou a conexão
  "P2024", // esgotou o tempo esperando uma conexão livre
  "P2039", // erro do driver repassado (o "Authentication timed out" veio assim)
]);

const TEXTOS_DE_CONEXAO =
  /Server has closed the connection|Connection terminated|socket disconnected|ECONNRESET|ECONNREFUSED|EPIPE|ETIMEDOUT|Authentication timed out|Can't reach database server|Connection closed|ConnectionClosed/i;

/** o erro é de cano, e não da consulta em si? */
export function ehErroDeConexao(erro: unknown): boolean {
  if (!erro || typeof erro !== "object") return false;
  const code = (erro as { code?: unknown }).code;
  if (typeof code === "string" && CODIGOS_DE_CONEXAO.has(code)) return true;
  // o driver embrulha o erro de verdade; o texto do Prisma carrega os dois
  const texto = [
    (erro as { message?: unknown }).message,
    (erro as { meta?: { driverAdapterError?: { message?: unknown } } }).meta?.driverAdapterError?.message,
  ]
    .filter((t): t is string => typeof t === "string")
    .join(" ");
  return TEXTOS_DE_CONEXAO.test(texto);
}

/**
 * Só leitura é repetida, e isso não é excesso de zelo.
 *
 * Dentro de uma transação o cano caiu junto com ela. Repetir a consulta
 * abriria **outro** cano, fora da transação, e uma escrita que deveria ter
 * sido desfeita ficaria gravada sozinha. Ler de novo não grava nada, então
 * é seguro; gravar de novo não é, e continua falhando como antes.
 *
 * As quatro quedas que motivaram isto eram todas leitura da página do
 * cardápio, que é o que o cliente abre.
 */
const LEITURAS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "$queryRaw",
  "$queryRawUnsafe",
]);

/**
 * Uma repetição, e só uma.
 *
 * A primeira tentativa é que paga o cano morto; a segunda já sai num novo.
 * Se a segunda também cair, o banco está fora mesmo, e insistir só faria o
 * cliente esperar mais para ver o mesmo erro.
 *
 * A pausa curta existe porque a troca de conexão não é instantânea: sem
 * ela, a segunda tentativa às vezes pega o mesmo cano meio fechado.
 */
const ESPERA_MS = 120;

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter }).$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        try {
          return await query(args);
        } catch (erro) {
          if (!LEITURAS.has(operation) || !ehErroDeConexao(erro)) throw erro;
          console.warn(`[db] conexão caiu em ${operation}, tentando de novo`);
          await new Promise((r) => setTimeout(r, ESPERA_MS));
          return await query(args);
        }
      },
    },
  }) as unknown as PrismaClient;
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
