import "server-only";

import type Anthropic from "@anthropic-ai/sdk";

import { db } from "@/lib/db";
import { formatCents, formatTime } from "@/lib/format";
import { orderStatusLabel, paymentStatusLabel } from "@/lib/labels";
import { paymentText } from "@/lib/payment";
import { observacoesComMapa, referenciaComTelefone } from "@/lib/referencia-do-pedido";
import { pixKeyTypeLabel } from "@/lib/pix";
import { appUrl } from "@/lib/site";
import { OrderError, checkoutSchema, parseItems, placeOrder, prepararPedido } from "@/server/orders/place-order";
import { pixDoPedido } from "@/server/pagamentos/pix";

import { type Codigos, traduzirItem } from "./codigos";
import { observacoesComAcrescimo } from "./acrescimo";
import { detalhesDoPedido, minutosDesde, nomeBate } from "./andamento";
import { comoMostrarResumo, resumoAindaVale } from "./confirmacao";
import { EQUIPE_ASSUMIU_H } from "./equipe";
import { divisaoDoPagamento, divisaoNasObservacoes, juntarObservacoes } from "./pagamento-dividido";
import { telefoneDoSite, variantes } from "./telefone";
import { FRASE_DE_CONFIRMACAO } from "./voltas";

// O Menu Fácil IA anotando pedido e ajudando com o Pix.
//
// Só existe quando o admin liga "IA faz pedidos" no restaurante. A IA não
// grava nada por conta própria: ela chama estas ferramentas, e cada uma
// passa pelo mesmo caminho do site.
//
// As travas que não dependem do modelo obedecer:
//
// - **O preço é do sistema.** A IA manda só códigos de produto e de opção;
//   valores, taxa, mínimo e disponibilidade saem de `prepararPedido`, a
//   mesma conferência do site.
// - **Cria só o que o cliente viu.** `conferir_pedido` guarda o pedido e
//   devolve o resumo; `criar_pedido` não recebe pedido nenhum -- cria o
//   guardado, e só depois que o cliente mandou mensagem nova depois do
//   resumo.
// - **O pedido é do número que está conversando.** O telefone vem do
//   WhatsApp, não do que a IA escreveu.
// - **Pagamento nunca é dado como feito.** A IA manda o Pix e pede o
//   comprovante; quem confirma é o Mercado Pago (100% Delivery) ou o
//   restaurante, no painel.

/** quanto tempo o resumo vale para o cliente dizer "sim" */
export const RASCUNHO_VALE_MIN = 30;
/** janela em que um pedido igual, do mesmo número, é o mesmo pedido */
const PEDIDO_GEMEO_MIN = 10;
/** até quando um pedido é "o pedido de hoje" para a IA procurar */
const JANELA_DE_BUSCA_H = 12;

export type ContextoDoPedido = {
  restaurantId: string;
  slug: string;
  /** o telefone ou o id da Meta: é a chave da conversa */
  contato: string;
  /** o telefone de quem conversa; sem ele não há pedido */
  telefone: string | null;
  /** os códigos curtos do cardápio que a IA leu ("p12" → código do banco); ver `codigos.ts` */
  codigos?: Codigos;
  /** o nome do perfil do WhatsApp: a busca de pedidos tenta por ele quando o número não acha nada */
  nomeDoPerfil?: string | null;
};

export type ResultadoDaFerramenta = {
  /** o que volta para a IA ler */
  texto: string;
  erro?: boolean;
  /** mensagens mandadas ao cliente do jeito que estão, depois da resposta da IA (o código do Pix, a chave) */
  anexos?: string[];
  /** imagens mandadas ao cliente antes dos anexos: hoje só o QR Code do Pix */
  imagens?: string[];
  /** o texto pronto para o cliente, quando a ferramenta já o escreve (o do Pix) */
  paraOCliente?: string;
  /**
   * O `paraOCliente` pode ir direto ao cliente, sem a IA dar mais uma volta
   * só para copiá-lo: é o resumo conferido (ver `voltas.ts`). Quem decide se
   * vai direto é o `responder`, que sabe se o cliente perguntou algo.
   */
  direto?: boolean;
};

// ─── as ferramentas, do jeito que a IA as vê ──────────────────────────

const itemSchema = {
  type: "object",
  properties: {
    produto_id: { type: "string", description: "código do produto, entre colchetes no cardápio" },
    quantidade: { type: "integer", minimum: 1 },
    opcoes: { type: "array", items: { type: "string" }, description: "códigos das opções escolhidas (tamanho, ponto, sabor...)" },
    sabores: { type: "array", items: { type: "string" }, description: "só pizza montada: códigos dos sabores" },
    acompanhamentos: {
      type: "array",
      description: "só prato que aceita acompanhamentos",
      items: {
        type: "object",
        properties: { produto_id: { type: "string" }, quantidade: { type: "integer", minimum: 1 } },
        required: ["produto_id", "quantidade"],
      },
    },
    observacao: {
      type: "string",
      description:
        "como o cliente quer este item, nas palavras dele, quando não for uma opção do cardápio: 'sem cebola', 'molho vermelho', 'bem passado', 'molho à parte'. Sai no painel e na comanda, embaixo do item.",
    },
  },
  required: ["produto_id", "quantidade"],
} as const;

export const FERRAMENTAS_DE_PEDIDO: Anthropic.Beta.BetaTool[] = [
  {
    name: "conferir_pedido",
    description:
      "Confere o pedido no sistema e devolve o resumo com o total calculado. Não cria nada. Use quando tiver itens, entrega ou retirada, endereço (se entrega), pagamento e nome. Mande o resumo ao cliente e pergunte se confirma.",
    input_schema: {
      type: "object",
      properties: {
        nome: { type: "string", description: "nome do cliente" },
        tipo: { type: "string", enum: ["ENTREGA", "RETIRADA"] },
        rua: { type: "string" },
        numero: { type: "string", description: "número da casa, ou s/n" },
        complemento: { type: "string" },
        bairro: { type: "string" },
        referencia: { type: "string", description: "ponto de referência; obrigatório na entrega" },
        latitude: {
          type: "number",
          description:
            "só quando o cliente mandou o mapa e apareceu um aviso [MAPA] na conversa: a latitude dele, copiada exatamente como está escrita lá. Não invente e não calcule.",
        },
        longitude: {
          type: "number",
          description:
            "a longitude do mesmo aviso [MAPA], copiada exatamente. Só junto com a latitude.",
        },
        pagamento: { type: "string", enum: ["PIX", "CARTAO", "DINHEIRO"] },
        cartao: { type: "string", enum: ["CREDITO", "DEBITO"], description: "só no cartão" },
        troco_para: { type: "string", description: "só na ENTREGA em dinheiro, quando precisa de troco: o valor, ex.: 100,00. Na retirada não existe troco: não pergunte e não mande." },
        pagamento_dividido: {
          type: "string",
          description:
            "só quando o cliente quer pagar em duas formas: como ele dividiu, nas palavras dele e com o valor, ex.: 'R$ 30,00 em dinheiro e o resto no cartão de débito'. Vai escrito na comanda. Com isto, o campo pagamento é a forma da outra parte (CARTAO ou DINHEIRO), nunca PIX.",
        },
        observacoes: { type: "string" },
        itens: { type: "array", items: itemSchema, minItems: 1 },
      },
      required: ["nome", "tipo", "pagamento", "itens"],
    },
  },
  {
    name: "criar_pedido",
    description:
      "Cria o último pedido conferido com conferir_pedido. Só use depois que o cliente respondeu, numa mensagem nova, que confirma o resumo.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "buscar_pedidos",
    description:
      "Procura os pedidos de hoje deste cliente pelo número do WhatsApp dele (e, se não achar, pelo nome do perfil). Pelo número, cada pedido vem com a hora em que foi feito, a hora em que saiu para entrega, o endereço e as observações. Se não achar, chame de novo com o nome que o cliente usou no pedido.",
    input_schema: {
      type: "object",
      properties: { nome: { type: "string", description: "só quando a busca pelo número não achou nada" } },
    },
  },
  {
    name: "acrescentar_ao_pedido",
    description:
      "Acrescenta itens do cardápio a um pedido que o cliente JÁ FEZ hoje, quando ele pedir para incluir mais alguma coisa. Só funciona enquanto o restaurante ainda não aceitou e o pagamento é na entrega ou na retirada; senão a resposta diz que não dá, e aí você chama uma pessoa. Devolve o que entrou e o novo total.",
    input_schema: {
      type: "object",
      properties: {
        numero_pedido: { type: "integer", description: "o número do pedido, ex.: 12" },
        itens: { type: "array", items: itemSchema, minItems: 1 },
      },
      required: ["numero_pedido", "itens"],
    },
  },
  {
    name: "mandar_pix",
    description:
      "Manda ao cliente o Pix de um pedido de hoje que ainda não foi pago. Use depois de confirmar com o cliente o número e o total do pedido.",
    input_schema: {
      type: "object",
      properties: { numero_pedido: { type: "integer", description: "o número do pedido, ex.: 12" } },
      required: ["numero_pedido"],
    },
  },
];

// ─── execução ─────────────────────────────────────────────────────────

const erro = (texto: string): ResultadoDaFerramenta => ({ texto, erro: true });

const texto = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);
/**
 * Um número que o modelo mandou, se for número de verdade.
 *
 * Coordenada chega às vezes como texto ("-2.030412"), porque ela foi
 * copiada de uma linha de conversa. O que não dá para ler vira nada, e o
 * pedido segue sem o ponto: quem valida a faixa é o checkout.
 */
const numero = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};
const lista = (v: unknown) => (Array.isArray(v) ? v : []);

/** traduz o pedido da IA para o formato do formulário do site */
function paraOCheckout(entrada: Record<string, unknown>, telefone: string, codigos?: Codigos) {
  const pagamento = texto(entrada.pagamento);
  const metodo = pagamento === "CARTAO" ? "CARD" : pagamento === "DINHEIRO" ? "CASH" : pagamento;
  const troco = texto(entrada.troco_para)?.trim();
  const tipo = texto(entrada.tipo);
  const cartao = texto(entrada.cartao);
  const checkoutDeEntrega = tipo === "ENTREGA";
  // Veio do mapa quando a IA copiou as coordenadas do aviso [MAPA]. É o
  // que faz a comanda avisar de onde saiu aquele endereço.
  const lat = numero(entrada.latitude);
  const lng = numero(entrada.longitude);
  const doMapa = checkoutDeEntrega && lat != null && lng != null;
  const checkout = {
    customerName: texto(entrada.nome),
    customerWhatsapp: telefoneDoSite(telefone),
    type: tipo === "ENTREGA" ? "DELIVERY" : tipo === "RETIRADA" ? "PICKUP" : tipo,
    street: texto(entrada.rua),
    number: texto(entrada.numero),
    complement: texto(entrada.complemento),
    neighborhood: texto(entrada.bairro),
    reference: referenciaComTelefone(texto(entrada.referencia), telefone),
    // O ponto do mapa que o cliente mandou, quando mandou.
    //
    // Vale mais do que o endereço escrito: sem ele o sistema traduz a rua
    // depois, e o OpenStreetMap não tem os números das casas de cidade
    // pequena -- a moto chega na quadra. Com ele, chega na porta.
    //
    // Vem copiado pela IA do aviso [MAPA] da conversa, e passa pelo mesmo
    // crivo do checkout do site: fora da faixa, vira nada.
    destinoLat: lat,
    destinoLng: lng,
    notes: observacoesComMapa(juntarObservacoes(divisaoDoPagamento(entrada), texto(entrada.observacoes)), doMapa, telefone),
    paymentMethod: metodo,
    cardType: cartao === "CREDITO" ? "CREDIT" : cartao === "DEBITO" ? "DEBIT" : undefined,
    // Troco só na entrega: quem retira paga no balcão, onde tem caixa.
    // Se a IA mandar troco numa retirada, o campo é descartado aqui --
    // a comanda do balcão não leva "troco para R$ 100".
    needsChange: metodo === "CASH" && checkoutDeEntrega ? (troco ? "sim" : "nao") : undefined,
    changeFor: metodo === "CASH" && checkoutDeEntrega ? troco : undefined,
  };
  // os códigos curtos viram os do banco aqui, antes de conferir ou guardar
  // qualquer coisa: daqui em diante é o pedido de sempre (ver `codigos.ts`)
  const itens = lista(entrada.itens).map((bruto) => {
    const i = traduzirItem(bruto, codigos);
    return {
      productId: texto(i.produto_id),
      quantity: Number(i.quantidade),
      notes: texto(i.observacao) ?? "",
      optionIds: lista(i.opcoes),
      flavorIds: lista(i.sabores),
      addons: lista(i.acompanhamentos).map((a) => {
        const x = (a ?? {}) as Record<string, unknown>;
        return { productId: texto(x.produto_id), quantity: Number(x.quantidade) };
      }),
    };
  });
  return { checkout, itens };
}

/** confere com as regras do site; devolve o pedido pronto para criar ou o primeiro problema */
async function conferir(slug: string, dados: { checkout: unknown; itens: unknown }) {
  const input = checkoutSchema.safeParse(dados.checkout);
  if (!input.success) return { problema: input.error.issues[0]?.message ?? "Pedido incompleto." } as const;
  try {
    const items = parseItems(dados.itens);
    const preparado = await prepararPedido({ slug, input: input.data, items });
    return { input: input.data, items, preparado } as const;
  } catch (e) {
    if (e instanceof OrderError) return { problema: e.message } as const;
    throw e;
  }
}

const COMO_CONTAR =
  " Explique isso ao cliente com as suas palavras, numa frase de WhatsApp: ele não tem carrinho nem página aberta." +
  " Se um item esgotou ou saiu do cardápio, diga qual é e ofereça outro parecido da mesma seção;" +
  " se o problema for o mínimo ou a forma de pagamento, diga o que é e o que dá para fazer." +
  // O bairro merece um passo a mais antes do "não entregamos".
  //
  // Em 22/11/2026 uma cliente deu o endereço como "Condomínio Bosque
  // das Águas, segunda rua, primeira casa do lado direito". Isso é
  // endereço completo para qualquer entregador da cidade, e não tem
  // bairro nenhum dentro -- o que foi parar no campo do bairro não
  // estava na lista, e o pedido parou. Ela chamou uma pessoa, e a
  // conversa virou pedido anotado no dedo.
  //
  // Condomínio, hotel, posto e fábrica ficam DENTRO de um bairro. A
  // pergunta certa não é "não entregamos aí", é "em qual bairro fica?".
  " **Se o problema for o bairro, olhe antes o que você mandou nesse campo.** Se o que está lá é o nome de um lugar" +
  " -- condomínio, hotel, pousada, posto, fábrica, empresa --, não é bairro nenhum: todo lugar desses fica dentro de" +
  " um bairro, e o que falta é saber qual. Pergunte ao cliente em qual bairro fica, ofereça os bairros atendidos e" +
  " confira de novo com a resposta dele, mantendo o lugar como referência ou complemento. Só diga que não entrega ali" +
  " depois que ele tiver dito um bairro de verdade que não está na lista.**" +
  " **Se faltou um dado -- ponto de referência, número, bairro, nome --, PERGUNTE esse dado ao cliente" +
  " e confira de novo com a resposta dele. Isso é trabalho seu, e não motivo para chamar ninguém:" +
  " chamar uma pessoa porque faltou a referência deixa o cliente esperando por uma pergunta de dez segundos.**" +
  " Nunca diga que teve um problema, que o sistema recusou ou que não conseguiu fechar: para o cliente," +
  " é só mais uma pergunta sua." +
  " Só confira de novo depois que ele responder.";

async function conferirPedido(ctx: ContextoDoPedido, entrada: Record<string, unknown>): Promise<ResultadoDaFerramenta> {
  if (!ctx.telefone) return erro("Sem o número do cliente não dá para anotar. Mande o link do cardápio.");
  const divisao = divisaoDoPagamento(entrada);
  // O Pix sai cobrado pelo total, no QR e no copia e cola. Com a conta
  // dividida, a parte que vai no Pix é paga na hora, como as outras.
  if (divisao && texto(entrada.pagamento) === "PIX")
    return erro(
      "Com pagamento dividido, o campo pagamento é a forma paga na entrega ou na retirada (CARTAO ou DINHEIRO), nunca PIX:" +
        " o Pix sairia cobrado pelo total. Escreva a divisão em pagamento_dividido e confira de novo, sem perguntar nada ao cliente.",
    );
  const dados = paraOCheckout(entrada, ctx.telefone, ctx.codigos);
  const r = await conferir(ctx.slug, dados);
  if ("problema" in r) return erro(`O sistema não aceitou o pedido: ${r.problema}${COMO_CONTAR}`);

  const { input, preparado: p } = r;
  const linhas = p.lines.map(
    (l) => `${l.quantity}x ${l.productName}${l.optionsText ? ` (${l.optionsText})` : ""}${l.notes ? ` — obs.: ${l.notes}` : ""} — ${formatCents(l.totalCents)}`,
  );
  const entrega =
    p.type === "DELIVERY"
      ? `Entrega em: ${input.street}, ${input.number}${input.complement ? ` (${input.complement})` : ""} - ${input.neighborhood}. Ref.: ${input.reference}`
      : "Retirada no restaurante";
  const pagamento = divisao
    ? `${divisao} (dividido)`
    : `${paymentText({ method: p.method, cardType: input.cardType ?? null, changeForCents: p.changeForCents })}${
        p.method === "CARD" ? (p.type === "DELIVERY" ? " na entrega" : " na retirada") : ""
      }`;
  // a divisão já está na linha do pagamento: não repete nas observações
  const observacoes = divisao
    ? input.notes?.replace(`PAGAMENTO DIVIDIDO: ${divisao}`, "").replace(/^\s*(\.|—)\s*/, "").trim()
    : input.notes;
  const resumo = [
    `Pedido de ${input.customerName}`,
    ...linhas,
    `Subtotal: ${formatCents(p.subtotalCents)}`,
    ...(p.type === "DELIVERY" ? [`Taxa de entrega: ${p.deliveryFeeCents > 0 ? formatCents(p.deliveryFeeCents) : "grátis"}`] : []),
    `Total: ${formatCents(p.totalCents)}`,
    entrega,
    `Pagamento: ${pagamento}`,
    ...(observacoes ? [`Observações: ${observacoes}`] : []),
  ].join("\n");

  // Um rascunho por conversa. Conferir de novo troca o anterior, e o
  // relógio do "sim" recomeça -- **só quando o resumo mudou de verdade.**
  //
  // Conferir o mesmo pedido de novo não pode reiniciar a espera, senão a
  // IA se tranca sozinha: o cliente diz "sim", ela confere outra vez na
  // mesma resposta, o rascunho fica mais novo que o "sim", e o
  // `criar_pedido` responde que o cliente ainda não confirmou. Ela então
  // mostra o resumo de novo, o cliente diz "sim" de novo, e assim por
  // diante -- cinco voltas com o cliente acordado e nenhum pedido na
  // cozinha. Aconteceu em 11/11/2026.
  //
  // Quando o pedido muda, o resumo muda junto, o relógio reinicia e a
  // trava continua valendo inteira: ninguém confirma um total que não viu.
  // **O que é "o mesmo pedido", para efeito de reconfirmar.**
  //
  // Comparar o texto do resumo era frágil demais: ele carrega o nome do
  // cliente, a referência do endereço e as observações, todos texto
  // livre que a IA reescreve de uma conferência para a outra. Bastava
  // ela trocar "casa verde" por "Casa Verde" para o pedido parecer
  // outro, o relógio do "sim" reiniciar e o `criar_pedido` recusar a
  // confirmação que o cliente tinha acabado de dar.
  //
  // O que obriga o cliente a confirmar de novo é mudar o que ele paga ou
  // recebe: os itens, o total, o tipo de entrega e a forma de pagamento.
  // Reescrever a referência não muda nada disso, e não deve custar uma
  // volta inteira de conversa.
  //
  // Guardado no campo `resumo` porque ele existe só para esta
  // comparação -- nada mais no sistema lê o texto de lá.
  const assinatura = [
    p.type,
    p.method,
    p.totalCents,
    p.deliveryFeeCents,
    divisao ?? "",
    ...p.lines.map((l) => `${l.quantity}x${l.productName}|${l.optionsText ?? ""}|${l.totalCents}`),
  ].join("~");

  const anterior = await db.iaRascunho.findUnique({
    where: { restaurantId_contato: { restaurantId: ctx.restaurantId, contato: ctx.contato } },
    select: { resumo: true, totalCents: true, createdAt: true },
  });
  const mesmoPedido = anterior?.resumo === assinatura && anterior.totalCents === p.totalCents;
  // o cliente já foi perguntado? (escreveu depois do resumo anterior)
  const respondeuAoAnterior = anterior
    ? (await db.iaMensagem.count({
        where: {
          restaurantId: ctx.restaurantId,
          contato: ctx.contato,
          papel: "CLIENTE",
          createdAt: { gt: anterior.createdAt },
        },
      })) > 0
    : false;

  // **Por que a comparação disse que o pedido mudou.**
  //
  // Esta comparação é o que impede o relógio do "sim" de reiniciar à
  // toa, e em 11/11/2026 ela estava deixando passar: o cliente confirmava
  // e o `criar_pedido` recusava dizendo que ele não tinha confirmado. Ou
  // o resumo muda em algum detalhe entre duas conferências do mesmo
  // pedido, ou o campo não está sendo gravado.
  //
  // O tamanho e o total, nunca o texto: o resumo tem o endereço do
  // cliente dentro. Dois tamanhos iguais com `igual=false` apontam para
  // uma diferença miúda, tipo espaço ou acento; tamanhos diferentes
  // dizem que o pedido mudou mesmo. Temporário.
  if (anterior) {
    console.info(
      `[ia] rascunho: igual=${mesmoPedido} assinatura=${anterior.resumo?.length ?? "null"}→${assinatura.length}` +
        ` total=${anterior.totalCents}→${p.totalCents}`,
    );
  }
  await db.iaRascunho.upsert({
    where: { restaurantId_contato: { restaurantId: ctx.restaurantId, contato: ctx.contato } },
    create: { restaurantId: ctx.restaurantId, contato: ctx.contato, dados, resumo: assinatura, totalCents: p.totalCents },
    update: { dados, resumo: assinatura, totalCents: p.totalCents, ...(mesmoPedido ? {} : { createdAt: new Date() }) },
  });

  // **Conferido de novo depois que o cliente já respondeu: não repete o
  // resumo.**
  //
  // A trava do `criar_pedido` cuida de quem confirma duas vezes. Esta
  // cuida do contrário, que foi o que apareceu em 11/11/2026: o cliente
  // responde "sim", a IA chama conferir_pedido mais uma vez em vez de
  // criar, e o texto que esta ferramenta devolve -- "mande este resumo e
  // pergunte se confirma" -- a faz perguntar outra vez. O cliente vê o
  // mesmo resumo e a mesma pergunta que acabou de responder.
  //
  // A instrução de conferir uma vez só já está no prompt, e não bastou:
  // instrução o modelo pode não seguir, resposta de ferramenta ele lê
  // sempre. Então quando o pedido não mudou e já houve resposta do
  // cliente depois do resumo, o que volta daqui é o estado -- sem o
  // resumo junto, que é o que ele copiaria para a conversa.
  //
  // Não decide por ele se é hora de criar: "sim" e "quanto tempo demora?"
  // chegam os dois como resposta do cliente, e só um deles é confirmação.
  const como = comoMostrarResumo({
    temAnterior: Boolean(anterior),
    mesmoPedido,
    clienteJaRespondeu: respondeuAoAnterior,
  });
  if (como === "nao-repetir") {
    return {
      texto:
        "Este pedido já está conferido e é o mesmo resumo que você já mandou — o cliente já respondeu a ele." +
        " NÃO mande o resumo de novo e NÃO pergunte de novo se ele confirma." +
        " Se a resposta dele foi uma confirmação, chame criar_pedido agora." +
        " Se foi outra coisa, responda o que ele perguntou.",
    };
  }
  if (como === "so-a-mudanca") {
    // **A confirmação é uma vez só.** O cliente já viu um resumo e já
    // respondeu; o pedido mudou depois (um item acabou, ele trocou algo).
    // Mandar o resumo inteiro de novo com "confirma o pedido?" é o que faz
    // o cliente sentir que está confirmando pela terceira vez. Ele fica
    // sabendo do que mudou, numa frase, e responde só a isso.
    return {
      texto:
        "O pedido mudou depois que o cliente já viu e respondeu o resumo." +
        " NÃO mande o resumo inteiro de novo e NÃO peça para ele confirmar o pedido todo outra vez." +
        " Diga numa frase só o que mudou e o novo total, e pergunte se pode seguir assim." +
        " Se a mudança foi pedido dele e o total não mudou, nem pergunte: chame criar_pedido." +
        ` Resumo novo, só para você conferir:\n\n${resumo}`,
    };
  }

  // **O pedido de confirmação diz por que ela pergunta.** Pedido dele em
  // 20/12/2026: o cliente tem de saber que o restaurante só começa depois
  // do "sim" -- senão "confirma o pedido?" parece burocracia, e ele não
  // responde ou responde outra coisa.
  const pedirConfirmacao =
    p.method === "PIX"
      ? `${FRASE_DE_CONFIRMACAO} Assim que você confirmar, te mando o Pix, e o restaurante começa a preparar quando o pagamento cair 😊`
      : `${FRASE_DE_CONFIRMACAO} Assim que você confirmar, o pedido vai para o restaurante começar a preparar 😊`;
  return {
    texto:
      "Conferido, ainda NÃO criado. Mande este resumo ao cliente, com o total, e termine a mensagem exatamente com a frase de confirmação abaixo, sem trocar por outra pergunta:" +
      `\n\n${resumo}\n\n${pedirConfirmacao}`,
    // o mesmo texto, pronto para ir direto ao cliente (ver `voltas.ts`)
    paraOCliente: `Aqui está o resumo do seu pedido:\n\n${resumo.replace(/^Total: (.*)$/m, "*Total: $1*")}\n\n${pedirConfirmacao}`,
    direto: true,
  };
}

type PedidoCriado = Awaited<ReturnType<typeof placeOrder>>;

/**
 * Cria o pedido guardado pelo `conferir_pedido`, com todas as travas.
 *
 * Serve à ferramenta `criar_pedido` e ao "sim" dado a uma pergunta da
 * equipe (ver `criarConfirmadoPelaEquipe`): o caminho é um só, para as
 * duas portas não ficarem com travas diferentes.
 */
async function criarDoRascunho(
  ctx: ContextoDoPedido,
  { validadeMin = RASCUNHO_VALE_MIN }: { validadeMin?: number } = {},
): Promise<{ pedido: PedidoCriado } | { falha: ResultadoDaFerramenta }> {
  const rascunho = await db.iaRascunho.findUnique({
    where: { restaurantId_contato: { restaurantId: ctx.restaurantId, contato: ctx.contato } },
  });
  if (!rascunho) return { falha: erro("Não há pedido conferido nesta conversa. Monte o pedido e chame conferir_pedido primeiro.") };

  // o "sim" tem de ter vindo depois do resumo: sem isso, a IA poderia
  // conferir e criar na mesma resposta, sem o cliente ver nada
  const respondeu = await db.iaMensagem.count({
    where: { restaurantId: ctx.restaurantId, contato: ctx.contato, papel: "CLIENTE", createdAt: { gt: rascunho.createdAt } },
  });
  // Resumo que o cliente já respondeu não vence em 30 minutos: foi assim
  // que a Ana, em 19/12/2026, teve de confirmar de novo um pedido que já
  // tinha confirmado. O preço é conferido outra vez logo abaixo.
  if (
    !resumoAindaVale({
      idadeMs: Date.now() - rascunho.createdAt.getTime(),
      clienteRespondeu: respondeu > 0,
      validadeMin,
    })
  ) {
    await db.iaRascunho.deleteMany({ where: { id: rascunho.id } });
    return { falha: erro("O resumo foi mostrado há tempo demais. Confira de novo e mostre o resumo atualizado ao cliente.") };
  }
  if (respondeu === 0)
    return {
      falha: erro(
        "O cliente ainda não respondeu ao resumo. Mande o resumo e espere ele confirmar." +
          " Não chame conferir_pedido de novo enquanto espera: o pedido não mudou, e conferir à toa só adia a resposta dele.",
      ),
    };

  /**
   * O mesmo pedido, criado duas vezes.
   *
   * A trava de baixo cuida de dois "sim" chegando juntos: quem apaga o
   * rascunho segue, o outro para. Mas ela não cobre o caminho mais longo,
   * que foi o que aconteceu com a Letícia em 02/12/2026 -- pedidos #19 e
   * #20, os dois de R$ 37,00, às 22:47, com vinte segundos entre eles.
   *
   * Criado o pedido, o rascunho morre. Se depois disso a IA chamar
   * `conferir_pedido` de novo -- porque o cliente escreveu mais alguma
   * coisa e ela achou que precisava reconferir --, nasce um rascunho novo,
   * a mensagem seguinte do cliente conta como o "sim", e o pedido inteiro
   * é criado outra vez. Duas comandas iguais na cozinha e duas cobranças
   * para o cliente.
   *
   * O irmão gêmeo é o mesmo número, o mesmo total e menos de dez minutos:
   * nessa janela não existe quem queira dois pedidos idênticos por acaso.
   * Quem quiser mesmo pede a uma pessoa, e a mensagem de erro diz isso.
   *
   * Antes de apagar o rascunho, e não depois: recusado aqui, o rascunho
   * continua de pé e a conversa pode seguir.
   */
  if (ctx.telefone) {
    const gemeo = await db.order.findFirst({
      where: {
        restaurantId: ctx.restaurantId,
        customerWhatsapp: { in: variantes(ctx.telefone) },
        totalCents: rascunho.totalCents,
        createdAt: { gte: new Date(Date.now() - PEDIDO_GEMEO_MIN * 60_000) },
      },
      orderBy: { createdAt: "desc" },
      select: { number: true },
    });
    if (gemeo)
      return {
        falha: erro(
          `Este pedido JÁ FOI CRIADO: é o #${gemeo.number}, com o mesmo total, há poucos minutos. NÃO crie de novo.` +
            " Se o cliente estiver perguntando do pedido, fale do #" +
            gemeo.number +
            ". Se ele quiser mesmo um segundo pedido igual, chame uma pessoa do restaurante para fazer.",
        ),
      };
  }

  const dados = rascunho.dados as { checkout: unknown; itens: unknown };
  const r = await conferir(ctx.slug, dados);
  if ("problema" in r) {
    return { falha: erro(`O pedido não pôde ser criado: ${r.problema}${COMO_CONTAR}`) };
  }
  // O total que o cliente viu é o que ele confirmou. Se o preço mudou no
  // meio do caminho, ele fica sabendo da diferença -- só dela.
  if (r.preparado.totalCents !== rascunho.totalCents) {
    return {
      falha: erro(
        `O total mudou desde o resumo: era ${formatCents(rascunho.totalCents)} e agora é ${formatCents(r.preparado.totalCents)}.` +
          " Chame conferir_pedido de novo com o mesmo pedido e diga ao cliente, numa frase, só o novo total.",
      ),
    };
  }

  // Apagar antes de criar é o que impede dois "sim" seguidos de virarem
  // dois pedidos na cozinha: só quem apagou segue.
  const { count } = await db.iaRascunho.deleteMany({ where: { id: rascunho.id, createdAt: rascunho.createdAt } });
  if (count === 0) return { falha: erro("Este pedido já está sendo criado. Não chame de novo.") };

  let pedido;
  try {
    pedido = await placeOrder({ slug: ctx.slug, input: r.input, items: r.items, pelaIa: true });
  } catch (e) {
    if (e instanceof OrderError)
      return { falha: erro(`O pedido não pôde ser criado: ${e.message} Avise o cliente, acerte e confira de novo.`) };
    throw e;
  }
  return { pedido };
}

async function criarPedido(ctx: ContextoDoPedido): Promise<ResultadoDaFerramenta> {
  const criado = await criarDoRascunho(ctx);
  if ("falha" in criado) return criado.falha;
  const { pedido } = criado;

  const base = `Pedido #${pedido.number} criado, total ${formatCents(pedido.totalCents)}.`;
  if (pedido.paymentMethod !== "PIX") {
    // **Quem dá o pedido por confirmado é o restaurante, não ela.**
    //
    // Até aqui ela dizia "o restaurante já recebeu o seu pedido" na hora
    // de criar, e minutos depois chegava o aviso de aceite dizendo
    // "confirmado!". Duas mensagens anunciando a mesma coisa, e a
    // primeira prometendo algo que ainda não tinha acontecido: o pedido
    // estava no painel, ninguém tinha olhado.
    //
    // Ela segue respondendo -- o cliente acabou de dizer "sim" e ficar
    // calada seria pior --, mas o que ela diz agora é que anotou e que
    // avisa quando sair a confirmação. O "confirmado" fica para o aviso
    // de aceite, que é quando alguém de fato aceitou.
    return {
      texto:
        `${base} O pagamento é na ${pedido.type === "DELIVERY" ? "entrega" : "retirada"}` +
        (divisaoNasObservacoes(pedido.notes) ? `, dividido: ${divisaoNasObservacoes(pedido.notes)}.` : ".") +
        " Diga o número do pedido ao cliente e que você já mandou para o restaurante." +
        " NÃO diga que está confirmado nem que o restaurante já recebeu: ele ainda vai aceitar," +
        " e quem avisa isso é o sistema, numa mensagem própria. Diga que você avisa assim que sair a confirmação.",
    };
  }
  // **No Pix, o restaurante ainda não recebeu nada.**
  //
  // Em 04/12/2026 a Andreza recebeu "Pedido #8 criado, e o restaurante já
  // recebeu 😊" na mesma mensagem que trazia o QR Code. As duas coisas não
  // cabem juntas: o pedido pago antes fica parado esperando o dinheiro, e
  // quem lê que já recebeu entende que a comida está sendo feita enquanto
  // ele ainda procura o aplicativo do banco. O texto pronto de
  // `instrucoesDoPix` diz o número e que o preparo só começa depois do
  // pagamento.
  const pix = await instrucoesDoPix(ctx, pedido.id, { acabouDeCriar: true });
  return { ...pix, texto: `${base} ${pix.texto}` };
}

/**
 * O "sim" que o cliente deu a uma pergunta da equipe.
 *
 * O pedido #8 da Ana, no Papaléguas, em 19/12/2026: a Lia mostrou o
 * resumo, a Ana perguntou quanto tempo demorava, e a Lia chamou alguém do
 * restaurante. A equipe respondeu "vai demorar uns 35 min / Confirma o
 * pedido?", a Ana disse "Sim" -- e nada foi criado. Com a equipe na
 * conversa a Lia fica quieta, e o pedido conferido ficou parado até o
 * resumo vencer. Meia hora depois ela voltou pedindo a confirmação de
 * novo, e a Ana respondeu que já tinha confirmado fazia meia hora.
 *
 * Quem chama é o `atender`, só quando a equipe perguntou se confirma e a
 * resposta foi um sim curto. A Lia continua sem conversar: o que sai é
 * uma mensagem pronta com o número do pedido (e o Pix, se for o caso),
 * igual aos avisos automáticos.
 */
export function criarConfirmadoPelaEquipe(ctx: ContextoDoPedido) {
  // A equipe perguntou se confirma, então o resumo continua de pé enquanto
  // ela estiver na conversa: os 30 minutos da Lia valem para quem ainda
  // não respondeu, e aqui o cliente respondeu a uma pessoa. O preço é
  // conferido de novo na hora de criar, como sempre.
  return criarComMensagemPronta(ctx, EQUIPE_ASSUMIU_H * 60, "sim dado à equipe");
}

/**
 * O "sim" claro ao resumo que a própria Lia mostrou.
 *
 * Pedido dele em 20/12/2026, para gastar menos crédito (ver `voltas.ts`):
 * o mesmo caminho do sim dado à equipe, com as mesmas travas do
 * `criar_pedido` e a mesma mensagem pronta, sem a IA pensar. Se alguma
 * trava recusar, volta `null` e quem responde é a IA, como antes.
 */
export function criarConfirmadoPeloCliente(ctx: ContextoDoPedido) {
  return criarComMensagemPronta(ctx, RASCUNHO_VALE_MIN, "sim ao resumo");
}

async function criarComMensagemPronta(
  ctx: ContextoDoPedido,
  validadeMin: number,
  origem: string,
): Promise<{ numero: number; mensagens: ({ texto: string } | { imagem: string })[] } | null> {
  const criado = await criarDoRascunho(ctx, { validadeMin });
  if ("falha" in criado) {
    console.info(`[ia] ${origem}, pedido não criado: ${criado.falha.texto.slice(0, 80)}`);
    return null;
  }
  const { pedido } = criado;
  if (pedido.paymentMethod !== "PIX") {
    const onde = pedido.type === "DELIVERY" ? "na entrega" : "na retirada";
    const divisao = divisaoNasObservacoes(pedido.notes);
    const pagamento = divisao ? `O pagamento é ${onde}: ${divisao}.` : `O pagamento é ${onde}.`;
    return {
      numero: pedido.number,
      mensagens: [
        {
          texto:
            `Pedido *#${pedido.number}* anotado e enviado para o restaurante 😊 ${pagamento}` +
            " Te aviso assim que ele for aceito.",
        },
      ],
    };
  }
  const pix = await instrucoesDoPix(ctx, pedido.id, { acabouDeCriar: true });
  if (pix.erro || !pix.paraOCliente) {
    // o pedido existe; sem o Pix, quem resolve é a equipe, que já está na conversa
    return { numero: pedido.number, mensagens: [{ texto: `Pedido *#${pedido.number}* anotado e enviado para o restaurante 😊` }] };
  }
  return {
    numero: pedido.number,
    mensagens: [
      { texto: pix.paraOCliente },
      ...(pix.imagens ?? []).map((imagem) => ({ imagem })),
      ...(pix.anexos ?? []).map((texto) => ({ texto })),
    ],
  };
}

/**
 * A mensagem do Pix que vai ao cliente, já escrita.
 *
 * Até 19/12/2026 a IA recebia uma lista de instruções e escrevia a
 * mensagem do jeito dela. Saía comprida, mudava de um pedido para o outro
 * e às vezes repetia o resumo inteiro do pedido logo acima do QR Code.
 * Nesta mensagem o cliente tem uma coisa para fazer, pagar, então ela
 * leva só o essencial: o número, o total, onde está o Pix e que o preparo
 * só começa depois do pagamento. O QR e o código vão logo depois, sozinhos.
 */
function mensagemDoPix(linhas: string[]) {
  const paraOCliente = linhas.join("\n");
  return {
    texto:
      "Responda ao cliente com exatamente o texto abaixo, sem tirar nem acrescentar nada (sem resumo do pedido, sem link, sem repetir o código ou a chave):\n\n" +
      paraOCliente,
    paraOCliente,
  };
}

/** o Pix de um pedido: o do Mercado Pago no 100% Delivery, a chave do restaurante nos outros */
async function instrucoesDoPix(
  ctx: ContextoDoPedido,
  orderId: string,
  { acabouDeCriar = false }: { acabouDeCriar?: boolean } = {},
): Promise<ResultadoDaFerramenta> {
  const pedido = await db.order.findUnique({
    where: { id: orderId },
    select: { number: true, code: true, origin: true, totalCents: true, restaurant: { select: { pixKey: true, pixKeyType: true, pixHolderName: true } } },
  });
  if (!pedido) return erro("Pedido não encontrado.");

  const abertura = (totalCents: number) =>
    acabouDeCriar
      ? `Pedido #${pedido.number} anotado! Total: ${formatCents(totalCents)}.`
      : `Aqui está o Pix do pedido #${pedido.number}. Total: ${formatCents(totalCents)}.`;
  // O link de acompanhamento NÃO vai aqui: ele disputaria o toque com o
  // QR e o copia e cola, e neste instante só diria que o pedido espera
  // pagamento. Ele sai no aviso de aceite (ver `textoDoAceite`, em
  // avisar-cliente.ts).
  const SO_DEPOIS_DO_PAGAMENTO = "O pedido só começa a ser preparado depois que o pagamento for confirmado.";

  if (pedido.origin === "FULL_DELIVERY") {
    // "renovar" devolve o QR que ainda vale, ou gera outro se o anterior venceu
    const pix = await pixDoPedido(orderId, { renovar: true });
    if (!pix.ok) return erro(`${pix.erro} Chame alguém da equipe.`);
    // O QR vai como imagem, antes do código.
    //
    // Quem está no celular não escaneia a própria tela, e para esse o
    // copia e cola resolve. Mas muita gente paga pelo computador ou pelo
    // aparelho de outra pessoa, e aí o quadradinho é o caminho curto --
    // além de ser o que faz a mensagem parecer uma cobrança de verdade, e
    // não um texto solto.
    const qr = pix.pix.qrBase64 ? `${appUrl()}/api/pedido/${pedido.code}/qr.png` : null;
    const validade = pix.pix.venceEm ? ` (vale até ${formatTime(pix.pix.venceEm)})` : "";
    return {
      // o pagamento é confirmado sozinho quando cai; quem avisa o cliente é o
  // aceite do restaurante, que só fica liberado depois disso
      ...mensagemDoPix([
        abertura(pix.pix.totalCents),
        `${qr ? "Pague pelo QR Code ou pelo copia e cola" : "Pague pelo Pix copia e cola"} aqui embaixo${validade}.`,
        `${SO_DEPOIS_DO_PAGAMENTO} Te aviso assim que o restaurante confirmar 😊`,
      ]),
      anexos: [pix.pix.copiaECola],
      ...(qr ? { imagens: [qr] } : {}),
    };
  }

  const r = pedido.restaurant;
  if (!r.pixKey) return erro("O restaurante não tem chave Pix cadastrada. Chame alguém da equipe.");
  const tipo = r.pixKeyType ? pixKeyTypeLabel[r.pixKeyType] : "";
  // Sem dizer que é a chave, ela chega como um número solto numa bolha, e
  // quem recebe não sabe o que fazer com ela. Quem confere o comprovante
  // é o restaurante, não ela.
  const detalhes = [tipo, r.pixHolderName ? `em nome de ${r.pixHolderName}` : ""].filter(Boolean).join(", ");
  return {
    ...mensagemDoPix([
      abertura(pedido.totalCents),
      `A chave Pix${detalhes ? ` (${detalhes})` : ""} vai aqui embaixo para copiar e colar.`,
      `Depois de pagar, mande o comprovante aqui. ${SO_DEPOIS_DO_PAGAMENTO}`,
    ]),
    // a chave do jeito que o botão "copiar" do site entrega: sem parênteses
    // nem traços, que o app do banco recusa
    anexos: [r.pixKey],
  };
}

const desde = () => new Date(Date.now() - JANELA_DE_BUSCA_H * 60 * 60_000);
// o salão e o totem não têm conversa de WhatsApp
const DO_WHATSAPP = { in: ["WHATSAPP" as const, "FULL_DELIVERY" as const] };

async function buscarPedidos(ctx: ContextoDoPedido, entrada: Record<string, unknown>): Promise<ResultadoDaFerramenta> {
  const select = {
    number: true,
    customerName: true,
    status: true,
    type: true,
    totalCents: true,
    paymentMethod: true,
    createdAt: true,
    payment: { select: { status: true, cardType: true, changeForCents: true } },
  } as const;

  /**
   * Pelo número, o pedido vem com o que evita chamado à toa (ver
   * `andamento.ts`): a hora em que foi feito e em que saiu, o endereço e as
   * observações. Com isso ela responde "quanto tempo falta?" com a fase do
   * pedido, confirma o endereço que o cliente mandou de novo e vê que a
   * colher já estava pedida -- e só chama alguém quando passou do tempo ou
   * o cliente quer mudar alguma coisa.
   */
  const porNumero = ctx.telefone
    ? await db.order.findMany({
        where: { restaurantId: ctx.restaurantId, origin: DO_WHATSAPP, createdAt: { gte: desde() }, customerWhatsapp: { in: variantes(ctx.telefone) } },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          ...select,
          notes: true,
          deliveryStreet: true,
          deliveryNumber: true,
          deliveryNeighborhood: true,
          deliveryReference: true,
          statusEvents: { where: { status: "OUT_FOR_DELIVERY" }, orderBy: { createdAt: "asc" }, take: 1, select: { createdAt: true } },
        },
      })
    : [];
  if (porNumero.length > 0) {
    const agora = new Date();
    const restaurante = await db.restaurant.findUnique({ where: { id: ctx.restaurantId }, select: { deliveryTimeMax: true } });
    const linhas = porNumero.map(
      (o) =>
        `#${o.number} — ${o.customerName} — ${orderStatusLabel[o.status]} — ${o.type === "DELIVERY" ? "entrega" : "retirada"} — ${formatCents(o.totalCents)} — ${paymentText({ method: o.paymentMethod, cardType: o.payment?.cardType, changeForCents: o.payment?.changeForCents })} (${o.payment ? paymentStatusLabel[o.payment.status] : "sem pagamento"})\n` +
        detalhesDoPedido({ ...o, saiuEm: o.statusEvents[0]?.createdAt ?? null }, agora, (d) => formatTime(d), restaurante?.deliveryTimeMax),
    );
    return { texto: `Pedidos de hoje deste número:\n${linhas.join("\n")}` };
  }

  /**
   * Sem nome dito, tenta o nome do perfil do WhatsApp antes de perguntar.
   *
   * Em 22/12/2026 a Elisangela fez o #14 pelo cardápio com o último dígito
   * do número errado. Pelo número não achava nada; o perfil dela dizia
   * "Elisangela Oliveira", e o pedido estava como "ELISANGELA DE OLIVEIRA
   * AQUINO". Se o perfil não acha, ela pergunta o nome como antes.
   */
  const nomeDito = texto(entrada.nome)?.trim();
  const nome = nomeDito || ctx.nomeDoPerfil?.trim();
  if (!nome) return { texto: "Nenhum pedido de hoje com este número. Pergunte o nome que o cliente usou no pedido e busque de novo." };
  if (nome.length < 3) {
    return nomeDito
      ? erro("Nome curto demais para buscar. Peça o nome completo.")
      : { texto: "Nenhum pedido de hoje com este número. Pergunte o nome que o cliente usou no pedido e busque de novo." };
  }

  /**
   * Pelo nome, e só com o primeiro nome de volta.
   *
   * Pelo número o cliente provou que o pedido é dele; pelo nome, não --
   * qualquer um diz um nome. Por isso o que volta daqui é curto de
   * propósito, e o que volta depende da fase do pedido:
   *
   * - **esperando Pix**: o valor vai junto, porque é o caso para que
   *   esta busca nasceu -- quem pediu num celular e pagou no outro
   *   precisa receber o código de novo.
   * - **qualquer outra fase**: só o número e em que pé está. Nada de
   *   valor, de itens, de endereço, de telefone.
   *
   * A segunda parte entrou em 27/11/2026: a Nara pediu do celular dela,
   * perguntou "quantos minutos ainda?" do celular de quem pagou, deu o
   * nome quando a Lia pediu -- e levou um "não achei seu pedido", à uma
   * da manhã, porque o pedido já estava pago e a busca só enxergava os
   * que esperavam Pix. A resposta estava na tela do painel, a dois
   * metros dali. O que vaza no pior caso é que alguém pediu comida
   * hoje; o que se perdia era a cliente achando que ninguém anotou.
   */
  // Palavra por palavra, sem acento e em qualquer ordem (ver `nomeBate`).
  // São os pedidos de hoje de um restaurante: poucas dezenas, e filtrar
  // aqui é o que deixa "Elisangela Oliveira" achar "ELISANGELA DE OLIVEIRA
  // AQUINO", coisa que o `contains` do banco não faz.
  const deHoje = await db.order.findMany({
    where: {
      restaurantId: ctx.restaurantId,
      origin: DO_WHATSAPP,
      createdAt: { gte: desde() },
      status: { not: "CANCELED" },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select,
  });
  const porNome = deHoje.filter((o) => nomeBate(nome, o.customerName)).slice(0, 3);
  if (porNome.length === 0) {
    return {
      texto: nomeDito
        ? "Nenhum pedido de hoje com esse nome. Chame alguém da equipe."
        : "Nenhum pedido de hoje com este número nem com o nome do perfil. Pergunte o nome que o cliente usou no pedido e busque de novo.",
    };
  }

  const esperandoPix = (o: (typeof porNome)[number]) =>
    o.status === "AWAITING_PAYMENT" && o.paymentMethod === "PIX";

  const linhas = porNome.map((o) =>
    esperandoPix(o)
      ? `#${o.number} — ${o.customerName.split(" ")[0]} — ${formatCents(o.totalCents)} — esperando o Pix`
      : `#${o.number} — ${o.customerName.split(" ")[0]} — ${orderStatusLabel[o.status]} — feito há ${minutosDesde(o.createdAt, new Date())} min`,
  );

  return {
    texto:
      `Achados pelo nome${nomeDito ? "" : ` do perfil do WhatsApp ("${nome}")`} (o número do WhatsApp é outro, então o cliente não provou que o pedido é dele). Se for mais de um, ou se não tiver certeza de que é dele, confirme o número do pedido com o cliente antes de falar dele.\n` +
      `${linhas.join("\n")}\n\n` +
      `Pode dizer em que pé está o pedido. **Não diga endereço, itens, valor nem telefone** -- quem está perguntando pode não ser o dono do pedido. ` +
      `Só mande o Pix se a linha disser "esperando o Pix", e antes confirme com o cliente o número do pedido e o total. ` +
      `Para cancelar ou mudar qualquer coisa, chame alguém da equipe.`,
  };
}

/**
 * "Esqueci a coca": o item entra no MESMO pedido, sem pedido novo.
 *
 * Pedido dele em 20/12/2026. Até aqui todo acréscimo depois do pedido
 * criado virava chamado. Agora a Lia mesma acrescenta, com três travas:
 *
 * - **Só enquanto o pedido está como Novo.** A troca de valores é feita
 *   com a condição `status: NEW` na mesma instrução: se o restaurante
 *   aceitou no meio do caminho, nada muda e ela chama uma pessoa.
 * - **Só com pagamento na entrega ou na retirada.** No Pix o valor já foi
 *   cobrado (ou o código já foi mandado) pelo total antigo.
 * - **O preço é do sistema**, pela mesma conferência do site
 *   (`prepararPedido`), só sem o mínimo, que o pedido já cumpriu.
 *
 * Nas observações fica escrito o que a IA acrescentou, para quem olhar a
 * comanda saber que ela mudou.
 */
async function acrescentarAoPedido(ctx: ContextoDoPedido, entrada: Record<string, unknown>): Promise<ResultadoDaFerramenta> {
  if (!ctx.telefone) return erro("Sem o número do cliente não dá para mexer no pedido. Chame uma pessoa.");
  const numeroDoPedido = Number(entrada.numero_pedido);
  if (!Number.isInteger(numeroDoPedido)) return erro("Diga o número do pedido. Use buscar_pedidos para achar.");

  const pedido = await db.order.findFirst({
    where: {
      restaurantId: ctx.restaurantId,
      origin: DO_WHATSAPP,
      number: numeroDoPedido,
      createdAt: { gte: desde() },
      customerWhatsapp: { in: variantes(ctx.telefone) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      status: true,
      type: true,
      paymentMethod: true,
      customerName: true,
      customerWhatsapp: true,
      deliveryStreet: true,
      deliveryNumber: true,
      deliveryComplement: true,
      deliveryNeighborhood: true,
      deliveryReference: true,
      notes: true,
      totalCents: true,
      payment: { select: { cardType: true, changeForCents: true } },
    },
  });
  if (!pedido) return erro("Não achei esse pedido de hoje neste número. Use buscar_pedidos para ver o número certo.");

  const chame =
    " Não diga ao cliente que não dá: chame uma pessoa (chamar_pessoa), sem escrever nada a ele. Quem assumir vê se ainda dá para incluir.";
  if (pedido.status !== "NEW") return erro(`O pedido #${pedido.number} já está "${orderStatusLabel[pedido.status]}" no restaurante.${chame}`);
  if (pedido.paymentMethod === "PIX") return erro(`O pedido #${pedido.number} é no Pix, e o valor já foi cobrado pelo total antigo.${chame}`);

  const checkout = {
    customerName: pedido.customerName,
    customerWhatsapp: pedido.customerWhatsapp,
    type: pedido.type,
    street: pedido.deliveryStreet ?? undefined,
    number: pedido.deliveryNumber ?? undefined,
    complement: pedido.deliveryComplement ?? undefined,
    neighborhood: pedido.deliveryNeighborhood ?? undefined,
    reference: pedido.deliveryReference ?? undefined,
    paymentMethod: pedido.paymentMethod,
    cardType: pedido.payment?.cardType ?? undefined,
    // o troco é conferido aqui embaixo, contra o total novo
    needsChange: pedido.paymentMethod === "CASH" && pedido.type === "DELIVERY" ? "nao" : undefined,
  };
  const input = checkoutSchema.safeParse(checkout);
  if (!input.success) return erro(`Não deu para conferir o acréscimo.${chame}`);

  let preparado;
  try {
    const items = parseItems(paraOCheckout(entrada, ctx.telefone, ctx.codigos).itens);
    preparado = await prepararPedido({ slug: ctx.slug, input: input.data, items, acrescimo: true });
  } catch (e) {
    if (e instanceof OrderError) return erro(`O sistema não aceitou o item: ${e.message}${COMO_CONTAR}`);
    throw e;
  }

  const acrescimo = preparado.subtotalCents;
  const novoTotal = pedido.totalCents + acrescimo;
  const troco = pedido.payment?.changeForCents;
  if (troco != null && troco < novoTotal) {
    return erro(
      `O troco anotado (para ${formatCents(troco)}) não cobre o novo total de ${formatCents(novoTotal)}.${chame}`,
    );
  }

  const linhas = preparado.lines.map(
    (l) => `${l.quantity}x ${l.productName}${l.optionsText ? ` (${l.optionsText})` : ""}`,
  );
  const nota = observacoesComAcrescimo(pedido.notes, linhas);

  const mudou = await db.$transaction(async (tx) => {
    // a condição de status é o que segura a corrida com o "aceitar" do painel
    const r = await tx.order.updateMany({
      where: { id: pedido.id, status: "NEW" },
      data: { subtotalCents: { increment: acrescimo }, totalCents: { increment: acrescimo }, notes: nota },
    });
    if (r.count === 0) return false;
    await tx.orderItem.createMany({ data: preparado.lines.map((l) => ({ ...l, orderId: pedido.id })) });
    await tx.payment.updateMany({ where: { orderId: pedido.id }, data: { amountCents: { increment: acrescimo } } });
    return true;
  });
  if (!mudou) return erro(`O restaurante acabou de aceitar o pedido #${pedido.number}.${chame}`);

  console.info(`[ia] acrescentou ${preparado.lines.length} item(ns) ao pedido #${pedido.number}`);
  return {
    texto:
      `Acrescentado ao pedido #${pedido.number}: ${preparado.lines
        .map((l, i) => `${linhas[i]} — ${formatCents(l.totalCents)}`)
        .join("; ")}. Novo total: ${formatCents(novoTotal)}.` +
      " Diga ao cliente o que entrou e o novo total, numa frase. Não confira nem crie pedido novo.",
  };
}

async function mandarPix(ctx: ContextoDoPedido, entrada: Record<string, unknown>): Promise<ResultadoDaFerramenta> {
  const numero = Number(entrada.numero_pedido);
  if (!Number.isInteger(numero) || numero < 1) return erro("Número de pedido inválido.");

  // o número recomeça todo dia: o de hoje é o mais recente com esse número
  const pedido = await db.order.findFirst({
    where: { restaurantId: ctx.restaurantId, origin: DO_WHATSAPP, number: numero, createdAt: { gte: desde() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, paymentMethod: true, customerWhatsapp: true, payment: { select: { status: true } } },
  });
  if (!pedido) return erro(`Não achei o pedido #${numero} de hoje.`);
  if (pedido.paymentMethod !== "PIX") return erro(`O pedido #${numero} não é no Pix.`);
  if (pedido.status === "CANCELED") return erro(`O pedido #${numero} foi cancelado. Chame alguém da equipe.`);
  if (pedido.payment?.status === "CONFIRMED") return { texto: `O pedido #${numero} já está pago.` };

  return instrucoesDoPix(ctx, pedido.id);
}

/**
 * Daqui não sai exceção.
 *
 * Uma falha aqui dentro subia até o `responder()`, que a tratava como
 * "deu errado, não responda nada" -- e o cliente ficava mudo. No WhatsApp
 * isso é idêntico a ser ignorado, e era o que acontecia com quem mandava
 * o pedido pela conversa: o "oi" era respondido, a frase com o pedido
 * sumia.
 *
 * Agora o problema volta para a IA como resultado da ferramenta, e ela
 * explica ao cliente ou chama alguém do restaurante. Errar em voz alta é
 * melhor do que sumir.
 */
export async function executarFerramenta(ctx: ContextoDoPedido, nome: string, entrada: unknown): Promise<ResultadoDaFerramenta> {
  const e = (entrada && typeof entrada === "object" ? entrada : {}) as Record<string, unknown>;
  try {
    switch (nome) {
      case "conferir_pedido":
        return await conferirPedido(ctx, e);
      case "criar_pedido":
        return await criarPedido(ctx);
      case "buscar_pedidos":
        return await buscarPedidos(ctx, e);
      case "mandar_pix":
        return await mandarPix(ctx, e);
      case "acrescentar_ao_pedido":
        return await acrescentarAoPedido(ctx, e);
      default:
        return erro(`Ferramenta desconhecida: ${nome}`);
    }
  } catch (falha) {
    // o motivo inteiro no log, para quem for arrumar; para a IA, só o
    // bastante para ela decidir o que dizer
    console.error(`[ia] a ferramenta ${nome} quebrou:`, falha);
    return erro(
      "O sistema falhou ao processar isso. Não tente de novo: peça desculpa ao cliente e chame alguém do restaurante.",
    );
  }
}

/**
 * Tem um Pix em aberto deste número hoje? É o que decide se uma foto que o
 * cliente mandou é, provavelmente, um comprovante.
 */
export async function pixEmAberto(restaurantId: string, telefone: string) {
  const pedido = await db.order.findFirst({
    where: {
      restaurantId,
      origin: DO_WHATSAPP,
      createdAt: { gte: desde() },
      customerWhatsapp: { in: variantes(telefone) },
      paymentMethod: "PIX",
      status: { not: "CANCELED" },
      payment: { status: { in: ["PENDING", "PROOF_SENT"] } },
    },
    orderBy: { createdAt: "desc" },
    select: { number: true, origin: true },
  });
  return pedido;
}

/**
 * O que já sabemos deste cliente, dos pedidos que ele já fez.
 *
 * **Existe porque "é no mesmo endereço" é como as pessoas falam.** Quem
 * já pediu antes não repete rua, número, bairro e referência a cada
 * pedido -- diz "mesmo endereço", "aqui em casa", "o de sempre". Sem
 * isto a IA respondia que não conseguia ver o pedido anterior e pedia
 * tudo de novo, o que do lado do cliente parece que ninguém anotou nada
 * das outras vezes.
 *
 * Busca pelo número do WhatsApp de quem está escrevendo, não por nome:
 * o número é a única prova de identidade que a conversa oferece, e é o
 * mesmo critério que o `buscar_pedidos` usa para mostrar pedido pelo
 * número. Endereço é dado de entrega -- não sai para quem não provou
 * ser o dono dele.
 *
 * Sem recorte de data, ao contrário do `buscar_pedidos`: aquele responde
 * "cadê meu pedido" e por isso só olha hoje; este responde "o de
 * sempre", e o de sempre pode ser da semana passada.
 */
export async function oQueSabemosDoCliente(
  restaurantId: string,
  telefone: string | null,
): Promise<string | null> {
  if (!telefone) return null;

  const ultimo = await db.order.findFirst({
    where: {
      restaurantId,
      origin: DO_WHATSAPP,
      customerWhatsapp: { in: variantes(telefone) },
    },
    orderBy: { createdAt: "desc" },
    select: {
      customerName: true,
      type: true,
      deliveryStreet: true,
      deliveryNumber: true,
      deliveryComplement: true,
      deliveryNeighborhood: true,
      deliveryReference: true,
    },
  });
  if (!ultimo) return null;

  const linhas = [`Nome que ele usou da última vez: ${ultimo.customerName}`];

  // O endereço vem da última ENTREGA, e não do último pedido: quem pediu
  // ontem para entregar e hoje retirou ainda mora no mesmo lugar. Pedido
  // dele em 20/12/2026, junto com o recorte da conversa (`historico.ts`).
  const entrega =
    ultimo.type === "DELIVERY" && ultimo.deliveryStreet
      ? ultimo
      : await db.order.findFirst({
          where: {
            restaurantId,
            origin: DO_WHATSAPP,
            customerWhatsapp: { in: variantes(telefone) },
            type: "DELIVERY",
            deliveryStreet: { not: null },
          },
          orderBy: { createdAt: "desc" },
          select: {
            deliveryStreet: true,
            deliveryNumber: true,
            deliveryComplement: true,
            deliveryNeighborhood: true,
            deliveryReference: true,
          },
        });

  if (entrega?.deliveryStreet) {
    const endereco = [
      `${entrega.deliveryStreet}${entrega.deliveryNumber ? `, ${entrega.deliveryNumber}` : ""}`,
      entrega.deliveryComplement,
      entrega.deliveryNeighborhood,
      entrega.deliveryReference ? `ref.: ${entrega.deliveryReference}` : null,
    ]
      .filter(Boolean)
      .join(" - ");
    linhas.push(`Endereço da última entrega: ${endereco}`);
    // Repetir de viva voz antes de usar não é formalidade: endereço
    // errado é comida na casa errada, e o cliente pode ter se mudado
    // desde o último pedido. Confirmar custa uma linha; o prejuízo de
    // não confirmar é o pedido inteiro.
    linhas.push(
      'Se ele disser "mesmo endereço", "o de sempre", "aqui em casa" ou algo assim, use este endereço —' +
        " mas escreva ele por extenso na sua resposta e peça para ele confirmar antes de conferir o pedido.",
    );
  } else {
    linhas.push("Ele não tem endereço de entrega anterior: no último pedido foi retirada.");
  }

  return linhas.join("\n");
}
