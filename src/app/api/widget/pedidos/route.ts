import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import { startOfToday } from "@/lib/format";
import { isOpenNow } from "@/lib/opening-hours";
import { EXCLUDE_UNPAID } from "@/lib/order-flow";

// O que o widget do iPhone lê.
//
// Aberto de propósito, e por isso só números: quantos pedidos estão em
// cada fase agora, quantos entraram hoje e quantas lojas estão abertas.
// Nada de nome, telefone, endereço, item ou dinheiro -- quem descobrir
// este endereço vê movimento, não vê cliente nem faturamento.
//
// É a plataforma inteira somada, e não um restaurante: é o número que se
// olha no bolso para saber se a noite está andando.
//
// O meio minuto de cache não é para o widget, que pergunta de dez em dez
// minutos: é porque o endereço é aberto, e sem ele qualquer um em laço
// bateria no banco à vontade. A franquia da Neon já foi ao teto uma vez.

export const dynamic = "force-dynamic";

/** o pedido que ninguém no balcão tocou ainda */
const NOVOS = ["NEW", "PAID", "PAYMENT_SENT"] as const;
/** aceito, na cozinha ou esperando quem leva */
const PREPARANDO = ["CONFIRMED", "PREPARING", "READY"] as const;

const contar = unstable_cache(
  async () => {
    // o pedido do salão tem o caixa dele e fica fora desta conta, como no
    // resto do painel; o do 100% Delivery que ainda espera o Pix também
    const daPlataforma = { origin: { not: "SALAO" as const }, ...EXCLUDE_UNPAID };

    const [novos, preparando, saiu, hoje, casas] = await Promise.all([
      db.order.count({ where: { ...daPlataforma, status: { in: [...NOVOS] } } }),
      db.order.count({ where: { ...daPlataforma, status: { in: [...PREPARANDO] } } }),
      db.order.count({ where: { ...daPlataforma, status: "OUT_FOR_DELIVERY" } }),
      db.order.count({
        where: { ...daPlataforma, status: { not: "CANCELED" }, createdAt: { gte: startOfToday() } },
      }),
      db.restaurant.findMany({
        where: { status: "ACTIVE" },
        select: {
          openMode: true,
          openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
        },
      }),
    ]);

    const abertas = casas.filter((c) => isOpenNow(c.openMode, c.openingHours)).length;
    return { novos, preparando, saiu, hoje, abertas, casas: casas.length };
  },
  ["widget-pedidos"],
  { revalidate: 30, tags: ["widget-pedidos"] },
);

export async function GET() {
  return Response.json({ ...(await contar()), em: Date.now() }, { headers: { "cache-control": "no-store" } });
}
