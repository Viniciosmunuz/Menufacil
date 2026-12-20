// Quando alguém do restaurante entra na conversa.
//
// Três decisões que o `atender` toma olhando as falas da equipe, separadas
// aqui porque são contas puras -- dá para testar sem banco.

/**
 * O registro de que a própria Lia chamou alguém.
 *
 * É gravado como HUMANO (é o que a faz ficar quieta), mas ninguém falou
 * nada: é ela avisando que passou a conversa. O mesmo texto que o
 * `atender` grava.
 */
export const MARCA_CHAMOU = "[a IA chamou alguém do restaurante]";

/** a Lia chamou e ninguém respondeu ainda: ela espera isto e volta */
export const CHAMOU_ESPERA_MIN = 30;

/**
 * Alguém da equipe respondeu de verdade: a conversa é dela por este tempo.
 *
 * Eram os mesmos 30 minutos do chamado, e 30 minutos é pouco para quem
 * está no balcão. No pedido #8 da Ana, em 19/12/2026, a equipe respondeu,
 * a Ana disse "Sim", a equipe disse "Ok" -- e quando a Ana escreveu "tiver
 * pronto avisa", mais de meia hora depois, a Lia voltou por cima da equipe
 * pedindo a confirmação de novo. Quem assumiu a conversa continua nela até
 * o pedido sair, o restaurante fechar e abrir, ou passar este tempo sem
 * ninguém da equipe falar.
 */
export const EQUIPE_ASSUMIU_H = 2;

/**
 * Passado este tempo da última fala da equipe, a mensagem nova do cliente
 * vira um chamado no painel: a Lia continua quieta, mas alguém fica sabendo
 * que ele escreveu e está esperando.
 */
export const EQUIPE_LEMBRA_MIN = 30;

export type FalaDaEquipe = { texto: string; createdAt: Date };

export type Silencio =
  | { quieta: false }
  /** a Lia chamou alguém há pouco e ninguém respondeu ainda */
  | { quieta: true; motivo: "chamou" }
  /** alguém da equipe respondeu: a conversa é dela */
  | { quieta: true; motivo: "equipe"; ultima: FalaDaEquipe };

/**
 * A Lia deve ficar quieta agora?
 *
 * `falas` são os registros HUMANO da conversa desde `recomeco` (loja
 * reaberta ou pedido entregue); a ordem não importa.
 */
export function silencioDaEquipe(falas: FalaDaEquipe[], agora: number, recomeco = 0): Silencio {
  const valem = falas.filter((f) => f.createdAt.getTime() >= recomeco);
  const daEquipe = valem
    .filter((f) => f.texto !== MARCA_CHAMOU)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const ultima = daEquipe[0];
  if (ultima && agora - ultima.createdAt.getTime() <= EQUIPE_ASSUMIU_H * 60 * 60_000) {
    return { quieta: true, motivo: "equipe", ultima };
  }
  const chamou = valem.some(
    (f) => f.texto === MARCA_CHAMOU && agora - f.createdAt.getTime() <= CHAMOU_ESPERA_MIN * 60_000,
  );
  return chamou ? { quieta: true, motivo: "chamou" } : { quieta: false };
}

/** sem acento, minúsculo, só letras e números */
const limpar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * A equipe perguntou se o cliente confirma o pedido?
 *
 * "Confirma o pedido?", "posso confirmar?", "confirmo pra você?", "pode
 * fechar?". Precisa terminar em pergunta: "pedido confirmado" é aviso, e
 * um "ok" depois dele não é confirmação de nada.
 */
export function equipePediuConfirmacao(texto: string) {
  if (!texto.trim().endsWith("?")) return false;
  const t = limpar(texto);
  return /\bconfirm/.test(t) || /\b(pode|posso) (fechar|mandar|lancar|passar)\b/.test(t) || /\bfecha(mos)? o pedido\b/.test(t);
}

/** o que é um sim, sozinho ou com enfeite */
const SIM = new Set([
  "sim",
  "s",
  "ss",
  "simm",
  "isso",
  "pode",
  "ok",
  "okay",
  "blz",
  "beleza",
  "certo",
  "confirmo",
  "confirma",
  "confirmado",
  "fechou",
  "fechado",
  "manda",
  "bora",
  "claro",
  "uhum",
  "aham",
  "perfeito",
]);
const ENFEITE = new Set([
  "pode",
  "sim",
  "mesmo",
  "ta",
  "tá",
  "esta",
  "e",
  "isso",
  "ai",
  "por",
  "favor",
  "pf",
  "pfv",
  "obrigado",
  "obrigada",
  "obg",
  "confirmar",
  "mandar",
  "fechar",
  "certinho",
  "tudo",
  "certo",
  "ok",
]);

/**
 * É um "sim" curto, sem mudar nada?
 *
 * De propósito estreito: "sim, mas tira a cebola" muda o pedido, e quem
 * decide o que fazer com isso é a equipe, que está na conversa. Só a
 * concordância pura cria o pedido sozinha.
 */
export function ehSimCurto(texto: string) {
  const bruto = texto.trim();
  if (!bruto || bruto.length > 40) return false;
  if (/^(👍|✅|👌)+$/u.test(bruto.replace(/\s/g, ""))) return true;
  const palavras = limpar(bruto).split(" ").filter(Boolean);
  if (palavras.length === 0 || palavras.length > 5) return false;
  if (palavras.some((p) => p === "nao" || p === "mas")) return false;
  return palavras.every((p) => SIM.has(p) || ENFEITE.has(p)) && palavras.some((p) => SIM.has(p));
}
