import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";

import type { DisponibilidadeEntregador, NivelGarcom, OrderFlowMode, RestaurantStatus, UserRole } from "@/generated/prisma/client";
import { noAr } from "@/lib/features";
import { permissoesDoVinculo, TUDO, type PermissoesDoSalao } from "@/lib/permissoes-salao";
import { db } from "@/lib/db";

import { readSession } from "./session";

// ---- Camada de acesso -------------------------------------------------
// Toda página e toda server action que mexe em dado privado passa por aqui.
// O proxy só faz um redirecionamento otimista pela presença do cookie; quem
// decide de verdade são estas funções, que conferem a sessão no banco.
//
// Regras:
// - ADMIN (dono do MenuFácil) acessa todos os restaurantes, com a própria
//   conta, sem usar a senha do dono do restaurante.
// - RESTAURANT_OWNER acessa só os restaurantes ligados a ele em
//   RestaurantOwner, e não entra se o restaurante estiver bloqueado.
// - Quem não tem acesso recebe 404: nem a existência do restaurante vaza.

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await readSession();
  if (!session || session.user.status !== "ACTIVE") return null;
  const { id, name, email, role, mustChangePassword } = session.user;
  return { id, name, email, role, mustChangePassword };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  return user;
}

/** usuário que já trocou a senha provisória: o único que pode mexer em dados */
async function requireReadyUser(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.mustChangePassword) redirect("/conta/senha");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireReadyUser();
  if (user.role !== "ADMIN") redirect("/painel");
  return user;
}

export type RestaurantAccess = {
  user: CurrentUser;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    status: RestaurantStatus;
    /// a paleta escolhida pelo dono; pinta o painel e o cardapio dele
    tema: string;
    receiptWidth: number;
    // recursos liberados pelo admin: o painel usa para esconder e barrar
    printEnabled: boolean;
    totemEnabled: boolean;
    fullDeliveryEnabled: boolean;
    salaoEnabled: boolean;
    /// a taxa de serviço do salão, em porcento; 0 é desligada
    servicoPercent: number;
    entregadorEnabled: boolean;
    iaEnabled: boolean;
    /// fluxo escolhido pelo dono; só vale com fullDeliveryEnabled ligado
    deliveryMode: OrderFlowMode;
  };
  /** true quando quem está no painel é o admin da plataforma */
  viaAdmin: boolean;
  /**
   * O papel desta pessoa neste restaurante.
   *
   * Todo vínculo que existia até aqui é OWNER, então nada muda para quem já
   * usa o sistema. STAFF nasce com o Salão: é o garçom, que entra pelo
   * mesmo login e vai para a tela dele, sem passar pelo painel do dono.
   */
  papel: "OWNER" | "STAFF";
  /** o nível do garçom; o dono não tem nível, porque pode tudo */
  nivel?: NivelGarcom;
  /**
   * O que esta pessoa pode fazer na mesa.
   *
   * O dono pode tudo. O garçom lança pedido e recebe pagamento sempre --
   * é o trabalho dele. O resto vem das chaves do vínculo e, enquanto o
   * dono não mexer em nenhuma, do nível: o Garçom II mexe no que já
   * aconteceu, o Garçom não.
   *
   * `mexerNaMesa` não é chave: é a pergunta que a tela faz para saber se
   * mostra o botão de transferir, e ele vale para qualquer uma das duas
   * transferências.
   *
   * A conferência é aqui, no servidor, porque esconder o botão não impede
   * ninguém de chamar a ação direto.
   */
  pode: PermissoesDoSalao & { mexerNaMesa: boolean };
};

export const getRestaurantAccess = cache(
  async (restaurantId: string): Promise<RestaurantAccess | null> => {
    const user = await getCurrentUser();
    if (!user) return null;

    // O restaurante e o vínculo do dono vêm juntos, de propósito.
    //
    // Eram duas consultas em fila, e esta função roda em toda tela do
    // painel, antes de qualquer dado da página: uma ida ao banco a menos
    // aqui é uma ida a menos em cada abertura de tela. Para o admin o
    // filtro de dono não serve para nada, mas custa quase nada -- é um
    // índice -- e pagar isso é melhor do que manter dois caminhos.
    const linha = await db.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        tema: true,
        receiptWidth: true,
        printEnabled: true,
        totemEnabled: true,
        fullDeliveryEnabled: true,
        salaoEnabled: true,
        servicoPercent: true,
        entregadorEnabled: true,
        iaEnabled: true,
        deliveryMode: true,
        owners: { where: { userId: user.id }, select: { id: true, role: true, nivel: true, permissoes: true }, take: 1 },
      },
    });
    if (!linha) return null;
    const { owners, ...restaurant } = linha;

    // o dono pode tudo; o garçom vem das chaves dele, que nascem do nível
    const tudo = { ...TUDO, mexerNaMesa: true };
    if (user.role === "ADMIN") return { user, restaurant, viaAdmin: true, papel: "OWNER", pode: tudo };
    if (owners.length === 0 || restaurant.status === "BLOCKED") return null;

    const vinculo = owners[0];
    const chaves = vinculo.role === "OWNER" ? TUDO : permissoesDoVinculo(vinculo.nivel, vinculo.permissoes);
    return {
      user,
      restaurant,
      viaAdmin: false,
      papel: vinculo.role,
      nivel: vinculo.nivel,
      pode: { ...chaves, mexerNaMesa: chaves.transferirMesa || chaves.transferirItens },
    };
  },
);

export async function requireRestaurantAccess(restaurantId: string): Promise<RestaurantAccess> {
  const user = await requireReadyUser();
  const access = await getRestaurantAccess(restaurantId);
  if (!access) {
    // dono do restaurante bloqueado ve a explicação em /painel
    if (user.role === "RESTAURANT_OWNER") redirect("/painel");
    notFound();
  }
  return access;
}

/**
 * Acesso a uma tela ou ação do Salão.
 *
 * Esconder a aba no menu não impede ninguém de digitar o endereço na mão, e
 * o que se faz no salão mexe com dinheiro: desconto, pagamento, fechar
 * mesa. Todo caminho do módulo passa por aqui, e um restaurante sem o
 * recurso liberado recebe a mesma resposta de um endereço que não existe --
 * a página não está lá.
 */
export async function requireSalao(restaurantId: string): Promise<RestaurantAccess> {
  const acesso = await requireRestaurantAccess(restaurantId);
  // fora do ar vale para todos, inclusive para quem está com a coluna
  // ligada no banco: a decisão é da plataforma, não do cadastro
  if (!noAr("salaoEnabled") || !acesso.restaurant.salaoEnabled) notFound();
  return acesso;
}

/**
 * Uma tela do painel do dono.
 *
 * O garçom entra pelo mesmo login de todo mundo -- é um login só, como o
 * resto do sistema --, mas o painel do dono não é lugar dele: ali estão o
 * caixa, o cardápio e os relatórios. Em vez de um erro, ele vai para a
 * tela em que tem o que fazer.
 */
export async function requireDono(restaurantId: string): Promise<RestaurantAccess> {
  const acesso = await requireRestaurantAccess(restaurantId);
  // com o salão fora do ar a tela do garçom não existe, e mandá-lo para lá
  // seria entregar um 404 a quem acabou de acertar a senha: a conta dele
  // não tem para onde ir enquanto o recurso não voltar
  if (acesso.papel === "STAFF") {
    if (!noAr("salaoEnabled")) notFound();
    redirect(`/garcom/${restaurantId}`);
  }
  return acesso;
}

/**
 * Uma tela ou ação de Entregadores, do lado do restaurante.
 *
 * Mesma regra do Salão: esconder a aba não impede ninguém de digitar o
 * endereço na mão, e aqui se cadastra gente e se dá senha. Restaurante sem
 * o recurso liberado recebe a resposta de uma página que não existe.
 */
export async function requireEntregadores(restaurantId: string): Promise<RestaurantAccess> {
  const acesso = await requireRestaurantAccess(restaurantId);
  if (!noAr("entregadorEnabled") || !acesso.restaurant.entregadorEnabled) notFound();
  return acesso;
}

/** quem está com a conta de entregador aberta, e em que restaurante */
export type EntregadorAtual = {
  user: CurrentUser;
  entregador: {
    id: string;
    nome: string;
    fotoUrl: string | null;
    moto: string | null;
    corDaMoto: string | null;
    placa: string | null;
    disponibilidade: DisponibilidadeEntregador;
  };
  restaurant: { id: string; name: string; slug: string };
};

export const getEntregadorAtual = cache(async (): Promise<EntregadorAtual | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const linha = await db.entregador.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      nome: true,
      fotoUrl: true,
      moto: true,
      corDaMoto: true,
      placa: true,
      ativo: true,
      disponibilidade: true,
      restaurant: { select: { id: true, name: true, slug: true, status: true, entregadorEnabled: true } },
    },
  });
  if (!linha) return null;
  const { restaurant, ativo, ...entregador } = linha;
  // desligado pelo dono, restaurante bloqueado ou recurso fechado: a conta
  // existe e não abre nada. É assim que o dono tira o acesso de alguém sem
  // apagar as entregas que a pessoa fez.
  if (!ativo || restaurant.status === "BLOCKED" || !restaurant.entregadorEnabled || !noAr("entregadorEnabled")) return null;
  return { user, entregador, restaurant: { id: restaurant.id, name: restaurant.name, slug: restaurant.slug } };
});

/**
 * A tela do entregador.
 *
 * A conta dele não tem vínculo em RestaurantOwner, então o painel do dono e
 * a tela do garçom já a recusam sozinhos. Aqui é o contrário: só entra quem
 * tem cadastro de entregador ativo.
 */
export async function requireEntregador(): Promise<EntregadorAtual> {
  const atual = await getEntregadorAtual();
  if (!atual) {
    if (await getCurrentUser()) notFound();
    redirect("/entrar");
  }
  return atual;
}
