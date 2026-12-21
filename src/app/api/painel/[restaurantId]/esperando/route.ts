import { db } from "@/lib/db";
import { podeDormir } from "@/lib/sono";

import { requireRestaurantAccess } from "@/server/auth/dal";
import { recadosEsperando } from "@/server/chat/chat";
import { chamadosEsperando } from "@/server/ia/conversas";
import { filaEOUltimo } from "@/server/stats";

// O que o painel inteiro precisa saber de tempos em tempos: quantos
// pedidos esperam o balcão, qual foi o último a entrar, quem a Lia
// chamou e que recado do chat ninguém leu.
//
// Uma resposta só, consumida por quatro: o selo em cima do ícone de
// Pedidos, o sino que toca em qualquer tela e os dois avisos do canto.
// Antes isto devolvia só a contagem e o sino era exclusividade da tela
// de Pedidos -- quem estava no Cardápio não ouvia pedido chegar. Juntar
// tudo num pedido só é o que permite o aviso valer em toda parte sem
// dobrar o banco acordado, que em 30/11/2026 já tinha comido 80% da
// franquia do mês.
//
// Os dois avisos vinham do render da tela de Pedidos, e por isso sumiam
// no Balcão: quem passava a noite nas mesas não via a Lia chamando
// ninguém. Agora vêm daqui, que toda tela pergunta.
//
// Cada lista só é buscada quando o recurso está ligado: restaurante sem
// IA não paga uma consulta por chamado que nunca vai existir.
//
// A lista inteira de pedidos continua com a tela de Pedidos, que tem o
// canal dela.

export const dynamic = "force-dynamic";

/**
 * O teto da espera com a loja fechada. O painel aberto no balcão
 * perguntava a cada meio minuto também de madrugada, e meio minuto é menos
 * que os cinco minutos de silêncio que a Neon pede para o banco dormir.
 * Com a loja dormindo (regra em `src/lib/sono.ts`) a próxima pergunta fica
 * para daqui a até meia hora -- e qualquer volta à tela pergunta na hora,
 * então quem olha o painel continua vendo o que há.
 */
const DORMIR_NO_MAXIMO_MIN = 30;

export async function GET(_request: Request, { params }: RouteContext<"/api/painel/[restaurantId]/esperando">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);

  const [fila, chamados, recados, horario] = await Promise.all([
    filaEOUltimo(restaurant.id),
    restaurant.iaEnabled ? chamadosEsperando(restaurant.id) : Promise.resolve([]),
    restaurant.fullDeliveryEnabled ? recadosEsperando(restaurant.id) : Promise.resolve([]),
    db.restaurant.findUnique({
      where: { id: restaurant.id },
      select: { openMode: true, openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } } },
    }),
  ]);
  // nada esperando e loja dormindo: pode demorar para perguntar de novo
  const dorme = horario && fila.n === 0 ? podeDormir(horario.openMode, horario.openingHours) : null;

  return Response.json(
    {
      n: fila.n,
      novo: fila.novo,
      // `quando` é Date: vai como ISO, que é o que o aviso espera em `desde`
      chamados: chamados.map((c) => ({ chave: c.chave, contato: c.contato, quem: c.quem, motivo: c.motivo, desde: c.quando.toISOString() })),
      recados,
      // em milissegundos; `null` é o meio minuto de sempre
      dormirMs: dorme === null ? null : Math.min(dorme, DORMIR_NO_MAXIMO_MIN) * 60_000,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
