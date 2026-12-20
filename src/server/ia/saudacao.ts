import "server-only";

/**
 * A resposta ao "oi", sem gastar IA.
 *
 * A maioria das conversas no WhatsApp do restaurante é um cumprimento e
 * nada mais: o cliente escreve "oi", recebe o link e vai pedir por lá.
 * Até aqui, cada um desses "oi" disparava uma chamada ao modelo
 * carregando as regras e o cardápio inteiro -- 17.800 tokens para montar
 * uma mensagem que é sempre a mesma. Medido no Papaléguas, isso era
 * metade da conta do mês.
 *
 * Agora o código responde esses casos com o mesmo texto, sem chamar
 * ninguém. O cliente recebe exatamente o que receberia antes.
 *
 * **A detecção é conservadora de propósito.** O risco aqui não é gastar
 * um pouco mais: é responder com um texto pronto para quem já disse o
 * que quer, que é o oposto de tudo o que foi ajustado no prompt dela.
 * Então só passa por aqui quem escreveu um cumprimento e **nada além**:
 * qualquer palavra fora da lista manda a conversa para a IA.
 */

/** as palavras que, sozinhas ou juntas, ainda são só um cumprimento */
const CUMPRIMENTOS = new Set([
  "oi",
  "ola",
  "opa",
  "eai",
  "eae",
  "alo",
  "hey",
  "hi",
  "bom",
  "boa",
  "dia",
  "tarde",
  "noite",
  "tudo",
  "bem",
  "blz",
  "beleza",
  "boas",
  "vindas",
  "e",
  "ai",
  "pessoal",
  "amigo",
  "amiga",
  "gente",
  "moço",
  "moca",
  "por",
  "favor",
  "pfv",
  "pf",
]);

/**
 * Tira acento, emoji e pontuação -- sobra só a palavra.
 *
 * E encolhe letra repetida: "obrigadaa", "okk", "oiii", "vlwww" viram
 * "obrigada", "ok", "oi", "vlw". Quem escreve no WhatsApp estica a vogal
 * para soar simpático, e em 02/12/2026 um "obrigadaa" da Letícia passou
 * batido pela lista e fez a Lia chamar uma pessoa à toa.
 *
 * Encolher toda repetição é seguro aqui porque nenhuma palavra das duas
 * listas tem letra dobrada -- não há "carro" nem "assim" entre elas.
 */
export function limpar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1+/g, "$1")
    .split(/\s+/)
    .filter(Boolean);
}

/** a palavra (já limpa) é de cumprimento? */
export function ehCumprimento(palavra: string) {
  return CUMPRIMENTOS.has(palavra);
}

/**
 * É só um cumprimento?
 *
 * Mensagem longa não passa nem que só tenha cumprimento: "oi oi oi oi
 * oi, tem entrega?" com a pergunta cortada no meio ainda é alguém
 * querendo saber de entrega. Quarenta letras é um "oi, boa noite, tudo
 * bem?" com folga.
 */
export function soUmCumprimento(texto: string) {
  const bruto = texto.trim();
  if (!bruto || bruto.length > 40) return false;
  const palavras = limpar(bruto);
  // sem palavra nenhuma é emoji solto, figurinha ou pontuação: também é
  // um "oi" -- mas só quando é curto mesmo
  if (palavras.length === 0) return bruto.length <= 8;
  if (palavras.length > 6) return false;
  return palavras.every((p) => CUMPRIMENTOS.has(p));
}

/**
 * A palavra que, sozinha, encerra a conversa.
 *
 * Duas listas e não uma, porque "boa noite" é das duas pontas: abre a
 * conversa e também fecha ("obrigado, boa noite"). Posta solta numa lista
 * só, ela fazia um "Bom dia" de chegada passar por despedida -- e a Lia
 * ficaria muda para quem estava chegando. Então é preciso haver ao menos
 * uma palavra **daqui** para a frase contar como despedida.
 */
const DESPEDIDAS = new Set([
  "ok",
  "okay",
  "oks",
  "okey",
  "certo",
  "ta",
  "tah",
  "otimo",
  "perfeito",
  "show",
  "obrigado",
  "obrigada",
  "obg",
  "obgd",
  "brigado",
  "brigada",
  "valeu",
  "vlw",
  "vlws",
  "grato",
  "grata",
  "agradecido",
  "agradecida",
  "blz",
  "beleza",
  "entendi",
  "combinado",
  "ate",
  "tchau",
  "abraco",
  "abracos",
  "bjs",
  "amem",
]);

/**
 * O que pode vir junto sem mudar o sentido.
 *
 * Sozinhas não encerram nada: "boa noite" é chegada, "muito" é advérbio
 * solto, "sim" é resposta. Ao lado de uma despedida, viram enfeite dela.
 */
const ACOMPANHA = new Set([
  "bom",
  "boa",
  "dia",
  "tarde",
  "noite",
  "muito",
  "mesmo",
  "mais",
  "logo",
  "de",
  "nada",
  "e",
  "sim",
  "isso",
  "ai",
  "entao",
  "pra",
  "voce",
  "vc",
  "gente",
]);

/**
 * É só um "ok, obrigado"?
 *
 * Vale junto com uma segunda condição, lá no `atender`: a última coisa que
 * a IA mandou ter sido texto pronto. As duas juntas descrevem a conversa
 * em que ela nunca atendeu ninguém -- mandou a saudação e os avisos do
 * pedido feito pelo link -- e o cliente respondeu "Ok". Responder "Por
 * nada!" ali é uma chamada do modelo paga para dizer nada.
 *
 * Sozinha ela não pode decidir: "ok" depois de "posso confirmar o pedido?"
 * é um **sim**, e calar ali perderia o pedido. Por isso a segunda condição
 * existe, e por isso ela olha o que a IA disse, não o que o cliente disse.
 *
 * O "sim" está na lista porque "sim, obrigado" é despedida; sozinho,
 * depois de uma pergunta de verdade, ele cai na segunda condição e passa.
 */
export function soUmAgradecimento(texto: string) {
  const bruto = texto.trim();
  if (!bruto || bruto.length > 40) return false;
  const palavras = limpar(bruto);
  // emoji solto e curto (👍, ❤️, 🙏) também encerra
  if (palavras.length === 0) return bruto.length <= 8;
  if (palavras.length > 5) return false;
  // toda palavra conhecida, e ao menos uma que encerre de verdade
  return palavras.every((p) => DESPEDIDAS.has(p) || ACOMPANHA.has(p)) && palavras.some((p) => DESPEDIDAS.has(p));
}

/**
 * O emoji que abre a mensagem.
 *
 * O prompt pede para trocar o 🍔 por um que combine com a comida da
 * casa, e o modelo fazia isso lendo o cardápio. Aqui a escolha é pelo
 * que o cardápio tem mais: é menos esperto que o modelo e acerta o
 * suficiente -- numa pizzaria sai 🍕, numa hamburgueria 🍔.
 */
export function emojiDaCasa(cardapio: string) {
  const texto = cardapio.toLowerCase();
  const conta = (termo: string) => (texto.match(new RegExp(termo, "g")) ?? []).length;
  const candidatos: [string, number][] = [
    ["🍕", conta("pizza")],
    ["🍔", conta("burger|x-|hamburg")],
    ["🍣", conta("sushi|temaki|yakisoba")],
    ["🍨", conta("acai|sorvete|milk")],
    ["🍗", conta("frango|galeto|asinha")],
    ["🥘", conta("massa|lasanha|macarr")],
  ];
  candidatos.sort((a, b) => b[1] - a[1]);
  return candidatos[0][1] > 0 ? candidatos[0][0] : "🍽️";
}

/**
 * O texto da boas-vindas.
 *
 * É o mesmo modelo que está no prompt dela, palavra por palavra -- se um
 * mudar, o outro muda junto, senão o cliente recebe uma mensagem
 * diferente conforme o caminho que a conversa tomou.
 *
 * O link vai sozinho na linha dele, inteiro e sem formatação em volta,
 * para o WhatsApp mostrar a prévia do cardápio.
 */
export function textoDaSaudacao({
  nome,
  link,
  emoji,
}: {
  nome: string;
  link: string;
  emoji: string;
}) {
  return [
    `${emoji} Olá! Seja bem-vindo(a) ao *${nome}*! 😊`,
    "",
    "Aqui é a Lia, assistente virtual do restaurante.",
    "",
    "*É pelo nosso cardápio digital que você faz o pedido:*",
    "",
    link,
    "",
    "📲 Escolha e finalize por lá mesmo. O pedido cai direto aqui pra gente ✅",
  ].join("\n");
}
