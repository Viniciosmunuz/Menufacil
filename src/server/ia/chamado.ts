// O que o cliente vê quando a Lia passa a conversa para uma pessoa.
//
// Pedido dele em 22/12/2026: uma frase curta, que não diz que ela chamou
// alguém nem entrega que é IA -- soa como alguém da loja indo conferir, o
// que combina com o atendente entrando logo depois. As regras de quando
// chamar continuam as mesmas, e o chamado continua indo para o painel e
// para o celular do dono.
//
// **Sem gastar mais.** Antes, depois de chamar, a Lia dava mais uma volta
// no modelo só para escrever o aviso. Agora ela escolhe a frase dentro da
// própria chamada da ferramenta (o campo `frase` do `chamar_pessoa`), e o
// código manda a frase pronta. Onde não há IA pensando -- mensagens demais
// na hora, ou a IA quebrou no meio --, o código sorteia uma delas.
//
// Separado aqui porque é conta pura: dá para testar sem a Anthropic e sem
// banco.

/** as frases que podem ir ao cliente quando ela chama alguém */
export const FRASES_AO_CHAMAR = [
  "Só um instante, vou verificar isso para você.",
  "Um momento, vou confirmar aqui",
  "Deixa eu verificar e já te falo",
  "Opa, só um minutinho!",
] as const;

/** uma das frases, ao acaso: para os casos em que a IA não escolheu */
export function sortearFrase(sorteio: () => number = Math.random) {
  const i = Math.min(FRASES_AO_CHAMAR.length - 1, Math.floor(sorteio() * FRASES_AO_CHAMAR.length));
  return FRASES_AO_CHAMAR[Math.max(0, i)];
}

/**
 * A frase que a IA escolheu no `chamar_pessoa`, se for uma das da lista.
 *
 * O modelo manda o que quiser em `input`, então nada aqui confia nele:
 * texto que não é exatamente uma das frases não vai ao cliente. Aí o
 * código sorteia, e o cliente recebe uma frase da lista do mesmo jeito.
 */
export function fraseEscolhida(input: unknown): string | null {
  if (!input || typeof input !== "object") return null;
  const frase = (input as { frase?: unknown }).frase;
  if (typeof frase !== "string") return null;
  const limpa = frase.trim();
  return (FRASES_AO_CHAMAR as readonly string[]).includes(limpa) ? limpa : null;
}

/** o código do Pix explicado, quando ela parou depois de gerar um */
export const TEXTO_DO_PIX =
  "Segue aqui embaixo o Pix para pagamento. O pedido só começa a ser preparado depois que o pagamento for confirmado.";

/**
 * O texto que vai ao cliente quando a Lia parou sem escrever nada.
 *
 * - Gerou um Pix: o código não pode chegar sozinho, então vai a explicação.
 * - Chamou uma pessoa, ou quebrou no meio (erro da Anthropic, idas e
 *   voltas demais): a frase curta -- a que ela escolheu, ou uma sorteada.
 */
export function textoQuandoParou(temPix: boolean, frase?: string | null, sorteio?: () => number) {
  return temPix ? TEXTO_DO_PIX : (frase ?? sortearFrase(sorteio));
}

export type Saida = string | { imagem: string };

/**
 * A resposta da Lia na ordem em que vai: o texto, o QR, os códigos.
 *
 * Texto vazio não vai: mandar uma mensagem em branco seria pior do que
 * não mandar nada.
 */
export function mensagensAoCliente(r: { texto: string; imagens: string[]; anexos: string[] }): Saida[] {
  return [
    ...(r.texto.trim() ? [r.texto] : []),
    ...r.imagens.map((imagem) => ({ imagem })),
    ...r.anexos.filter((a) => a.trim()),
  ];
}
