/**
 * Quando a resposta de uma mensagem chega depois da mensagem seguinte.
 *
 * O caso do Jack, no Papaléguas, em 17/12/2026: ele mandou "Oii" e
 * "Boa noite" quase juntos. O "Oii" ganhou a saudação pronta -- mas ela
 * foi gravada depois do "Boa noite", e quem atendia o "Boa noite" leu a
 * conversa assim:
 *
 *   cliente: Oii / Boa noite
 *   Lia:     (a saudação)
 *
 * Uma conversa que termina na fala da Lia não tem o que responder, e a
 * Anthropic recusa o pedido inteiro ("role 'system' must follow a 'user'
 * message"): a hora e o "aberto ou fechado" vão numa mensagem de sistema
 * no fim, e ela só aceita essa mensagem logo depois do cliente. A Lia caiu
 * no "tive um probleminha" e chamou uma pessoa por um "boa noite".
 *
 * Quem chega aqui atende a última mensagem do cliente -- quem foi
 * ultrapassado já saiu. Então o que veio depois dela foi escrito por quem
 * atendia uma mensagem anterior, sem ter lido esta. A ordem de verdade,
 * a de quem respondeu o quê, é a saudação antes do "Boa noite".
 */
export type Registro = { papel: "CLIENTE" | "IA" | "HUMANO" };

export type Atraso =
  /** nada fora de ordem: a conversa termina no cliente */
  | { tipo: "em-ordem" }
  /** alguém do restaurante falou depois: a conversa é dele */
  | { tipo: "humano" }
  /** a Lia já falou depois desta mensagem; os registros vêm na ordem de quem respondeu o quê */
  | { tipo: "atrasada" };

/**
 * Põe a última mensagem do cliente depois das falas que chegaram atrasadas.
 * Muda a lista no lugar.
 */
export function reordenarAtrasadas<T extends Registro>(registros: T[]): Atraso {
  let ultima = -1;
  for (let i = registros.length - 1; i >= 0; i--) {
    if (registros[i].papel === "CLIENTE") {
      ultima = i;
      break;
    }
  }
  if (ultima < 0 || ultima === registros.length - 1) return { tipo: "em-ordem" };

  const depois = registros.slice(ultima + 1);
  if (depois.some((r) => r.papel === "HUMANO")) return { tipo: "humano" };

  // as falas da Lia vão para antes da última mensagem do cliente
  registros.splice(ultima + 1);
  registros.splice(ultima, 0, ...depois);
  return { tipo: "atrasada" };
}
