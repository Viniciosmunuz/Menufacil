import { randomBytes } from "node:crypto";

import { db } from "@/lib/db";
import { getRestaurantAccess } from "@/server/auth/dal";
import { hashToken, registerDevice } from "@/server/print/devices";

// O token de impressão para quem já entrou pelo painel.
//
// O Menu Fácil Celular abre o painel de verdade dentro dele. Quem entra é
// o site, e o que fica no celular é o cookie da sessão -- mas o serviço
// que imprime não fala por cookie, ele usa um token de aparelho. Sem esta
// rota o aplicativo precisaria de uma segunda tela de login só para pegar
// esse token, e era exatamente o que acontecia: duas telas de entrar, uma
// atrás da outra, para a mesma conta.
//
// Aqui não se confere senha nenhuma. Quem confere é a sessão que o
// navegador do aplicativo já tem; esta rota só traduz "estou logado neste
// restaurante" em "este aparelho pode buscar a fila dele".

export async function POST(request: Request) {
  // Só o próprio aplicativo chama, e ele manda este cabeçalho. Um site
  // qualquer não consegue: inventar cabeçalho obriga o navegador a pedir
  // licença antes (preflight), e nós não damos. É o que impede uma página
  // maldita de arrancar um token do dono logado.
  if (request.headers.get("x-menufacil-app") !== "celular") {
    return Response.json({ erro: "não autorizado" }, { status: 403 });
  }

  let body: { restaurante_id?: unknown; nome?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ erro: "envie o restaurante" }, { status: 400 });
  }

  const restaurantId = typeof body.restaurante_id === "string" ? body.restaurante_id : "";
  const nome = typeof body.nome === "string" && body.nome.trim() ? body.nome.trim() : "Celular";
  if (!restaurantId) return Response.json({ erro: "envie o restaurante" }, { status: 400 });

  const acesso = await getRestaurantAccess(restaurantId);
  // viaAdmin fora: o admin abrindo o painel de um cliente não leva a
  // comanda daquele restaurante para o celular dele
  if (!acesso || acesso.viaAdmin) return Response.json({ erro: "não autorizado" }, { status: 403 });
  if (!acesso.restaurant.printEnabled) {
    return Response.json({ erro: "A impressão não está liberada para este restaurante." }, { status: 403 });
  }

  // O mesmo celular volta para o mesmo aparelho.
  //
  // Antes isto criava uma linha nova a cada pedido de token -- e o
  // aplicativo pede de novo toda vez que perde o dele: reinstalação, dados
  // limpos, sessão caída. A configuração do salão passou a mostrar cinco
  // botões com o nome do mesmo aparelho. O token troca, o aparelho não: o
  // anterior morre no momento em que este token nasce, porque o celular só
  // guarda um.
  const antigo = await db.printDevice.findFirst({
    where: { restaurantId: acesso.restaurant.id, appKey: null, name: nome.slice(0, 80) },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  let deviceId: string;
  let token: string;
  if (antigo) {
    token = randomBytes(32).toString("base64url");
    deviceId = antigo.id;
    await db.printDevice.update({
      where: { id: antigo.id },
      data: { tokenHash: hashToken(token), pairedAt: new Date(), pairingCode: null, lastSeenAt: new Date() },
      select: { id: true },
    });
  } else {
    // nasce sem appKey, como o aparelho de hoje. Com appKey o servidor
    // entende "Menu Fácil PC" e manda só o salão -- e o celular existe
    // justamente para tirar o delivery.
    const novo = await registerDevice(nome);
    deviceId = novo.deviceId;
    token = novo.token;
    await db.printDevice.update({
      where: { id: deviceId },
      data: { restaurantId: acesso.restaurant.id, pairedAt: new Date(), pairingCode: null },
      select: { id: true },
    });
  }

  return Response.json({
    dispositivo_id: deviceId,
    token,
    restaurante: { id: acesso.restaurant.id, nome: acesso.restaurant.name },
  });
}
