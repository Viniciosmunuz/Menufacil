// Quanto tempo o Pix de um pedido vale, e quando pedir de novo tem de
// gerar outro.
//
// Mora aqui, fora do servidor, porque são três lugares perguntando a
// mesma coisa: o módulo do Mercado Pago (que manda o vencimento junto com
// a cobrança), o que guarda o QR do pedido, e o teste. Quando isso vivia
// em dois arquivos, os dois números já nasceram iguais e nada garantia
// que continuassem.

/**
 * Quanto tempo o QR fica de pé antes de o cliente ter de começar de novo.
 *
 * Eram 10 minutos, e isso é pouco para quem paga pelo WhatsApp: a pessoa
 * lê a mensagem, vai abrir o aplicativo do banco, atende alguém, volta --
 * e o código já morreu. O pior é que ele não morre à vista: o texto do
 * "copia e cola" continua exatamente o mesmo, válido no formato, e quem
 * recusa é o banco, com um recado que não diz o motivo. Do lado de cá
 * parece que o sistema mandou um código quebrado.
 */
export const MINUTOS_DO_PIX = 30;

/**
 * Por quanto tempo um QR recém-criado ainda conta como "o mesmo pedido".
 *
 * Dentro desta janela, pedir o Pix de novo devolve o código que acabou de
 * ser mandado: é o cliente pedindo duas vezes a mesma coisa, e não vale
 * uma cobrança nova na conta do restaurante.
 */
export const MINUTOS_DE_SOBRA = 2;

/** sobra tempo de pagar? os 30 s de folga são para não entregar um QR que morre no caminho */
export const aindaVale = (venceEm: Date | null | undefined, agora = Date.now()) =>
  !!venceEm && venceEm.getTime() - agora > 30_000;

/**
 * Nasceu agora?
 *
 * A hora de nascimento não está guardada, mas sai do vencimento menos a
 * janela: todo QR vence `MINUTOS_DO_PIX` depois de criado. Numa linha
 * antiga, feita quando a janela era mais curta, a conta erra para mais --
 * o QR parece mais velho do que é, e o caminho vira gerar outro, que é o
 * lado seguro de errar.
 */
export const recemFeito = (venceEm: Date | null | undefined, agora = Date.now()) =>
  !!venceEm && agora - (venceEm.getTime() - MINUTOS_DO_PIX * 60_000) < MINUTOS_DE_SOBRA * 60_000;

/**
 * Dá para mandar de novo o QR que já está guardado, em vez de criar outro?
 *
 * **Sem `renovar`** (a tela do cliente se redesenhando): sempre sim, válido
 * ou vencido. Sem essa trava, uma aba esquecida aberta criava uma cobrança
 * de verdade na conta do restaurante a cada poucos minutos, para sempre.
 *
 * **Com `renovar`** (o botão "gerar outro", e a Lia quando o cliente diz
 * que não foi): só nos primeiros minutos. Antes bastava estar dentro da
 * validade, e aí quem dizia "não foi" recebia de volta exatamente o mesmo
 * código, quantas vezes pedisse, até a janela fechar sozinha -- em
 * 03/12/2026 isso aconteceu três vezes em dois minutos num pedido do
 * Papaléguas.
 */
export const podeReaproveitar = (venceEm: Date | null | undefined, renovar: boolean, agora = Date.now()) =>
  renovar ? aindaVale(venceEm, agora) && recemFeito(venceEm, agora) : true;
