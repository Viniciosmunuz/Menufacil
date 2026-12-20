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
 * fechar?", "posso mandar fazer?". Com ponto de interrogação, ou começando
 * pela própria pergunta ("Confirma o pedido", "Posso confirmar"), que é
 * como muita gente escreve no WhatsApp. "Pedido confirmado" é aviso, não
 * pergunta, e um "ok" depois dele não confirma nada.
 */
export function equipePediuConfirmacao(texto: string) {
  const t = limpar(texto);
  const pergunta = texto.trim().endsWith("?");
  const comecaPerguntando = /^(confirma|confirmo|posso confirmar|pode confirmar|posso fechar|pode fechar|posso mandar fazer|pode mandar fazer)\b/.test(t);
  if (!pergunta && !comecaPerguntando) return false;
  return (
    /\bconfirm/.test(t) ||
    /\b(pode|posso) (fechar|mandar|lancar|passar|fazer|preparar)\b/.test(t) ||
    /\bfecha(mos)? o pedido\b/.test(t) ||
    /\bmand(o|amos) (fazer|preparar)\b/.test(t)
  );
}

/** o que diz que sim */
const SIM = new Set([
  "sim",
  "s",
  "ss",
  "simm",
  "siim",
  "isso",
  "pode",
  "ok",
  "okay",
  "blz",
  "beleza",
  "certo",
  "certinho",
  "confirmo",
  "confirma",
  "confirmado",
  "confirmada",
  "fechou",
  "fechado",
  "manda",
  "bora",
  "claro",
  "uhum",
  "aham",
  "perfeito",
  "positivo",
  "exato",
]);

/**
 * O que pode vir em volta do sim sem mudar o pedido: o "pode fazer", o
 * "é esse aí o pedido", o "amiga", o "eu já falei". Tudo que não está aqui
 * -- um item, um sabor, "sem", "mais", "troca" -- tira a frase do sim
 * automático, e quem resolve é a equipe, que está na conversa.
 */
const ENFEITE = new Set([
  ...SIM,
  "pode", "ser", "fazer", "faz", "preparar", "prepara", "mandar", "lancar", "lanca", "seguir", "segue",
  "fechar", "confirmar", "confirmado", "por", "favor", "pf", "pfv", "pfvr",
  "e", "e", "eh", "ta", "tah", "esta", "tudo", "mesmo", "esse", "essa", "isso", "ai", "aqui", "o", "a", "os", "as",
  "pedido", "meu", "minha", "pra", "para", "mim", "voces", "vcs", "voce", "vc", "ja", "que", "entao", "agora",
  "eu", "falei", "disse", "vezes", "vez", "umas", "uma", "tres", "duas", "acima", "la",
  "amiga", "amigo", "moca", "moco", "querida", "querido", "gente", "mano", "mana", "irmao", "chefe", "dona", "seu",
  "obrigado", "obrigada", "obg", "brigado", "brigada", "valeu", "vlw", "show", "top", "otimo", "bom", "boa", "legal",
  "noite", "tarde", "dia", "de", "do", "da", "no", "na", "com", "certeza", "com", "pode", "estou", "to", "aguardando",
  "esperando", "fico", "no", "aguardo",
]);

/** o que muda, nega ou pergunta: com qualquer um destes não é um sim puro */
const MUDA = new Set([
  "nao", "mas", "porem", "troca", "trocar", "tira", "tirar", "sem", "mais", "menos", "muda", "mudar", "acrescenta",
  "acrescentar", "coloca", "colocar", "poe", "adiciona", "adicionar", "cancela", "cancelar", "espera", "perai",
  "peraí", "calma", "depois", "outro", "outra", "invés", "inves", "lugar", "quanto", "quando", "qual", "onde",
]);

/**
 * É um "sim" que não muda nada?
 *
 * "Sim", "pode", "sim, pode fazer", "tá certo, amiga, é esse aí o pedido"
 * contam. "Sim, mas tira a cebola", "pode ser de frango", "sim, quanto
 * fica?" não: mudam ou perguntam, e quem decide o que fazer é a equipe.
 */
export function ehSimCurto(texto: string) {
  const bruto = texto.replace(/^\s*🎤\s*/u, "").trim();
  if (!bruto || bruto.length > 160) return false;
  if (bruto.includes("?")) return false;
  if (/^(👍|✅|👌|🙏)+$/u.test(bruto.replace(/\s/g, ""))) return true;
  const palavras = limpar(bruto).split(" ").filter(Boolean);
  if (palavras.length === 0 || palavras.length > 25) return false;
  if (palavras.some((p) => MUDA.has(p))) return false;
  return palavras.every((p) => ENFEITE.has(p)) && palavras.some((p) => SIM.has(p));
}
