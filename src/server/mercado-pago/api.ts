import "server-only";

import { registrarErro } from "@/server/erros/registrar";

// Conversa com a API do Mercado Pago: maquininha Point e Pix.
//
// Mora fora do Totem e fora do 100% Delivery porque os dois usam, e nenhum
// é dono do outro. O que é de cada módulo -- token, chave de assinatura,
// que conta cobra o quê -- fica no módulo. Aqui só tem o jeito de falar com
// o Mercado Pago, sem saber de quem é o dinheiro.
//
// Maquininha Point do restaurante, pela API do Mercado Pago.
//
// O totem não cobra nada sozinho: ele manda uma "intenção de pagamento"
// para a maquininha que está do lado dele, e quem conduz a passada do
// cartão é a própria maquininha. O resultado volta pelo webhook.
//
// Tudo com o Access Token do restaurante, nunca com uma conta da
// plataforma: o dinheiro cai direto na conta dele.
//
// Referência: https://www.mercadopago.com.br/developers — Point / Payment Intents.

const BASE = "https://api.mercadopago.com";
/** o Mercado Pago às vezes demora; melhor desistir do que travar o balcão */
const TEMPO_LIMITE_MS = 15_000;

export type IntencaoCriada = { id: string; state: string | null };
export type RespostaDoPonto<T> = { ok: true; dados: T } | { ok: false; erro: string; status?: number };

// O porquê da recusa, que o Mercado Pago guarda em lugares diferentes
// conforme a API.
//
// Isto já custou um diagnóstico: a Orders (a da maquininha nova) devolve
// "errors": [{ code, message }], que não era lido aqui -- sobrava na tela
// do totem "O Mercado Pago respondeu 400.", que não diz nada a ninguém.
// As APIs antigas usam "message" com um "cause" do lado, e o código do
// erro é o que se procura na documentação deles.
function motivo(dados: unknown, status: number): string {
  const d = (dados ?? {}) as {
    errors?: { code?: string; message?: string; description?: string }[];
    cause?: { code?: string | number; description?: string }[];
    message?: string;
    error?: string;
  };

  const primeiro = d.errors?.[0];
  const causa = d.cause?.[0];

  const texto = primeiro?.message ?? primeiro?.description ?? causa?.description ?? d.message ?? d.error;
  const codigo = primeiro?.code ?? (causa?.code === undefined ? undefined : String(causa.code));

  // o código entra junto de propósito: é por ele que se acha o caso na
  // documentação, e o texto deles às vezes vem genérico demais
  if (texto && codigo) return `${texto} (${codigo})`;
  if (texto) return texto;
  if (codigo) return `O Mercado Pago recusou: ${codigo}.`;
  return `O Mercado Pago respondeu ${status}.`;
}

async function chamar<T>(
  caminho: string,
  {
    accessToken,
    metodo = "GET",
    corpo,
    idempotencia,
    cabecalhos,
  }: { accessToken: string; metodo?: string; corpo?: unknown; idempotencia?: string; cabecalhos?: Record<string, string> },
): Promise<RespostaDoPonto<T>> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  try {
    const resposta = await fetch(`${BASE}${caminho}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
        ...(idempotencia ? { "X-Idempotency-Key": idempotencia } : {}),
        ...cabecalhos,
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: controle.signal,
      cache: "no-store",
    });

    const texto = await resposta.text();
    const dados = texto ? (JSON.parse(texto) as T & { message?: string; error?: string }) : ({} as T);

    if (!resposta.ok) {
      // O corpo inteiro é registrado: a tela do totem mostra uma frase,
      // mas quem vai atrás do caso precisa do que eles mandaram. O token
      // fica de fora -- ele nunca está na resposta, só no cabeçalho.
      //
      // O 404 fica de fora do registro: perguntar por uma cobrança que
      // ainda não existe é rotina do Point, não defeito. Todo o resto
      // entra, inclusive o 400 -- foi um 400 sem motivo legível que
      // escondeu o piso de R$ 1,00 da maquininha por dias.
      if (resposta.status !== 404) {
        await registrarErro({
          mensagem: `Mercado Pago recusou (${resposta.status}): ${texto.slice(0, 400)}`,
          rota: `${metodo} ${caminho}`,
          origem: "mercado-pago",
        });
      }
      return { ok: false, erro: motivo(dados, resposta.status), status: resposta.status };
    }
    return { ok: true, dados };
  } catch (erro) {
    // Até 01/12/2026 este caminho não deixava rastro nenhum: o cliente
    // via "não consegui falar com o Mercado Pago" e do nosso lado não
    // sobrava nem linha de log. Era o pior lugar possível para isso,
    // porque é o caminho do dinheiro.
    if (erro instanceof Error && erro.name === "AbortError") {
      await registrarErro({
        mensagem: "Mercado Pago demorou demais para responder (tempo esgotado)",
        rota: `${metodo} ${caminho}`,
        origem: "mercado-pago",
      });
      return { ok: false, erro: "O Mercado Pago demorou demais para responder." };
    }
    await registrarErro({ erro, rota: `${metodo} ${caminho}`, origem: "mercado-pago" });
    return { ok: false, erro: "Não consegui falar com o Mercado Pago." };
  } finally {
    clearTimeout(relogio);
  }
}

/**
 * Manda a cobrança para a maquininha. O valor vai em reais (a API do Point
 * trabalha com decimal), mas no nosso lado continua tudo em centavos.
 */
export function criarIntencao(params: {
  accessToken: string;
  deviceId: string;
  amountCents: number;
  descricao: string;
  referencia: string;
}): Promise<RespostaDoPonto<IntencaoCriada>> {
  return chamar<IntencaoCriada>(`/point/integration-api/devices/${encodeURIComponent(params.deviceId)}/payment-intents`, {
    accessToken: params.accessToken,
    metodo: "POST",
    idempotencia: params.referencia,
    corpo: {
      amount: params.amountCents,
      description: params.descricao.slice(0, 80),
      additional_info: { external_reference: params.referencia, print_on_terminal: false },
    },
  });
}

/** em que pé está a intenção (o totem pergunta enquanto espera) */
export function verIntencao(accessToken: string, intentId: string) {
  return chamar<{ id: string; state: string | null; payment?: { id?: number | string } }>(
    `/point/integration-api/payment-intents/${encodeURIComponent(intentId)}`,
    { accessToken },
  );
}

/** o cliente desistiu: tira a cobrança da tela da maquininha */
export function cancelarIntencao(accessToken: string, deviceId: string, intentId: string) {
  return chamar<{ id: string }>(
    `/point/integration-api/devices/${encodeURIComponent(deviceId)}/payment-intents/${encodeURIComponent(intentId)}`,
    { accessToken, metodo: "DELETE" },
  );
}

/** o pagamento em si, para conferir o valor e a situação final */
export function verPagamento(accessToken: string, paymentId: string) {
  return chamar<{ id: number; status: string; transaction_amount: number; external_reference?: string }>(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    { accessToken },
  );
}

/**
 * Situação da intenção traduzida para o que o totem precisa saber. O
 * Mercado Pago usa nomes diferentes conforme o caminho (FINISHED, CANCELED,
 * ERROR...), então o que não for claramente aprovado ou cancelado continua
 * como "esperando" — nunca como aprovado.
 */
export function situacao(state: string | null | undefined): "esperando" | "aprovado" | "recusado" | "cancelado" {
  const s = String(state ?? "").toUpperCase();
  if (s === "FINISHED" || s === "APPROVED") return "aprovado";
  if (s === "CANCELED" || s === "ABANDONED") return "cancelado";
  if (s === "ERROR" || s === "REJECTED") return "recusado";
  return "esperando";
}

// ---- Maquininha pela API de Orders ---------------------------------------
//
// A forma nova de falar com a Point. O Mercado Pago avisou que ela vai
// substituir a das "intenções de pagamento" (as funções acima), que ficam
// só para terminar as cobranças que já tinham começado por lá.
//
// Muda o endereço e os nomes, a ideia é a mesma: o totem cria uma "order"
// para a maquininha, ela aparece na tela dela, o cliente passa o cartão.
// Os ids das orders começam com "ORD".
//
// Referência: https://www.mercadopago.com.br/developers/pt/docs/mp-point

export type Terminal = {
  /** "<modelo>__<número de série>": o fim bate com a etiqueta atrás da maquininha */
  id: string;
  /** PDV (integrada), STANDALONE (cobra sozinha pelo teclado) ou outro */
  operating_mode?: string | null;
  pos_id?: string | number | null;
  store_id?: string | number | null;
};

/** as maquininhas Point ligadas à conta */
export async function listarTerminais(accessToken: string): Promise<RespostaDoPonto<Terminal[]>> {
  const resposta = await chamar<{ data?: { terminals?: Terminal[] } }>("/terminals/v1/list?limit=50", { accessToken });
  if (!resposta.ok) return resposta;
  return { ok: true, dados: resposta.dados.data?.terminals ?? [] };
}

/**
 * Põe a maquininha em modo integrado (PDV): a partir daí ela recebe as
 * cobranças do sistema em vez de só cobrar pelo teclado. Só vale depois
 * de a maquininha ser desligada e ligada de novo.
 */
export function ligarModoIntegrado(accessToken: string, terminalId: string) {
  return chamar<{ terminals?: Terminal[] }>("/terminals/v1/setup", {
    accessToken,
    metodo: "PATCH",
    corpo: { terminals: [{ id: terminalId, operating_mode: "PDV" }] },
  });
}

export type OrdemPoint = {
  id: string;
  status?: string | null;
  status_detail?: string | null;
  external_reference?: string | null;
  transactions?: { payments?: { id?: string | number; status?: string | null; status_detail?: string | null }[] };
};

/** quanto tempo a cobrança fica na maquininha; menos que o limite da tela do totem */
const PRAZO_DA_ORDEM = "PT4M";

/** manda a cobrança para a maquininha */
export function criarOrdemPoint(params: {
  accessToken: string;
  terminalId: string;
  amountCents: number;
  descricao: string;
  referencia: string;
  /** a cobrança de teste do painel some antes, para não ficar na tela */
  prazo?: string;
  /**
   * Crédito ou débito já escolhido na tela.
   *
   * Sem isto, a maquininha pergunta "Crédito, Débito ou Pix?" -- o que no
   * totem é perguntar duas vezes, porque o cliente acabou de dizer. Com
   * ele, a Point já abre em "aproxime o cartão".
   */
  tipoDeCartao?: "credit_card" | "debit_card";
}) {
  return chamar<OrdemPoint>("/v1/orders", {
    accessToken: params.accessToken,
    metodo: "POST",
    // a chave muda com o tipo: a segunda tentativa (sem o tipo, quando a
    // conta não aceita aquele) precisa criar a ordem, não receber de volta
    // a recusa guardada da primeira
    idempotencia: params.tipoDeCartao ? `${params.referencia}-${params.tipoDeCartao}` : params.referencia,
    corpo: {
      type: "point",
      external_reference: params.referencia,
      expiration_time: params.prazo ?? PRAZO_DA_ORDEM,
      description: params.descricao.slice(0, 80),
      transactions: { payments: [{ amount: (params.amountCents / 100).toFixed(2) }] },
      config: {
        // o comprovante sai na impressora do totem, junto com a senha
        point: { terminal_id: params.terminalId, print_on_terminal: "no_ticket" },
        // à vista sempre: parcelar lanche não existe, e "default_installments"
        // maior que 1 ainda exigiria dizer quem paga os juros
        ...(params.tipoDeCartao
          ? { payment_method: { default_type: params.tipoDeCartao, ...(params.tipoDeCartao === "credit_card" ? { default_installments: 1 } : {}) } }
          : {}),
      },
    },
  });
}

/** em que pé está a cobrança na maquininha */
export function verOrdem(accessToken: string, ordemId: string) {
  return chamar<OrdemPoint>(`/v1/orders/${encodeURIComponent(ordemId)}`, { accessToken });
}

/**
 * Tira a cobrança da maquininha. Se ela já estiver na tela da maquininha,
 * o cancelamento não é na hora: o Mercado Pago aceita o pedido e só depois
 * a order vira "canceled" -- até lá ela ainda pode ser paga.
 */
export function cancelarOrdem(accessToken: string, ordemId: string) {
  return chamar<OrdemPoint>(`/v1/orders/${encodeURIComponent(ordemId)}/cancel`, {
    accessToken,
    metodo: "POST",
    idempotencia: `cancelar-${ordemId}`,
    cabecalhos: { "x-allow-cancelable-status": "at_terminal" },
  });
}

/**
 * Situação da order traduzida para o totem. "action_required" quer dizer
 * que só a maquininha sabe se aprovou: quem chama confere pelo pagamento.
 * O que não for claramente aprovado, recusado ou cancelado continua como
 * "esperando" -- nunca como aprovado.
 */
export function situacaoDaOrdem(status: string | null | undefined): "esperando" | "aprovado" | "recusado" | "cancelado" | "conferir" {
  switch (String(status ?? "").toLowerCase()) {
    case "processed":
      return "aprovado";
    case "failed":
      return "recusado";
    case "canceled":
    case "expired":
    case "refunded":
      return "cancelado";
    case "action_required":
      return "conferir";
    default:
      return "esperando";
  }
}

// ---- Pix -----------------------------------------------------------------
//
// O Pix não passa pela maquininha: ele nasce como pagamento na conta do
// restaurante e o Mercado Pago devolve o QR, que o totem mostra na tela.
// O cliente lê com o aplicativo do banco e pronto.
//
// Precisa de um e-mail do pagador, que o Mercado Pago exige. No balcão
// ninguém digita e-mail, então vai um genérico do próprio totem -- ele não
// serve para cobrar nada de ninguém, só para a cobrança existir.

export type PixCriado = {
  id: number | string;
  status: string;
  point_of_interaction?: {
    transaction_data?: {
      /** o "copia e cola" */
      qr_code?: string;
      /** a imagem do QR, em base64 */
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
};

/** quanto tempo o QR fica de pé antes de o cliente ter de começar de novo */
const MINUTOS_DO_PIX = 10;

export function criarPix(params: {
  accessToken: string;
  amountCents: number;
  descricao: string;
  referencia: string;
  email?: string;
  /**
   * Para onde o Mercado Pago avisa que este pagamento mudou.
   *
   * Vai por pagamento, e não cadastrado na conta, porque no 100% Delivery
   * o restaurante nem tem onde cadastrar: webhook no Mercado Pago mora
   * dentro de uma aplicação, e quem vende não tem aplicação nenhuma -- ele
   * só autoriza a do MenuFácil. Mandando aqui, o aviso chega no endereço
   * certo (com o id do restaurante na ponta) sem ninguém configurar nada.
   */
  notificationUrl?: string;
}): Promise<RespostaDoPonto<PixCriado>> {
  const expira = new Date(Date.now() + MINUTOS_DO_PIX * 60 * 1000);

  return chamar<PixCriado>("/v1/payments", {
    accessToken: params.accessToken,
    metodo: "POST",
    idempotencia: params.referencia,
    corpo: {
      transaction_amount: Number((params.amountCents / 100).toFixed(2)),
      description: params.descricao.slice(0, 80),
      payment_method_id: "pix",
      external_reference: params.referencia,
      date_of_expiration: expira.toISOString(),
      payer: { email: params.email ?? "totem@menufacil.app" },
      ...(params.notificationUrl ? { notification_url: params.notificationUrl } : {}),
    },
  });
}

/** o cliente desistiu do Pix antes de pagar */
export function cancelarPagamento(accessToken: string, paymentId: string) {
  return chamar<{ id: number; status: string }>(`/v1/payments/${encodeURIComponent(paymentId)}`, {
    accessToken,
    metodo: "PUT",
    corpo: { status: "cancelled" },
  });
}

/**
 * Situação de um pagamento (Pix), traduzida igual à da maquininha. O que
 * não for claramente aprovado continua como "esperando" -- nunca aprovado.
 */
export function situacaoDoPagamento(status: string | null | undefined): "esperando" | "aprovado" | "recusado" | "cancelado" {
  const s = String(status ?? "").toLowerCase();
  if (s === "approved") return "aprovado";
  if (s === "cancelled" || s === "refunded" || s === "charged_back") return "cancelado";
  if (s === "rejected") return "recusado";
  return "esperando";
}
