import type { OpenMode } from "@/generated/prisma/enums";

import { isOpenNow, localClock, minutosAteAbrir, type OpeningHourData } from "./opening-hours";

// Quando o banco pode dormir.
//
// A Neon cobra hora de banco acordado e só deixa ele dormir depois de
// cinco minutos sem consulta nenhuma. O Print Fácil e o Menu Fácil PC
// perguntam pela fila a cada cinco segundos e pouco, o dia inteiro, e o
// painel aberto no balcão pergunta a cada meio minuto: com a loja
// fechada, ninguém deixava o banco dormir. Em 21/12/2026 isso tinha comido
// 92,9 das 100 horas grátis do mês do menufacil-db.
//
// A regra é de propósito conservadora: dorme quem está fora do horário
// cadastrado, fechou há mais de uma hora e só abre daqui a mais de meia
// hora. Aberto na mão e restaurante sem horário cadastrado nunca dormem.
//
// **Fechado no botão também dorme, desde 22/12/2026.** O Papaléguas abre
// e fecha todo dia no botão (OPEN às 18h, CLOSED às 23h), e com a regra
// antiga, que só valia para `AUTO`, o banco não dormia nunca: na Neon não
// houve uma suspensão por falta de uso de 19/12 a 22/12. O que conta para o
// fechado no botão é o mesmo horário cadastrado: dentro dele o "fechado"
// pode ser uma pausa no meio do movimento, e o banco segue acordado.

/**
 * Antes de abrir, o banco já fica acordado: a cozinha liga tudo antes da
 * hora. Era uma hora até 21/12/2026; meia hora basta, e cada minuto aqui
 * é banco acordado todo dia.
 */
export const MARGEM_ANTES_DE_ABRIR_MIN = 30;
/**
 * Depois de fechar, o último pedido ainda sai, a via é pedida de novo, o
 * Pix cai. Era hora e meia até 21/12/2026. Uma hora cobre o fim do
 * expediente, e o que acontecer depois disso grava no banco e acorda a
 * impressora do mesmo jeito (veja `src/lib/fila-mudou.ts`).
 */
export const MARGEM_DEPOIS_DE_FECHAR_MIN = 60;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Há quantos minutos o último turno terminou, ou `null` se não há turno
 * nenhum na semana. Turno que passa da meia-noite termina na madrugada do
 * dia seguinte.
 */
export function minutosDesdeQueFechou(hours: OpeningHourData[], now = new Date()): number | null {
  const { weekday, minutes } = localClock(now);
  let menor: number | null = null;
  // oito dias para trás: restaurante que abre uma vez por semana também tem resposta
  for (let diasAtras = 0; diasAtras <= 8; diasAtras++) {
    const dia = hours.find((h) => h.weekday === (weekday - (diasAtras % 7) + 7) % 7);
    if (!dia || dia.closed) continue;
    const abre = toMinutes(dia.opensAt);
    const fecha = toMinutes(dia.closesAt);
    // minuto do fechamento contado a partir do começo de hoje
    const fechouEm = -diasAtras * 24 * 60 + fecha + (fecha <= abre ? 24 * 60 : 0);
    const passou = minutes - fechouEm;
    if (passou < 0) continue; // ainda não fechou (ou é o turno de agora)
    if (menor === null || passou < menor) menor = passou;
  }
  return menor;
}

/**
 * Por quantos minutos o banco pode dormir agora, ou `null` se ele precisa
 * ficar acordado. O número é até a margem de antes de abrir: quem pergunta
 * pode esperar esse tempo sem perder nada.
 */
export function podeDormir(openMode: OpenMode, hours: OpeningHourData[], now = new Date()): number | null {
  if (openMode === "OPEN") return null;
  if (!hours.some((h) => !h.closed)) return null;
  // fechado no botão ou não, o que manda é o horário cadastrado (ver acima)
  if (isOpenNow("AUTO", hours, now)) return null;

  const ateAbrir = minutosAteAbrir("AUTO", hours, now);
  if (ateAbrir === null || ateAbrir <= MARGEM_ANTES_DE_ABRIR_MIN) return null;

  const desdeQueFechou = minutosDesdeQueFechou(hours, now);
  if (desdeQueFechou === null || desdeQueFechou < MARGEM_DEPOIS_DE_FECHAR_MIN) return null;

  return ateAbrir - MARGEM_ANTES_DE_ABRIR_MIN;
}
