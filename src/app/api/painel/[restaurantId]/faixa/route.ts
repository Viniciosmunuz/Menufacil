import { requireRestaurantAccess } from "@/server/auth/dal";
import { conversasAtivas } from "@/server/ia/conversas";

// A lista da faixa das conversas, para ela se atualizar sozinha.
//
// Até 19/12/2026 a faixa só mudava quando a tela de Pedidos inteira era
// montada de novo no servidor, e para isso o retrato do painel mudava a
// cada mensagem da Lia. Era a recarga mais cara do painel, várias vezes
// por minuto numa noite de movimento. Agora a faixa pergunta só por ela:
// quando o retrato avisa que chegou fala nova, e de tempos em tempos para
// o "sem resposta" que vem com o relógio.
//
// Mesma regra da tela de Pedidos: só o dono vê, e só com a IA ligada.

export const dynamic = "force-dynamic";
export const maxDuration = 15;

export async function GET(_request: Request, { params }: RouteContext<"/api/painel/[restaurantId]/faixa">) {
  const { restaurantId } = await params;
  const { restaurant, papel } = await requireRestaurantAccess(restaurantId);
  const conversas = restaurant.iaEnabled && papel !== "STAFF" ? await conversasAtivas(restaurant.id) : [];
  return Response.json({ conversas }, { headers: { "Cache-Control": "no-store" } });
}
