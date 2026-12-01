import { requireRestaurantAccess } from "@/server/auth/dal";
import { filaEOUltimo } from "@/server/stats";

// A fila de espera, para qualquer tela do painel conferir de tempos em
// tempos: quantos pedidos esperam o balcão e qual foi o último a entrar.
//
// Uma resposta só, consumida por dois: o selo em cima do ícone de Pedidos
// e o sino que toca em qualquer tela. Antes isto devolvia só a contagem e
// o sino era exclusividade da tela de Pedidos -- quem estava no Cardápio
// não ouvia pedido chegar. Juntar os dois num pedido só é o que permitiu
// o sino valer em toda parte sem dobrar o banco acordado.
//
// A lista inteira continua com a tela de Pedidos, que tem o canal dela.

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext<"/api/painel/[restaurantId]/esperando">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireRestaurantAccess(restaurantId);
  const { n, novo } = await filaEOUltimo(restaurant.id);
  return Response.json({ n, novo }, { headers: { "Cache-Control": "no-store" } });
}
