import "server-only";

import { soUmAgradecimento, soUmCumprimento } from "./saudacao";

/**
 * Quanto esperar antes de responder, para o cliente terminar de escrever.
 *
 * Pedido dele em 20/12/2026. Quem pede pelo WhatsApp escreve em pedaços:
 * "um x-tudo", "e uma coca", "pra entrega". A trava de `ultrapassada` já
 * faz a resposta de um pedaço sair de cena quando chega o seguinte -- mas
 * só se o seguinte chegar enquanto ela pensa. Se chega um segundo depois de
 * ela responder, o cliente lê uma resposta pela metade e ela corrige na
 * próxima. Esperar uns segundos antes de começar dá tempo para o próximo
 * pedaço chegar, e a resposta sai uma só, para a fala inteira.
 *
 * Cumprimento e agradecimento não esperam: um tem resposta pronta, o outro
 * quase sempre fica sem resposta, e esperar ali só atrasaria.
 */
export const ESPERA_MS = 4000;

export function esperaAntesDeResponder(texto: string, ehMidia: boolean) {
  if (ehMidia) return 0;
  const t = texto.trim();
  if (!t || soUmCumprimento(t) || soUmAgradecimento(t)) return 0;
  return ESPERA_MS;
}
