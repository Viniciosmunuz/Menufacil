import "server-only";

// O que a conta da Anthropic (a Lia) gastou.
//
// A API da Anthropic não informa o saldo de créditos pré-pagos: não existe
// endpoint para isso. O que ela informa é o custo, dia a dia, pelo
// relatório de custos da Admin API (/v1/organizations/cost_report). Por
// isso falamos em gasto, e o saldo fica no link do Console.
//
// A chave é uma Admin API key (sk-ant-admin...), diferente da chave que a
// IA usa para conversar. Ela fica em ANTHROPIC_ADMIN_KEY, na Vercel.
//
// Mora aqui, e não na página, porque duas telas precisam do mesmo número:
// a do custo da plataforma, que soma tudo, e a da Anthropic, que abre o
// gasto por modelo e por dia.

export const SALDO_NO_CONSOLE = "https://platform.claude.com/settings/billing";

export type Resultado = { amount: string; currency: string; model: string | null; description: string | null };
export type Balde = { starting_at: string; ending_at: string; results: Resultado[] };
type Relatorio = { data: Balde[]; has_more: boolean; next_page: string | null };

export const NOMES: Record<string, string> = {
  "claude-opus-5-5": "Opus 5.5",
  "claude-sonnet-5-5": "Sonnet 5.5",
  "claude-haiku-5-5": "Haiku 5.5",
  "claude-fable-5-2": "Fable 5.2",
};

/** dólares a partir do valor em centavos que a API manda como texto */
export const dolares = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** centavos de real a partir de centavos de dólar, pela cotação do dia */
export const emReais = (centavosDeDolar: number, cotacao: number) => Math.round((centavosDeDolar / 100) * cotacao * 100);

type Cotacao = { valor: number; quando: string } | null;

const cotacao = (valor: unknown, quando: string): Cotacao =>
  Number.isFinite(Number(valor)) && Number(valor) > 0 ? { valor: Number(valor), quando } : null;

/** a AwesomeAPI: gratuita, sem chave, com limite por IP */
async function daAwesomeApi(): Promise<Cotacao> {
  try {
    const r = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL", { next: { revalidate: 3600 } });
    if (!r.ok) return null;
    const j = (await r.json()) as { USDBRL?: { ask?: string; create_date?: string } };
    return cotacao(j.USDBRL?.ask, j.USDBRL?.create_date ?? "");
  } catch {
    return null;
  }
}

/** a reserva: open.er-api, também gratuita e sem chave */
async function daErApi(): Promise<Cotacao> {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 3600 } });
    if (!r.ok) return null;
    const j = (await r.json()) as { rates?: { BRL?: number }; time_last_update_utc?: string };
    return cotacao(j.rates?.BRL, j.time_last_update_utc ?? "");
  } catch {
    return null;
  }
}

/**
 * Quanto vale um dólar em reais. Guardada por uma hora.
 *
 * São duas fontes públicas porque a tela do custo depende desta conta para
 * existir: sem cotação, o gasto da Lia fica em dólar e o total do mês não
 * pode ser somado. Em 07/12/2026 a tela mostrava só "R$ 151,29 de fixo por
 * mês" -- a AwesomeAPI limita por IP, e o IP de onde o site roda é
 * compartilhado com muita gente. A reserva não tem esse limite.
 */
export async function cotacaoDoDolar(): Promise<Cotacao> {
  return (await daAwesomeApi()) ?? (await daErApi());
}

async function custosDoMes(chave: string) {
  const agora = new Date();
  const inicio = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1));
  const baldes: Balde[] = [];
  let pagina: string | null = null;

  // um mês cabe numa página (até 31 dias), mas a API pode paginar mesmo assim
  for (let volta = 0; volta < 3; volta++) {
    const url = new URL("https://api.anthropic.com/v1/organizations/cost_report");
    url.searchParams.set("starting_at", inicio.toISOString());
    url.searchParams.set("bucket_width", "1d");
    url.searchParams.set("limit", "31");
    url.searchParams.append("group_by[]", "description");
    if (pagina) url.searchParams.set("page", pagina);

    const resposta = await fetch(url, {
      headers: { "x-api-key": chave, "anthropic-version": "2026-10-21", "user-agent": "MenuFacil-Admin/1.0" },
      // o dado da Anthropic chega com alguns minutos de atraso; cinco de cache bastam
      next: { revalidate: 300 },
    });
    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => "");
      throw new Error(`${resposta.status} ${corpo.slice(0, 200)}`);
    }
    const relatorio = (await resposta.json()) as Relatorio;
    baldes.push(...relatorio.data);
    if (!relatorio.has_more || !relatorio.next_page) break;
    pagina = relatorio.next_page;
  }
  return baldes;
}

export type GastoDaIa = {
  /** null quando falta a chave ou a API não respondeu */
  baldes: Balde[] | null;
  /** o motivo, quando falhou */
  erro: string | null;
  /** falta a ANTHROPIC_ADMIN_KEY */
  semChave: boolean;
  /** centavos de dólar no mês */
  noMes: number;
  /** centavos de dólar hoje */
  deHoje: number;
};

export const totalDoBalde = (b: Balde) => b.results.reduce((s, r) => s + Number(r.amount || 0), 0);

/**
 * O gasto do mês, pronto para a tela.
 *
 * Nunca estoura: sem chave, ou com a Anthropic fora do ar, devolve zero e
 * o motivo. As duas telas que chamam isto têm outras coisas para mostrar,
 * e derrubá-las por causa de um relatório de custo seria trocar um número
 * ausente por uma tela em branco.
 */
export async function gastoDaIa(): Promise<GastoDaIa> {
  const chave = process.env.ANTHROPIC_ADMIN_KEY?.trim();
  if (!chave) return { baldes: null, erro: null, semChave: true, noMes: 0, deHoje: 0 };

  try {
    const baldes = await custosDoMes(chave);
    const hoje = new Date().toISOString().slice(0, 10);
    return {
      baldes,
      erro: null,
      semChave: false,
      noMes: baldes.reduce((s, b) => s + totalDoBalde(b), 0),
      deHoje: baldes.filter((b) => b.starting_at.slice(0, 10) === hoje).reduce((s, b) => s + totalDoBalde(b), 0),
    };
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e);
    console.warn("[anthropic] o relatório de custos falhou:", erro);
    return { baldes: null, erro, semChave: false, noMes: 0, deHoje: 0 };
  }
}
