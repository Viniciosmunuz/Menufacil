import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "@/generated/prisma/client";
import { queMudou } from "@/lib/fila-mudou";
import { avisarQueAFilaMudou } from "@/server/print/fila-mudou";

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
  /Server has closed the connection|Connection terminated|socket disconnected|ECONNRESET|ECONNREFUSED|EPIPE|ETIMEDOUT|Authentication timed out|Can.t reach database server|Connection closed|ConnectionClosed|timeout exceeded when trying to connect/i;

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
 * A pausa entre uma tentativa e outra, que cresce a cada uma.
 *
 * Ela existe porque a troca de cano não é instantânea: sem pausa, a
 * tentativa seguinte às vezes pega o mesmo cano meio fechado. E cresce
 * porque o que derrubava o cardápio não era um cano morto isolado, e sim
 * o banco engasgado no movimento da noite: 120 ms não bastavam para ele
 * se recuperar, 240 ms dão mais chance sem o cliente sentir a espera.
 */
const ESPERA_MS = 120;

/**
 * Os canos até o banco, escolhidos em vez de herdados.
 *
 * Tudo aqui estava no padrão de fábrica do `pg`, e cada padrão desses
 * custou uma noite de erro no Papaléguas e na Gostoso Burguer:
 *
 * - **10 canos por cópia da função.** A Vercel sobe várias cópias no
 *   movimento da noite, e viravam centenas de canos chegando no Neon ao
 *   mesmo tempo. É de onde vem o "Authentication timed out": o banco não
 *   dá conta de abrir todos e desiste. Cinco é o bastante para a
 *   simultaneidade de uma cópia e não faz multidão.
 *
 * - **Espera eterna para abrir um cano.** Com o banco apertado a fila só
 *   crescia. Dez segundos e desiste: a repetição logo abaixo tenta de
 *   novo, e o cliente espera menos para ver a página.
 *
 * - **Cano sem prazo de validade.** Este é o pior. A função congela entre
 *   um acesso e outro, e nesse tempo o banco fecha o cano do lado dele.
 *   Ao descongelar, a função usa um cano morto sem saber -- o "Server has
 *   closed the connection" e o "Connection terminated unexpectedly". Com
 *   quatro minutos de validade o cano é trocado antes de apodrecer.
 */
const CANOS = 5;
const ESPERA_PARA_ABRIR_MS = 10_000;
const VALIDADE_DO_CANO_S = 240;
const CANO_PARADO_MS = 10_000;

/**
 * O TLS dito em código, e não na URL.
 *
 * O `pg` 8.23 passou a tratar `sslmode=require` como verificação completa
 * do certificado, e avisa a cada conexão -- eram milhares de linhas de
 * aviso por dia no registro da Vercel. Tirando o `sslmode` da URL o aviso
 * some, e o que fica é a mesma coisa dita sem ambiguidade: TLS com o
 * certificado conferido, que é o que o Neon serve.
 *
 * `sslmode=disable` é o banco local do `prisma dev`, que não fala TLS. Ele
 * continua valendo, senão nada roda nesta máquina.
 */
export function canoDoBanco(url: string | undefined) {
  if (!url) return { connectionString: url, ssl: undefined };
  try {
    const endereco = new URL(url);
    const modo = endereco.searchParams.get("sslmode");
    endereco.searchParams.delete("sslmode");
    return {
      connectionString: endereco.toString(),
      ssl: modo === "disable" ? false : { rejectUnauthorized: true },
    };
  } catch {
    // URL que não parseia: deixa passar como veio, para o adapter dar o
    // erro dele, que é mais claro do que qualquer coisa inventada aqui.
    return { connectionString: url, ssl: undefined };
  }
}

/**
 * O pool de canos até o banco, sem o `attachDatabasePool`.
 *
 * Em 17/12/2026 entrou aqui o `attachDatabasePool` da Vercel, para soltar
 * os canos parados antes de a função congelar (eram os "Connection
 * terminated due to connection timeout" da atualização do cardápio
 * público, à noite). Só que ele faz isso **segurando a função acordada**
 * até o cano parado vencer: depois de cada consulta, mais
 * `CANO_PARADO_MS` (10 s) de função de pé.
 *
 * O Print Fácil e o Menu Fácil PC perguntam pela fila de impressão a cada
 * cinco segundos e pouco, o dia inteiro, com a loja aberta ou fechada. Com
 * uma pergunta chegando antes de os 10 s vencerem, a função nunca mais
 * congelou: memória da Vercel cobrada 24 horas por dia. A conta foi de uns
 * 3 GB-h por dia para 45 GB-h só na rota da impressora em 18/12/2026, e o
 * plano grátis inteiro tem 360 GB-h por mês.
 *
 * Sem ele, a função volta a congelar logo depois de responder. Os canos
 * que voltarem mortos do congelamento continuam cobertos pelo que já
 * existia antes: validade de quatro minutos por cano e três tentativas
 * em toda leitura (`createClient`, logo abaixo).
 */
function criarPool() {
  const pool = new Pool({
    ...canoDoBanco(process.env.DATABASE_URL),
    max: CANOS,
    connectionTimeoutMillis: ESPERA_PARA_ABRIR_MS,
    idleTimeoutMillis: CANO_PARADO_MS,
    maxLifetimeSeconds: VALIDADE_DO_CANO_S,
  });
  // cano que cai parado no pool não pode derrubar o processo inteiro:
  // o pool descarta e abre outro no próximo acesso
  pool.on("error", (erro) => console.warn("[db] cano parado caiu:", erro.message));
  return pool;
}

function createClient() {
  const adapter = new PrismaPg(criarPool());
  return new PrismaClient({ adapter }).$extends({
    query: {
      async $allOperations({ model, operation, args, query }) {
        const resultado = await tentar(operation, () => query(args));
        // A fila de impressão guardada (loja fechada, banco dormindo) cai
        // a cada gravação que mexe nela. Só depois de a gravação dar certo:
        // gravação que falhou não mudou nada. Veja `src/lib/fila-mudou.ts`.
        await avisarQueAFilaMudou(queMudou(model, operation, args));
        return resultado;
      },
    },
  }) as unknown as PrismaClient;
}

async function tentar<T>(operation: string, rodar: () => Promise<T>): Promise<T> {
  let ultimo: unknown;
  // Três tentativas, não duas. A primeira paga o cano morto; a
  // segunda já sai num novo. A terceira existe porque, na noite de
  // pico, a segunda chegava enquanto o banco ainda estava
  // engasgado -- e foi aí que o cliente viu erro.
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      return await rodar();
    } catch (erro) {
      if (!LEITURAS.has(operation) || !ehErroDeConexao(erro)) throw erro;
      ultimo = erro;
      if (tentativa === 3) break;
      console.warn(`[db] conexão caiu em ${operation}, tentativa ${tentativa} de 3`);
      // A pausa cresce: a troca de cano não é instantânea, e numa
      // noite apertada vale dar mais tempo na segunda espera.
      await new Promise((r) => setTimeout(r, ESPERA_MS * tentativa));
    }
  }
  throw ultimo;
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
