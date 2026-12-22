// As regras do lembrete de quem parou no resumo (ver `lembrete.ts`),
// separadas porque são contas puras -- dá para testar sem banco.

import { RESUMO_SEM_RESPOSTA_MIN } from "./confirmacao";

/**
 * Quanto tempo depois do resumo sem resposta o lembrete sai.
 *
 * Eram 10 minutos até 22/12/2026. Pedido dele: uns 3 minutos, enquanto o
 * cliente ainda está com o WhatsApp na mão.
 */
export const LEMBRETE_DEPOIS_MIN = 3;

const LEMBRETE_PIX =
  "Oi! Ficou alguma dúvida no pedido? Se estiver tudo certo, é só me responder *sim* que eu te mando o Pix 😊";
const LEMBRETE_NA_HORA =
  "Oi! Ficou alguma dúvida no pedido? Se estiver tudo certo, é só me responder *sim* que eu mando pro restaurante começar 😊";

/** os textos do lembrete: é por eles que se sabe que o lembrete já foi */
export const LEMBRETES = [LEMBRETE_PIX, LEMBRETE_NA_HORA];

export function textoDoLembrete(pix: boolean) {
  return pix ? LEMBRETE_PIX : LEMBRETE_NA_HORA;
}

export type FalaDepois = { papel: "CLIENTE" | "IA" | "HUMANO"; ehLembrete: boolean };

/**
 * Manda o lembrete agora?
 *
 * `depois` são as falas da conversa depois do resumo, em ordem. Só lembra
 * quando ninguém falou nada depois dele -- nem o cliente, nem a equipe --
 * e o lembrete ainda não foi. A fala da Lia com o próprio resumo é gravada
 * logo depois do rascunho, então uma fala dela (sem ser lembrete) não
 * impede.
 */
export function deveLembrar({ agora, resumoEm, depois }: { agora: number; resumoEm: number; depois: FalaDepois[] }) {
  const idade = agora - resumoEm;
  if (idade < LEMBRETE_DEPOIS_MIN * 60_000) return false;
  // depois disto o resumo vence: lembrar de um resumo vencido pediria outro resumo
  if (idade > RESUMO_SEM_RESPOSTA_MIN * 60_000) return false;
  if (depois.some((f) => f.ehLembrete)) return false;
  if (depois.some((f) => f.papel === "CLIENTE" || f.papel === "HUMANO")) return false;
  return true;
}

/** o rascunho já leva a marca de lembrete mandado (ver `lembrete.ts`)? */
export function jaLembrado(dados: unknown) {
  return !!dados && typeof dados === "object" && "lembradoEm" in dados;
}
