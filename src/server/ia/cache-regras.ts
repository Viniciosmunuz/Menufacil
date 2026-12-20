/**
 * Por quanto tempo guardar as regras e o cardápio na Anthropic.
 *
 * Guardar por uma hora custa o dobro de ler uma vez; por cinco minutos,
 * 1,25 vez. Enquanto está guardado, reler custa um vigésimo. Com mensagem
 * pelo menos uma vez por hora, o guardado de uma hora se paga muitas vezes
 * (ver o comentário do `cache_control` em `responder.ts`).
 *
 * **A exceção é a última hora antes de fechar.** Em 19/12/2026, às 22h58,
 * chegou uma mensagem depois de mais de uma hora parada: a Lia pagou para
 * guardar tudo por mais uma hora, e ninguém mais escreveu. Pedido dele em
 * 20/12/2026: nessa última hora, se o guardado já venceu, ela guarda só por
 * cinco minutos -- o bastante para a conversa daquele cliente, que relê a
 * cada mensagem e mantém o guardado vivo, e bem mais barato que uma hora
 * que a loja já não vai usar.
 *
 * Se o guardado de uma hora ainda está vivo (alguém conversou há pouco),
 * nada muda: ela continua lendo dele, que é o mais barato de todos.
 *
 * Sem horário cadastrado (loja aberta no botão), não há "última hora", e
 * fica tudo como sempre.
 */
export type TempoDoCache = "5m" | "1h";

const ULTIMA_HORA_MS = 60 * 60_000;
/**
 * Quanto se conta como vivo um guardado de uma hora. Menos de uma hora de
 * propósito: ele conta do começo da chamada, e a resposta é gravada no fim,
 * depois de ela pensar.
 */
const VIVE_MS = 55 * 60_000;

/**
 * @param agora      o momento da chamada
 * @param fechaEm    quando a loja fecha, pelo horário cadastrado; `null` sem horário
 * @param respostas  quando a IA respondeu pensando (não as mensagens prontas), em qualquer conversa do restaurante, nas últimas horas
 */
export function tempoDoCache({
  agora,
  fechaEm,
  respostas,
}: {
  agora: Date;
  fechaEm: Date | null;
  respostas: Date[];
}): TempoDoCache {
  if (!fechaEm) return "1h";
  const comecoDaUltimaHora = fechaEm.getTime() - ULTIMA_HORA_MS;
  const t0 = agora.getTime();
  if (t0 < comecoDaUltimaHora) return "1h";

  // Refaz a noite: antes da última hora, toda resposta guardava por uma
  // hora; dentro dela, só a que achou o guardado de uma hora vivo continua
  // nele (e a leitura renova o prazo, sem custo).
  let vivoAte = 0;
  for (const t of respostas.map((r) => r.getTime()).sort((a, b) => a - b)) {
    if (t >= t0) continue;
    if (t < comecoDaUltimaHora || vivoAte > t) vivoAte = t + VIVE_MS;
  }
  return vivoAte > t0 ? "1h" : "5m";
}
