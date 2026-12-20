import { TIME_ZONE } from "@/lib/format";

/**
 * Quanto a Lia gasta, e quando ela para de gastar.
 *
 * Pedido dele em 20/12/2026: um teto de gasto por restaurante, que nasce
 * ilimitado e só ele define, no admin. A conta é feita aqui, com os tokens
 * que a Anthropic devolve em cada resposta e o preço de tabela do modelo.
 * É uma estimativa: o número oficial é o do relatório de custos da
 * Anthropic, na tela de Custo do admin, que não separa por restaurante.
 */

/** dólares por milhão de tokens: entrada, saída, leitura do cache, escrita no cache de 1 hora */
type Preco = { entrada: number; saida: number; cache: number; escrito: number };

/**
 * Preços de tabela em 20/12/2026. A escrita no cache de 1 hora (é o que a
 * Lia usa) custa o dobro da entrada.
 */
export const PRECOS: Record<string, Preco> = {
  "claude-opus-5-5": { entrada: 4, saida: 20, cache: 0.2, escrito: 8 },
  "claude-sonnet-5-5": { entrada: 2, saida: 10, cache: 0.1, escrito: 4 },
  "claude-haiku-5-5": { entrada: 0.1, saida: 0.5, cache: 0.01, escrito: 0.2 },
  "claude-fable-5-2": { entrada: 8, saida: 40, cache: 0.2, escrito: 16 },
};

/** modelo que não está na tabela: conta pelo mais caro dos que a Lia usa, para o teto errar para menos */
const PRECO_DESCONHECIDO = PRECOS["claude-opus-5-5"];

export type Tokens = { entrada: number; saida: number; cache: number; escrito: number };

/** o custo de uma resposta, em milionésimos de dólar (inteiro, para somar no banco sem perder nada) */
export function custoEmMicrodolares(modelo: string, t: Tokens) {
  const p = PRECOS[Object.keys(PRECOS).find((m) => modelo.startsWith(m)) ?? ""] ?? PRECO_DESCONHECIDO;
  // preço por milhão de tokens × tokens = milionésimos de dólar
  return Math.round(t.entrada * p.entrada + t.saida * p.saida + t.cache * p.cache + t.escrito * p.escrito);
}

/** o dia no fuso do restaurante, como chave: "2026-12-20" */
export function diaDe(agora: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    agora,
  );
}

/** o primeiro dia do mês do `dia`: "2026-12-01" */
export const inicioDoMes = (dia: string) => `${dia.slice(0, 8)}01`;

/** cotação de reserva quando nenhuma fonte responde: alta de propósito, para o teto errar para menos */
export const COTACAO_RESERVA = 6.5;

/** milionésimos de dólar em centavos de real */
export const emCentavosDeReal = (microdolares: number, cotacao: number) => Math.round((microdolares / 1_000_000) * cotacao * 100);

/** Passou do teto? Sem teto (null), nunca. */
export function passouDoTeto(gastoHojeMicro: number, tetoCentavos: number | null, cotacao: number) {
  if (tetoCentavos == null) return false;
  return emCentavosDeReal(gastoHojeMicro, cotacao) >= tetoCentavos;
}

/** "25,00" ou "25" → 2500; vazio → null (sem limite); o resto → undefined (inválido) */
export function lerTeto(texto: string): number | null | undefined {
  const limpo = texto.trim().replace(/^R\$\s*/i, "");
  if (!limpo) return null;
  const normal = limpo.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return undefined;
  const centavos = Math.round(Number(normal) * 100);
  return centavos > 0 && centavos <= 100_000_00 ? centavos : undefined;
}

/** a mensagem para o cliente quando o teto do dia acabou */
export const textoDoTeto = (link: string) => `No momento, os pedidos são pelo nosso cardápio:\n\n${link}`;
