import type { OpenMode } from "@/generated/prisma/enums";

import { TIME_ZONE } from "./format";

// Horário de funcionamento. Um intervalo por dia (0 = domingo). O fechamento
// pode passar da meia-noite (18:00 às 02:00): nesse caso o restaurante
// continua aberto na madrugada do dia seguinte.

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export type OpeningHourData = { weekday: number; opensAt: string; closesAt: string; closed: boolean };

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** dia da semana e minuto do dia no fuso da plataforma */
export function localClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

function openAt(hours: OpeningHourData[], weekday: number, minutes: number) {
  const today = hours.find((h) => h.weekday === weekday);
  if (today && !today.closed) {
    const open = toMinutes(today.opensAt);
    const close = toMinutes(today.closesAt);
    if (close > open ? minutes >= open && minutes < close : minutes >= open) return true;
  }
  // madrugada: intervalo de ontem que passou da meia-noite
  const yesterday = hours.find((h) => h.weekday === (weekday + 6) % 7);
  if (yesterday && !yesterday.closed) {
    const open = toMinutes(yesterday.opensAt);
    const close = toMinutes(yesterday.closesAt);
    if (close <= open && minutes < close) return true;
  }
  return false;
}

/**
 * O horário que está valendo agora: o de hoje ou, de madrugada, o de ontem
 * que passou da meia-noite. `null` quando a lista diz que está fechado.
 */
export function turnoDeAgora(hours: OpeningHourData[], now = new Date()): OpeningHourData | null {
  const { weekday, minutes } = localClock(now);
  const today = hours.find((h) => h.weekday === weekday);
  if (today && !today.closed) {
    const open = toMinutes(today.opensAt);
    const close = toMinutes(today.closesAt);
    if (close > open ? minutes >= open && minutes < close : minutes >= open) return today;
  }
  const yesterday = hours.find((h) => h.weekday === (weekday + 6) % 7);
  if (yesterday && !yesterday.closed) {
    const open = toMinutes(yesterday.opensAt);
    const close = toMinutes(yesterday.closesAt);
    if (close <= open && minutes < close) return yesterday;
  }
  return null;
}

export function isOpenNow(openMode: OpenMode, hours: OpeningHourData[], now = new Date()) {
  if (openMode === "OPEN") return true;
  if (openMode === "CLOSED") return false;
  const { weekday, minutes } = localClock(now);
  return openAt(hours, weekday, minutes);
}

/** "Hoje: 18:00 às 23:30" | "Hoje: fechado" | "Horário não informado" */
export function todayLabel(hours: OpeningHourData[], now = new Date()) {
  if (hours.length === 0) return "Horário não informado";
  const today = hours.find((h) => h.weekday === localClock(now).weekday);
  if (!today || today.closed) return "Hoje: fechado";
  return `Hoje: ${today.opensAt} às ${today.closesAt}`;
}

/** "Aberto · até 23:30" | "Fechado · abre às 11:00" | "Fechado · abre amanhã às 11:00" */
export function openStatusLabel(openMode: OpenMode, hours: OpeningHourData[], now = new Date()) {
  const open = isOpenNow(openMode, hours, now);
  if (openMode === "OPEN") return { open, detail: null };
  if (openMode === "CLOSED") return { open, detail: null };
  if (hours.length === 0) return { open, detail: null };

  const { weekday, minutes } = localClock(now);
  const today = hours.find((h) => h.weekday === weekday);
  if (open) {
    // aberto por um horário de ontem que passou da meia-noite
    const yesterday = hours.find((h) => h.weekday === (weekday + 6) % 7);
    const closing = today && !today.closed && minutes >= toMinutes(today.opensAt) ? today.closesAt : yesterday?.closesAt;
    return { open, detail: closing ? `até ${closing}` : null };
  }
  if (today && !today.closed && minutes < toMinutes(today.opensAt)) return { open, detail: `abre às ${today.opensAt}` };
  for (let i = 1; i <= 7; i++) {
    const day = hours.find((h) => h.weekday === (weekday + i) % 7);
    if (day && !day.closed) {
      const when = i === 1 ? "amanhã" : WEEKDAYS[day.weekday].toLowerCase();
      return { open, detail: `abre ${when} às ${day.opensAt}` };
    }
  }
  return { open, detail: null };
}

/**
 * Quando a noite de hoje acaba, para o "só retirada" saber até onde vale.
 *
 * O modo não é um liga/desliga: ele nasce com hora para morrer, e essa hora
 * é o fechamento do turno em andamento. Com isso ninguém precisa lembrar de
 * desligar -- e, mais importante, ninguém passa o dia seguinte sem entregar
 * por ter esquecido ligado.
 *
 * O turno que cruza a meia-noite (18:00 às 00:00, que é o do Papaléguas)
 * fecha no dia seguinte, e é por isso que a conta não é simplesmente "hoje
 * às closesAt".
 *
 * Sem horário cadastrado, ou aberto manualmente num dia marcado como
 * fechado, não há fechamento a que se agarrar: aí vale o limite de
 * segurança, porque um modo sem fim seria exatamente o que se quer evitar.
 *
 * E o fim ganha uma folga depois do fechamento, porque restaurante não
 * fecha no minuto do cadastro: o Papaléguas marca 00:00 e segue atendendo
 * com "Abrir agora". Sem a folga, quem ligasse o só-retirada às 23:50 veria
 * a entrega voltar às 00:05 com a loja cheia e sem entregador.
 *
 * A folga não vaza para o dia seguinte: quem abre às 18:00 pega um modo que
 * expirou dezesseis horas antes.
 */
const LIMITE_SEM_HORARIO_H = 8;
const FOLGA_APOS_FECHAR_H = 2;

export function fimDoTurno(hours: OpeningHourData[], now = new Date()) {
  const { weekday, minutes } = localClock(now);
  const limite = new Date(now.getTime() + LIMITE_SEM_HORARIO_H * 60 * 60 * 1000);

  const folga = FOLGA_APOS_FECHAR_H * 60 * 60 * 1000;

  // madrugada: quem manda é o turno de ontem, que ainda não fechou
  const ontem = hours.find((h) => h.weekday === (weekday + 6) % 7);
  if (ontem && !ontem.closed) {
    const abre = toMinutes(ontem.opensAt);
    const fecha = toMinutes(ontem.closesAt);
    if (fecha <= abre && minutes < fecha) return new Date(now.getTime() + (fecha - minutes) * 60 * 1000 + folga);
  }

  const hoje = hours.find((h) => h.weekday === weekday);
  if (hoje && !hoje.closed) {
    const abre = toMinutes(hoje.opensAt);
    const fecha = toMinutes(hoje.closesAt);
    // o turno que cruza a meia-noite fecha amanhã, não hoje
    const faltam = fecha > abre ? fecha - minutes : fecha + 24 * 60 - minutes;
    if (faltam > 0) return new Date(now.getTime() + faltam * 60 * 1000 + folga);
  }

  return limite;
}

/** a entrega está pausada agora? */
export const soRetirada = (pickupOnlyUntil: Date | null | undefined, now = new Date()) =>
  !!pickupOnlyUntil && pickupOnlyUntil.getTime() > now.getTime();

/**
 * Quando começou a noite que está acabando (ou a que está em curso).
 *
 * O fechamento de caixa não cabe no dia do calendário. O Papaléguas abre às
 * 18:00 e fecha às 00:00; quem for conferir o caixa às 00:30 -- que é a hora
 * em que se confere caixa -- cairia num "hoje" recém-nascido e veria zero,
 * com a noite inteira do outro lado da meia-noite.
 *
 * Então a conta é por turno: do momento em que abriu até agora. Fora do
 * horário, vale o último turno encerrado, que é o que a pessoa tem em mãos
 * para conferir.
 */
export function inicioDaOperacao(hours: OpeningHourData[], now = new Date()) {
  const { weekday, minutes } = localClock(now);
  const inicioDeHoje = new Date(now.getTime() - minutes * 60 * 1000);

  // olha o turno de hoje e o de ontem; o mais recente que já começou ganha
  const candidatos: Date[] = [];
  for (const diasAtras of [0, 1]) {
    const dia = hours.find((h) => h.weekday === (weekday - diasAtras + 7) % 7);
    if (!dia || dia.closed) continue;
    const abriu = new Date(inicioDeHoje.getTime() + (toMinutes(dia.opensAt) - diasAtras * 24 * 60) * 60 * 1000);
    if (abriu.getTime() <= now.getTime()) candidatos.push(abriu);
  }

  // sem horário cadastrado, ou nenhum turno começado ainda: o dia corrente
  if (candidatos.length === 0) return inicioDeHoje;
  return new Date(Math.max(...candidatos.map((d) => d.getTime())));
}

/**
 * Quantos minutos faltam para o restaurante abrir, ou `null`.
 *
 * Existe para o painel poder **parar de perguntar ao servidor enquanto
 * está fechado**. A Neon cobra tempo de banco acordado e só adormece
 * depois de cinco minutos sem consulta nenhuma; o painel perguntava de
 * dez em dez segundos, dia e noite, e com o Menu Fácil PC aberto no
 * balcão o banco nunca dormia. Em 30/11/2026 isso tinha comido 80% da
 * franquia do mês, quase tudo de madrugada e sem ninguém usando.
 *
 * Em minutos a partir de agora, e não uma data: a conta do horário vive
 * no fuso da plataforma, e devolver uma data obrigaria a remontá-la do
 * outro lado -- é onde esse tipo de código erra.
 *
 * `null` quer dizer "não dá para saber quando abre", e aí quem chamou
 * decide: aberto na mão (`OPEN`), fechado na mão (`CLOSED`, que só o
 * botão reabre) ou sem horário cadastrado.
 */
export function minutosAteAbrir(openMode: OpenMode, hours: OpeningHourData[], now = new Date()): number | null {
  if (openMode !== "AUTO" || hours.length === 0) return null;

  const { weekday, minutes } = localClock(now);
  // sete dias à frente: restaurante que só abre uma vez por semana
  // continua tendo resposta, e no oitavo dia a volta se repetiria
  for (let i = 0; i <= 7; i++) {
    const dia = hours.find((h) => h.weekday === (weekday + i) % 7);
    if (!dia || dia.closed) continue;
    const abre = i * 24 * 60 + toMinutes(dia.opensAt) - minutes;
    if (abre > 0) return abre;
  }
  return null;
}

/**
 * Quantos minutos faltam para fechar o turno de agora (o que `turnoDeAgora`
 * devolve). Turno que passa da meia-noite conta até a madrugada.
 */
export function minutosParaFechar(turno: Pick<OpeningHourData, "opensAt" | "closesAt">, now = new Date()) {
  const { minutes } = localClock(now);
  const open = toMinutes(turno.opensAt);
  const close = toMinutes(turno.closesAt);
  let falta = close - minutes;
  if (close <= open && minutes >= open) falta += 24 * 60;
  return falta;
}
