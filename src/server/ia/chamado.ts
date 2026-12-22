// O que o cliente vê quando a Lia passa a conversa para uma pessoa.
//
// Pedido dele em 22/12/2026: só uma frase curta e fixa, sem dizer que
// chamou alguém.
//
// A frase sai pronta do código, sem a IA escrever: é isso que economiza.
// Antes, depois de chamar, a Lia dava mais uma volta no modelo só para
// escrever o aviso.
//
// (A versão anterior desta ideia não mandava nada.) As regras de quando chamar
// continuam as mesmas, e o chamado continua indo para o painel e para o
// celular do dono -- o que sumiu foi a frase "vou chamar alguém do
// restaurante, só um instante". Quem assume a conversa fala com o cliente
// normalmente, como se tivesse sido ele a ver a mensagem.
//
// Separado aqui porque é conta pura: dá para testar sem a Anthropic e sem
// banco.

/** o que o cliente recebe quando ela chama alguém: curta, sem prometer atendente */
export const FRASE_AO_CHAMAR = "Já te respondo 😊";

/** o código do Pix explicado, quando ela parou depois de gerar um */
export const TEXTO_DO_PIX =
  "Segue aqui embaixo o Pix para pagamento. O pedido só começa a ser preparado depois que o pagamento for confirmado.";

/**
 * O texto que vai ao cliente quando a Lia parou sem escrever nada.
 *
 * - Gerou um Pix: o código não pode chegar sozinho, então vai a explicação.
 * - Chamou uma pessoa, ou quebrou no meio (erro da Anthropic, idas e
 *   voltas demais): a frase curta. O restaurante já foi avisado no
 *   painel, e é quem assumir que continua com o cliente.
 */
export function textoQuandoParou(temPix: boolean) {
  return temPix ? TEXTO_DO_PIX : FRASE_AO_CHAMAR;
}

export type Saida = string | { imagem: string };

/**
 * A resposta da Lia na ordem em que vai: o texto, o QR, os códigos.
 *
 * Texto vazio não vai: é o caso de quando ela só chamou uma pessoa, e
 * mandar uma mensagem em branco seria pior do que a frase que se tirou.
 */
export function mensagensAoCliente(r: { texto: string; imagens: string[]; anexos: string[] }): Saida[] {
  return [
    ...(r.texto.trim() ? [r.texto] : []),
    ...r.imagens.map((imagem) => ({ imagem })),
    ...r.anexos.filter((a) => a.trim()),
  ];
}
