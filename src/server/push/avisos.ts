import "server-only";

import webpush, { WebPushError } from "web-push";

import type { OrderType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/format";
import { appUrl } from "@/lib/site";

// Avisos de pedido novo no celular do restaurante.
//
// Quem entrega não somos nós: o navegador do dono se cadastra num serviço
// de push (Google, no Android e no Chrome) e nos devolve um endereço. Nós
// guardamos esse endereço e, quando entra pedido, mandamos o aviso para
// ele. O serviço acorda o aparelho mesmo com tudo fechado.
//
// O conteúdo vai embaralhado com as duas chaves que o navegador nos deu:
// nem o Google lê o que está escrito. As chaves VAPID são a nossa
// identidade perante o serviço.
//
// Sem as chaves no ambiente, tudo isto desliga em silêncio: o painel
// esconde o botão e nenhum pedido deixa de ser registrado por causa disso.

/** entregas seguidas que falham antes de o aparelho ser esquecido */
const LIMITE_DE_FALHAS = 5;

export const pushLigado = () => !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY;

export const chavePublicaDePush = () => process.env.VAPID_PUBLIC_KEY ?? null;

/** o serviço de push só aceita https ou mailto; em desenvolvimento o site é http */
function assunto() {
  const url = appUrl();
  if (url.startsWith("https://")) return url;
  return process.env.CONTACT_EMAIL ? `mailto:${process.env.CONTACT_EMAIL}` : "mailto:avisos@menufacildelivery.com.br";
}

function configurar() {
  webpush.setVapidDetails(assunto(), process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
}

type Aparelho = { id: string; endpoint: string; p256dh: string; auth: string; failures: number };

/**
 * Manda um aviso e cuida do que sobrou.
 *
 * Aparelho que o serviço diz não existir mais (404/410) sai na hora: é o
 * celular que desinstalou o navegador, limpou os dados ou desligou os
 * avisos por fora. Falha de rede não apaga nada de primeira — só depois
 * de errar seguido, para uma instabilidade do Google não desligar o aviso
 * do restaurante.
 */
async function entregar(aparelho: Aparelho, payload: string) {
  try {
    await webpush.sendNotification(
      { endpoint: aparelho.endpoint, keys: { p256dh: aparelho.p256dh, auth: aparelho.auth } },
      payload,
      { TTL: 900, urgency: "high" },
    );
    await db.pushDevice.update({ where: { id: aparelho.id }, data: { lastOkAt: new Date(), failures: 0 } });
    return true;
  } catch (erro) {
    const status = erro instanceof WebPushError ? erro.statusCode : 0;
    if (status === 404 || status === 410) {
      await db.pushDevice.delete({ where: { id: aparelho.id } }).catch(() => {});
      return false;
    }
    const falhas = aparelho.failures + 1;
    if (falhas >= LIMITE_DE_FALHAS) {
      await db.pushDevice.delete({ where: { id: aparelho.id } }).catch(() => {});
    } else {
      await db.pushDevice.update({ where: { id: aparelho.id }, data: { failures: falhas } }).catch(() => {});
    }
    console.error(`[avisos] falha ao avisar (${status || "sem status"}):`, erro instanceof Error ? erro.message : erro);
    return false;
  }
}

async function enviarParaORestaurante(
  restaurantId: string,
  conteudo: { titulo: string; corpo: string; tag: string; estilo?: "atendimento"; url?: string },
) {
  if (!pushLigado()) return 0;
  const aparelhos = await db.pushDevice.findMany({
    where: {
      restaurantId,
      // O celular do entregador fica de fora.
      //
      // Ele pode ter o aviso ligado no mesmo aparelho em que o dono tem o
      // do balcão -- é o caso de quem testa os dois --, e sem este filtro
      // o entregador apitava a cada pedido que entrava na cozinha. O que é
      // dele chega por avisarPessoas, com a entrega no nome dele.
      OR: [{ userId: null }, { user: { entregador: { is: null } } }],
    },
    select: { id: true, endpoint: true, p256dh: true, auth: true, failures: true },
  });
  if (aparelhos.length === 0) return 0;

  configurar();
  // a url do conteúdo manda, quando vem: é o aviso de atendimento, que
  // abre a conversa no WhatsApp em vez da tela de pedidos
  const payload = JSON.stringify({ url: `/painel/${restaurantId}/pedidos`, ...conteudo });
  const saidas = await Promise.all(aparelhos.map((a) => entregar(a, payload)));
  return saidas.filter(Boolean).length;
}

/** o pedido entrou: avisa todos os aparelhos do restaurante */
export async function avisarPedidoNovo(pedido: {
  id: string;
  number: number;
  restaurantId: string;
  type: OrderType;
  totalCents: number;
  customerName: string;
}) {
  return enviarParaORestaurante(pedido.restaurantId, {
    titulo: `Pedido #${pedido.number} · ${formatCents(pedido.totalCents)}`,
    corpo: `${pedido.customerName} · ${pedido.type === "DELIVERY" ? "Entrega" : "Retirada"}`,
    tag: `pedido-${pedido.id}`,
  });
}

/** 100% Delivery: o Mercado Pago confirmou o dinheiro deste pedido */
export async function avisarPagamentoConfirmado(pedido: {
  id: string;
  number: number;
  restaurantId: string;
  type: OrderType;
  totalCents: number;
  customerName: string;
}) {
  return enviarParaORestaurante(pedido.restaurantId, {
    titulo: `Pago · pedido #${pedido.number} · ${formatCents(pedido.totalCents)}`,
    corpo: `${pedido.customerName} · ${pedido.type === "DELIVERY" ? "Entrega" : "Retirada"}`,
    // tag diferente da do pedido novo: o aviso de pago não apaga o de entrada
    tag: `pago-${pedido.id}`,
  });
}

/** 100% Delivery: o cliente escreveu na conversa do pedido */
export async function avisarMensagemDoCliente(params: { restaurantId: string; orderNumber: number; texto: string }) {
  return enviarParaORestaurante(params.restaurantId, {
    titulo: `Mensagem no pedido #${params.orderNumber}`,
    corpo: params.texto.slice(0, 120),
    // uma mensagem nova substitui o aviso da anterior do mesmo pedido
    tag: `chat-${params.orderNumber}`,
  });
}

/** Menu Fácil IA: um cliente pediu para falar com uma pessoa no WhatsApp */
export async function avisarClienteChamou(params: { restaurantId: string; quem: string; contato?: string }) {
  return enviarParaORestaurante(params.restaurantId, {
    // **O nome na frente.** O titulo era "Cliente quer falar com voce" --
    // igual em todos --, e o nome ficava no corpo, que o Android corta.
    // Com o celular no bolso, dois avisos seguidos eram indistinguiveis.
    titulo: `🙋 ${params.quem} está esperando atendimento`,
    corpo: "Pediu para falar com uma pessoa no WhatsApp.",
    tag: `chamou-${params.quem}`,
    // o que faz este aviso nao parecer o de pedido novo no celular: icone
    // proprio, vibracao propria e um botao que abre a conversa direto
    estilo: "atendimento" as const,
    // abre o WhatsApp do cliente, e não o painel: é lá que ele está
    // esperando, e passar pelo painel é um toque a mais no meio da correria
    url: params.contato ? `https://wa.me/${params.contato.replace(/\D/g, "")}` : undefined,
  });
}

/** o MenuFácil escreveu no chamado: o dono precisa saber sem estar com a tela aberta */
export async function avisarRecadoDoMenuFacil(params: { restaurantId: string; texto: string }) {
  return enviarParaORestaurante(params.restaurantId, {
    titulo: "💬 Recado do Menu Fácil",
    corpo: params.texto.slice(0, 120),
    // uma tag só: dois recados seguidos não empilham dois avisos no celular
    tag: "suporte",
    url: `/painel/${params.restaurantId}/suporte`,
  });
}

/** o dono apertou "testar": mesmo caminho de um pedido de verdade */
export async function avisarTeste(restaurantId: string) {
  return enviarParaORestaurante(restaurantId, {
    titulo: "Teste do Menu Fácil",
    corpo: "Se você está vendo isto, os avisos estão funcionando.",
    tag: `teste-${Date.now()}`,
  });
}

/** o navegador se cadastrou: guarda (ou atualiza) o aparelho deste restaurante */
export async function guardarAparelho(entrada: {
  restaurantId: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  label: string | null;
}) {
  const { endpoint, ...resto } = entrada;
  await db.pushDevice.upsert({
    where: { endpoint },
    create: { endpoint, ...resto, failures: 0 },
    // o mesmo aparelho pode trocar de restaurante (dono com mais de um)
    update: { ...resto, failures: 0 },
  });
}

export async function esquecerAparelho(endpoint: string, restaurantId: string) {
  await db.pushDevice.deleteMany({ where: { endpoint, restaurantId } });
}

export async function contarAparelhos(restaurantId: string) {
  return db.pushDevice.count({ where: { restaurantId } });
}

/**
 * Avisa pessoas certas, e não o restaurante inteiro.
 *
 * É o que o entregador precisa: o aparelho dele apita quando a entrega é
 * dele, e não a cada pedido que entra na cozinha. O aparelho do balcão
 * continua recebendo o que sempre recebeu -- aqui o filtro é o dono da
 * conta, então um não escuta o aviso do outro.
 */
export async function avisarPessoas(
  restaurantId: string,
  userIds: string[],
  conteudo: { titulo: string; corpo: string; tag: string; url: string },
) {
  if (!pushLigado() || userIds.length === 0) return 0;
  const aparelhos = await db.pushDevice.findMany({
    where: { restaurantId, userId: { in: userIds } },
    select: { id: true, endpoint: true, p256dh: true, auth: true, failures: true },
  });
  if (aparelhos.length === 0) return 0;

  configurar();
  const payload = JSON.stringify(conteudo);
  const saidas = await Promise.all(aparelhos.map((a) => entregar(a, payload)));
  return saidas.filter(Boolean).length;
}

/**
 * O sistema quebrou: avisa os aparelhos DO ADMIN, não os do restaurante.
 *
 * O dono do restaurante não pode receber isto. Ele não tem o que fazer
 * com "falha ao chamar a Anthropic", e um aviso que ele não pode resolver
 * só serve para ele perder confiança no sistema. Quem conserta é quem
 * recebe.
 *
 * Os aparelhos são achados pelo papel do usuário (ADMIN), e não por
 * restaurante: o celular do admin está cadastrado sob o restaurante em
 * que ele entrou pelo painel, e esse restaurante não tem nada a ver com
 * onde o erro aconteceu.
 *
 * **O jeito é diferente de propósito.** O mesmo celular recebe pedido do
 * Papaléguas e erro do sistema; com a mesma cara e a mesma vibração, às
 * sete da noite os dois seriam a mesma coisa no bolso.
 */
export async function avisarAdminDeErro(params: { mensagem: string; rota: string | null; vezes: number }) {
  if (!pushLigado()) return 0;
  const aparelhos = await db.pushDevice.findMany({
    where: { user: { role: "ADMIN" } },
    select: { id: true, endpoint: true, p256dh: true, auth: true, failures: true },
  });
  if (aparelhos.length === 0) return 0;

  configurar();
  const payload = JSON.stringify({
    titulo: params.vezes > 1 ? `Erro no sistema · ${params.vezes}×` : "Erro no sistema",
    // a mensagem crua, cortada: é o que diz se vale levantar da cadeira agora
    corpo: `${params.rota ? `${params.rota} · ` : ""}${params.mensagem}`.slice(0, 160),
    // uma etiqueta só para erro: um erro novo substitui o aviso do
    // anterior em vez de empilhar quinze avisos na tela de bloqueio
    tag: "erro-do-sistema",
    estilo: "erro" as const,
    url: "/admin/erros",
  });
  const saidas = await Promise.all(aparelhos.map((a) => entregar(a, payload)));
  return saidas.filter(Boolean).length;
}
