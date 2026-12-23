import "server-only";

import { db } from "@/lib/db";
import { orderStatusLabel } from "@/lib/labels";

import { formatPhone } from "@/lib/format";
import { isOpenNow, minutosParaFechar } from "@/lib/opening-hours";
import { avisarClienteChamou } from "@/server/push/avisos";

import { conhecimentoDoRestaurante } from "./conhecimento";
import { lerMapa, MARCA_LOCALIZACAO, mapaEmTexto } from "./localizacao";
import { canalDo, enviarImagem as enviarImagemPeloCanal, enviarTexto as enviarTextoPeloCanal, ondeAchar } from "./canal";
import {
  EQUIPE_ASSUMIU_H,
  EQUIPE_LEMBRA_MIN,
  ehSimCurto,
  equipePediuConfirmacao,
  MARCA_CHAMOU,
  silencioDaEquipe,
} from "./equipe";
import { mensagensAoCliente, sortearFrase, type Saida } from "./chamado";
import { LEMBRETES } from "./lembrete-regras";
import { esperaAntesDeResponder } from "./espera";
import { registrarGasto, tetoEstourado } from "./gasto";
import { textoDoTeto } from "./gasto-regras";
import { depoisDoPedido, linhaDoPedidoEnviado } from "./historico";
import { reordenarAtrasadas } from "./ordem";
import { tempoDoCache } from "./cache-regras";
import {
  criarConfirmadoPelaEquipe,
  criarConfirmadoPeloCliente,
  oQueSabemosDoCliente,
  pixEmAberto,
  RASCUNHO_VALE_MIN,
} from "./pedido";
import { responder, type Turno } from "./responder";
import { respostaPronta } from "./respostas-prontas";
import { emojiDaCasa, soUmAgradecimento, soUmCumprimento, textoDaSaudacao } from "./saudacao";
import { variantes } from "./telefone";
import { pediuConfirmacaoDoResumo, semPergunta } from "./voltas";



// O atendimento de uma mensagem que chegou pelo WhatsApp do restaurante.
//
// Quem chama é o webhook, depois de conferir a assinatura e de já ter
// respondido 200 para a Kapso. Aqui nada pode derrubar nada: qualquer falha
// vira um "a IA não respondeu" -- e a conversa, em coexistência, já está no
// WhatsApp do dono.
//
// As travas, em ordem:
//
// As três primeiras saem antes de guardar a mensagem do cliente. Não é
// detalhe de ordem: o que elas barram some sem deixar rastro no banco nem
// na gaveta de conversas do painel.
//
// 1. Atendente desligado: não responde e não guarda nada.
// 2. Número da lista do dono (a família, os amigos, os fornecedores).
// 3. Restaurante fechado (fora do horário ou fechado no botão): fica
//    quieta. Com a entrega pausada ele continua aberto, e ela responde.
//    O que sai do celular do dono é registrado mesmo fechado -- ver a
//    trava 4, que depende disso.
// 4. Alguém do restaurante respondeu pelo celular: a IA não se mete na
//    conversa de uma pessoa (duas horas desde a última fala da equipe; ver
//    `equipe.ts`). A exceção é o "sim" a uma pergunta da equipe sobre o
//    pedido conferido: esse cria o pedido, com uma mensagem pronta.
// 5. Muitas respostas da IA para o mesmo cliente em pouco tempo: para. Evita
//    conversa em laço e conta alta por um cliente só.
// 6. A própria IA passou a conversa para uma pessoa (o cliente pediu o
//    dono, um atendente...): conta como se alguém do restaurante tivesse
//    assumido, e ela fica quieta pelo mesmo tempo.
// 7. Mensagem que não é texto (foto, figurinha, vídeo): fica para o dono.
//    Duas exceções, e as duas existem para o cliente não ficar no vácuo:
//    a foto de quem tem Pix em aberto, que é quase sempre o comprovante
//    (ela avisa que recebeu, e quem confere é o restaurante); e o áudio,
//    que ela não ouve e por isso pede por escrito, uma vez por hora
//    naquela conversa. Transcrever está no plano e depende de um serviço
//    à parte -- o modelo recebe texto, não som.

/** pedido entregue há mais que isto: a próxima mensagem começa conversa nova */
const ENTREGUE_RECOMECA_MIN = 2;
/**
 * Teto de respostas da IA por cliente por hora.
 *
 * Eram 15, desde que ela nasceu, e 15 apertava: em 03/12/2026 a conversa
 * da Adrielen montou o pedido #11 inteiro pelo WhatsApp e chegou ao fim
 * da hora com o teto estourado. Conta só o que o modelo escreveu -- aviso
 * automático está fora --, então vinte são vinte respostas pensadas, que
 * já é uma conversa longa de verdade.
 */
const RESPOSTAS_POR_HORA = 20;
/**
 * O mesmo teto, para quem já tem pedido conferido esperando o "sim".
 *
 * O teto comum é um cliente insistente -- ou um pedido comprido. Quem
 * responde um campo por mensagem ("Pagamento", depois "Endereço", depois a
 * rua, depois a referência, depois o bairro) gasta quase todas elas só para
 * montar o pedido, e aí a trava cai justamente no "sim". Em 02/12/2026 isso
 * aconteceu: a décima quinta resposta foi "posso confirmar?", e o pedido
 * inteiro -- R$ 54,00, com endereço e pagamento já anotados -- morreu a uma
 * mensagem da linha de chegada.
 *
 * Com rascunho na mesa a conversa não está em laço: ela está terminando. O
 * teto sobe, mas não some, porque conta alta continua sendo conta alta.
 */
const RESPOSTAS_POR_HORA_FECHANDO = 30;
/** pedido feito há menos que isto também dá a folga de trinta (ver o teto, lá embaixo) */
const PEDIDO_FEITO_FOLGA_H = 6;
/**
 * O mesmo teto para um número da lista de teste.
 *
 * O teto comum dá uma conversa de cliente; num teste de meia hora, acaba
 * antes do meio. Mas sem teto nenhum uma conversa em laço rodaria
 * para sempre, e quem paga a conta é o dono -- então é mais folga, não
 * passe livre.
 */
const RESPOSTAS_POR_HORA_TESTE = 60;
/**
 * Quanto da conversa a IA lê para ter contexto.
 *
 * **Eram 12, e 12 não dá para anotar um pedido.** Conte uma conversa
 * comum: "oi" (1), ela responde (2), o cliente diz o item (3), ela
 * pergunta o tamanho (4), ele responde (5), ela oferece bebida (6), ele
 * responde (7), entrega ou retirada (8), ele responde (9), o endereço
 * (10), ela confere (11), a forma de pagamento (12). O item que ele
 * pediu já saiu da janela antes de o pedido fechar -- e ela pergunta de
 * novo o que ele acabou de dizer, ou pior, monta o pedido sem ele.
 *
 * Aconteceu em 11/11/2026, e o log mostrava sem margem para dúvida: a
 * conversa crescia 1, 3, 5, 7, 9, 11, 12, 12, 12, 12 -- parada no teto
 * enquanto o cliente continuava falando.
 *
 * Quarenta cobre um pedido inteiro com folga, inclusive os que mudam de
 * ideia no meio. O custo é pequeno perto do que já vai em cada chamada:
 * mensagem de WhatsApp tem poucas dezenas de tokens, e o cardápio, que é
 * o grosso do pedido, viaja no bloco em cache.
 *
 * O teto continua existindo, e a pausa abaixo também: conversa de
 * ontem não entra na de hoje.
 */
const HISTORICO = 40;
/** parada maior que isto na conversa e a próxima mensagem começa outra */
const PAUSA_NOVA_CONVERSA_H = 4;
/**
 * O registro interno de que a IA passou a conversa para uma pessoa.
 *
 * É gravado como HUMANO porque é isso que a faz ficar quieta, mas não é
 * fala de ninguém: fica de fora do histórico que vai para o modelo. Dentro
 * dele, a IA lia "[a IA chamou alguém do restaurante]" como se ela mesma
 * tivesse dito, e passava a repetir "já avisei o dono" a cada "oi".
 */
/** o que fica no histórico no lugar de uma imagem: o endereço dela não diz nada à IA */
const MARCA_IMAGEM = "[a IA mandou o QR Code do Pix]";

const TEXTO_MAX = 1500;

/**
 * O que ela responde a um áudio.
 *
 * Ela não ouve: o modelo recebe texto, e transcrever exigiria um serviço
 * à parte -- está no plano, mas não hoje. Até aqui a escolha era ficar
 * calada, porque "não entendi" irrita mais do que o silêncio. Só que para
 * o cliente o silêncio é o restaurante ignorando ele, e num delivery
 * brasileiro áudio é o normal, não a exceção.
 *
 * Diz o que ela não consegue e o que fazer, sem pedir desculpa nem
 * prometer o que não vai cumprir.
 */
const SO_TEXTO = "Oi! Ainda não consigo ouvir áudio 😅 Me escreve o que você precisa que eu te ajudo na hora!";

/**
 * Por quanto tempo o aviso de áudio não se repete naquela conversa.
 *
 * Três áudios seguidos não viram três avisos -- isso seria a irritação
 * que o silêncio evitava. Mas também não é para sempre: quem manda áudio
 * de novo horas depois não lembra do aviso, e merece a resposta outra vez.
 */
const AVISO_AUDIO_MIN = 60;

/** os nomes que o áudio recebe pelo caminho: gravação do WhatsApp é "ptt" */
const EH_AUDIO = new Set(["audio", "voice", "ptt"]);

const COMPROVANTE_MANUAL =
  "Recebi o comprovante! O restaurante vai conferir e confirmar o seu pedido. 😊";
const COMPROVANTE_MERCADO_PAGO =
  "Recebi! Assim que o Pix cair, o restaurante confirma o pedido e eu te aviso. 😊";

/** só os dígitos, e com o 9 do celular tirado, para comparar os dois jeitos */
const semNove = (t: string) => {
  const d = t.replace(/\D/g, "");
  // 55 + DDD + 9 + 8 dígitos: o mesmo número aparece das duas formas por aí
  return d.length === 13 && d.startsWith("55") && d[4] === "9"
    ? d.slice(0, 4) + d.slice(5)
    : d;
};

/** o número está na lista de quem a IA não responde? */
export function estaNaLista(lista: string[], telefone: string) {
  const alvo = semNove(telefone);
  return lista.some((n) => semNove(n) === alvo);
}

/**
 * O pedaço do aviso que o atendimento usa (formato v2 da Kapso).
 *
 * A Z-API e a uazapi falam outro idioma, e por isso o webhook de cada
 * uma traduz para este formato antes de chamar o `atender()` -- assim as
 * travas, o histórico e os pedidos continuam num lugar só, sem saber
 * qual provedor trouxe a mensagem. O que diz quem é quem são os três
 * campos de canal: `phone_number_id` para a Kapso, `zapi_channel_id`
 * para a Z-API e `uazapi_token` para a uazapi. Vem um só.
 */
export type MensagemKapso = {
  phone_number_id?: string;
  /** o canal da Z-API; quando vem, é por ele que a resposta sai */
  zapi_channel_id?: string;
  /** o token da instância na uazapi; mesma ideia, terceiro caminho */
  uazapi_token?: string;
  message?: {
    id?: string;
    type?: string;
    from?: string;
    from_user_id?: string;
    text?: { body?: string };
    kapso?: {
      direction?: string;
      origin?: string;
      /** o histórico cru da Meta; quando a entrega falha, o motivo vem aqui */
      statuses?: { errors?: { code?: number; title?: string; message?: string }[] }[];
    };
  };
  conversation?: { phone_number?: string; business_scoped_user_id?: string };
  /**
   * O nome que a pessoa pôs no perfil do WhatsApp.
   *
   * Serve para não perguntar o nome de quem já o está mostrando. Vem
   * cru, do jeito que ela escreveu: às vezes é "Maria Silva", às vezes
   * é "😎" ou o nome da loja onde trabalha. Quem decide se dá para usar
   * é a IA, com a instrução que vai junto no contexto.
   */
  push_name?: string;
};

export async function atender(evento: MensagemKapso) {
  const onde = ondeAchar(evento);
  const m = evento.message;
  /**
   * Sem canal não há restaurante, e sem restaurante não há resposta.
   *
   * **Esta saída era muda, e é a que mais engana.** Ela acontece antes
   * de qualquer consulta ao banco, então a mensagem morre em poucos
   * milissegundos sem deixar nada escrito -- e no log fica igualzinha a
   * uma conversa normal, com o "chegou em" logo acima e nenhuma
   * resposta depois.
   *
   * Em 11/11/2026 isso custou uma investigação inteira: algumas
   * conversas eram respondidas em quatro segundos e outras sumiam em
   * nove milissegundos, no mesmo número e no mesmo minuto. Nove
   * milissegundos era a pista, porque o banco fica nos Estados Unidos e
   * nenhuma consulta volta nesse tempo -- a mensagem saía daqui, antes
   * de qualquer pergunta.
   */
  if (!onde || !m) {
    console.warn(
      `[ia] aviso sem canal, não atendido · kapso=${evento.phone_number_id ? "sim" : "não"}` +
        ` zapi=${evento.zapi_channel_id ? "sim" : "não"}` +
        ` uazapi=${evento.uazapi_token ? "sim" : "não"} mensagem=${m ? "sim" : "não"}`,
    );
    return;
  }

  // O restaurante é achado pelo canal por onde a mensagem entrou, e é o
  // mesmo canal que responde: misturar os dois seria mandar a resposta de
  // um restaurante pelo WhatsApp de outro.
  const atendente = await db.atendenteIa.findUnique({
    where: onde,
    select: {
      restaurantId: true,
      ativo: true,
      fazPedidos: true,
      ofertas: true,
      tetoDiarioCentavos: true,
      ignorados: true,
      contatosIgnorados: { select: { numero: true, nome: true, avisar: true } },
      semEspera: true,
      phoneNumberId: true,
      zapiChannelId: true,
      uazapiBaseUrl: true,
      uazapiToken: true,
    },
  });
  if (!atendente) return;
  const { restaurantId } = atendente;

  // Por onde responder: o mesmo caminho por onde a mensagem entrou.
  // Daqui para baixo nada mais sabe qual provedor está no meio.
  const canal = canalDo(atendente, evento);
  if (!canal) {
    console.warn(`[ia] restaurante ${restaurantId} sem canal montado, sem resposta`);
    return;
  }

  // Quem está do outro lado. O telefone é o que serve para responder; os
  // avisos novos da Meta podem vir só com o id do usuário.
  const telefone =
    evento.conversation?.phone_number ||
    (m.kapso?.direction === "inbound" ? m.from : null) ||
    null;
  const usuario =
    evento.conversation?.business_scoped_user_id || m.from_user_id || null;
  const contato = telefone ?? usuario;
  if (!contato) return;

  // Desligada: nada é respondido e nada é guardado. A conversa é do
  // restaurante com o cliente dele, e sem a IA no ar não há o que fazer
  // com ela.
  if (!atendente.ativo) return;

  // Número da lista do dono (a família, os amigos): a IA não existe para
  // eles. Nem responde, nem guarda.
  //
  // **Sai anotando.** Esta trava era silenciosa, e silêncio aqui é caro:
  // do lado de fora, número ignorado e sistema quebrado parecem a mesma
  // coisa -- a mensagem chega, nada volta. Em 11/11/2026 levou meia
  // hora de investigação para descobrir que uma conversa sem resposta
  // era simplesmente um número que estava na lista.
  //
  // Só o fim do número, como em todo log deste caminho: serve para
  // reconhecer qual é, não para virar agenda.
  const ignorado = telefone
    ? atendente.contatosIgnorados.find((c) => semNove(c.numero) === semNove(telefone))
    : undefined;
  if (ignorado) {
    console.info(`[ia] número na lista de ignorados, sem resposta · …${telefone!.slice(-4)}`);

    /**
     * Com o aviso ligado, a mensagem vira um chamado de atendente.
     *
     * A padaria escreve, a IA (de propósito) não responde, e até aqui o
     * painel não ficava sabendo de nada: a mensagem só existia no
     * WhatsApp do dono. Quem está no balcão não tem como adivinhar que
     * chegou recado do fornecedor.
     *
     * O chamado leva o nome que o dono cadastrou, e não o número: o
     * aviso precisa dizer QUEM é, senão vira mais um telefone solto na
     * tela. Sem nome cadastrado, o número é o que sobra.
     *
     * A mensagem em si continua não sendo guardada. O que muda é só o
     * aviso de que ela chegou -- a conversa segue inteira no WhatsApp,
     * que é onde ela já acontecia.
     */
    if (ignorado.avisar) {
      const quem = ignorado.nome?.trim();
      await db.iaChamado.create({
        data: {
          restaurantId,
          contato: telefone!,
          nome: quem || null,
          motivo: quem ? `${quem} mandou mensagem no WhatsApp` : "Contato da sua lista mandou mensagem",
        },
      });
    }
    return;
  }

  /**
   * O restaurante está aberto agora?
   *
   * Consulta própria, pequena, em vez de reaproveitar o conhecimento do
   * restaurante: o que ela lê é o status, o modo e os horários, e não o
   * cardápio inteiro.
   */
  async function abertoAgora() {
    const r = await db.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        status: true,
        openMode: true,
        openingHours: { select: { weekday: true, opensAt: true, closesAt: true, closed: true } },
      },
    });
    return Boolean(r && r.status === "ACTIVE" && isOpenNow(r.openMode, r.openingHours));
  }

  let texto = (m.text?.body ?? "").slice(0, TEXTO_MAX).trim();
  const direcao = m.kapso?.direction;

  // ─── saiu do número do restaurante ─────────────────────────────────
  if (direcao === "outbound") {
    // Pelo app do celular é uma pessoa do restaurante: fica registrado, e
    // é isso que faz a IA ficar quieta nos próximos minutos. O que a própria
    // IA mandou pela API também volta como aviso, e esse se ignora.
    if (m.kapso?.origin === "business_app") {
      /**
       * O eco: a mensagem do próprio cliente voltando como se fosse nossa.
       *
       * Em 24/11/2026 a uazapi passou a entregar a mesma mensagem duas
       * vezes -- uma como recebida e, cerca de um minuto depois, a mesma
       * com `fromMe`. Nos logs o par é inconfundível:
       *
       *     00:28:03  chegou em …2838
       *     00:28:21  saiu   em …2838   (mesmo texto)
       *
       * É o WhatsApp migrando para endereço `@lid`: o remetente chega com
       * um identificador que o provedor não reconhece como sendo da
       * instância, e ele erra o lado.
       *
       * **O estrago não é o histórico bonito: é a IA emudecer.** Uma linha
       * HUMANO faz ela calar por 30 minutos naquela conversa -- é a regra
       * de "uma pessoa assumiu". Então o cliente escrevia, o eco chegava, e
       * a próxima mensagem dele ficava sem resposta. Um cliente pediu o
       * valor do Pix e não recebeu nada.
       *
       * O crivo é o texto: se o que "saiu" é igualzinho ao que o mesmo
       * contato mandou há pouco, é eco. Uma pessoa do restaurante não
       * responde copiando ao pé da letra o que o cliente acabou de
       * escrever -- e, se um dia copiar, o preço é um silêncio a menos,
       * não um a mais.
       */
      const ECO_MIN = 5;
      const igual = texto
        ? await db.iaMensagem.findFirst({
            where: {
              restaurantId,
              contato,
              papel: "CLIENTE",
              texto,
              createdAt: { gte: new Date(Date.now() - ECO_MIN * 60_000) },
            },
            select: { id: true },
          })
        : null;
      if (igual) {
        console.info(
          `[ia] eco do provedor descartado (mesma mensagem do cliente voltou como nossa) · …${telefone?.slice(-4) ?? "????"}`,
        );
        return;
      }

      await db.iaMensagem.create({
        data: {
          restaurantId,
          contato,
          papel: "HUMANO",
          texto: texto || "[mídia]",
        },
      });
    }
    return;
  }
  if (direcao !== "inbound") return;

  // Restaurante fechado: sai aqui, antes de guardar.
  //
  // Esta trava já existia, mas lá embaixo -- depois de gravar a mensagem e
  // depois de montar o conhecimento do restaurante, que carrega o cardápio
  // inteiro. Com o restaurante fechado a noite toda, era uma escrita no
  // banco e uma consulta pesada por mensagem que nunca seria respondida:
  // num número que também é o celular do dono, com grupo e divulgação
  // chegando, são centenas por dia. O efeito visível era a gaveta de
  // conversas do painel encher de gente que a IA nunca atendeu -- foi
  // assim que ele notou.
  //
  // **Só no que chega do cliente, e por isso depois do bloco de cima.** O
  // que sai do celular do dono continua sendo registrado mesmo fechado: é
  // esse registro que faz a IA ficar quieta por 30 minutos naquela
  // conversa, e a meia hora atravessa a hora de abrir. Sem isso, ele
  // responderia alguém 17h50 e ela falaria por cima dele às 18h.
  //
  // **Vale para todo mundo, sem exceção.** Chegou a existir aqui uma
  // folga para quem tinha pedido andando -- responder o "obrigado" de
  // quem acabou de receber o "saiu para entrega". Ele preferiu que não:
  // loja fechada é loja fechada, e quem fala fora de hora é o dono.
  if (!(await abertoAgora())) return;

  /**
   * Localização por um canal que ainda não a traduz.
   *
   * O webhook da uazapi transforma o pin num link antes de chegar aqui,
   * e então ele entra como texto comum. Pela Kapso e pela Z-API o aviso
   * chega cru: tipo `location` e nada escrito. Isso caía no `return` mudo
   * do bloco de mídia, e mudez foi o que obrigou o atendente a entrar na
   * conversa no primeiro fim de semana da Lia.
   *
   * Sem coordenadas não há mapa para ler, mas há o que responder: que o
   * cliente mandou a localização e que ela precisa do endereço escrito.
   */
  const ehLocalizacao = (m.type ?? "").toLowerCase().includes("location");
  if (ehLocalizacao && !texto) texto = MARCA_LOCALIZACAO;

  /**
   * O mapa, lido antes de a mensagem ser gravada.
   *
   * **Antes de gravar, e não na hora de responder**, porque o que fica
   * escrito aqui é o que a IA relê em cada mensagem seguinte. Se a
   * tradução acontecesse só de passagem, o endereço que o mapa deu
   * sumiria do histórico no turno seguinte -- e ela pediria de novo o que
   * o cliente já havia respondido.
   *
   * Depois das travas de cima, de propósito: restaurante fechado e
   * mensagem repetida saem antes, e não gastam uma ida ao Google nem ao
   * OpenStreetMap.
   *
   * Em texto comum isto custa uma expressão regular e nada mais: só quem
   * mandou link de mapa chega a sair para a rede.
   */
  if (texto) {
    const mapa = await lerMapa({ texto, ehPin: ehLocalizacao });
    if (mapa) texto = mapaEmTexto(mapa, ehLocalizacao, texto);
  }

  // ─── o cliente escreveu ────────────────────────────────────────────
  const recebida = await db.iaMensagem.create({
    data: {
      restaurantId,
      contato,
      papel: "CLIENTE",
      texto: texto || `[${m.type ?? "mídia"}]`,
    },
    select: { createdAt: true },
  });

  const agora = Date.now();
  // Número de teste: o dono está conversando dos dois lados de propósito,
  // e o freio só atrapalharia.
  const eTeste = telefone ? estaNaLista(atendente.semEspera, telefone) : false;
  // Fechar e abrir a loja no botão também desfaz o silêncio. Sem isto,
  // quem fechou e reabriu (outro expediente, ou um teste) continuava sem
  // resposta até completar a meia hora do último chamado -- em 15/11/2026
  // ele fechou, abriu, mandou "oi" e ela não respondeu.
  //
  // E o pedido entregue fecha o assunto: passados ENTREGUE_RECOMECA_MIN
  // minutos de o restaurante marcar como entregue, quem escrever de novo é
  // atendido como se fosse a primeira vez, com a boas-vindas -- pedido dele
  // de 15/11/2026. Os dois minutos deixam o "obrigado, chegou" de quem
  // acabou de receber cair na mesma conversa.
  const [ultimaTroca, entregue] = await Promise.all([
    db.auditLog.findFirst({
      where: { restaurantId, action: "restaurant.open_mode" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    telefone
      ? db.orderStatusEvent.findFirst({
          where: { status: "COMPLETED", order: { restaurantId, customerWhatsapp: { in: variantes(telefone) } } },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        })
      : null,
  ]);
  const fimDaEntrega = entregue ? entregue.createdAt.getTime() + ENTREGUE_RECOMECA_MIN * 60_000 : 0;
  /** a partir de quando a conversa recomeça: loja reaberta ou pedido entregue */
  const recomeco = Math.max(ultimaTroca?.createdAt.getTime() ?? 0, fimDaEntrega <= agora ? fimDaEntrega : 0);
  // Quem do restaurante falou nas últimas horas: decide se ela fica quieta
  // (ver `equipe.ts`). A resposta só vem lá embaixo, depois de montadas as
  // funções de mandar e de chamar, que o silêncio também usa.
  const falasDaEquipe = eTeste
    ? []
    : await db.iaMensagem.findMany({
        where: {
          restaurantId,
          contato,
          papel: "HUMANO",
          createdAt: { gte: new Date(Math.max(agora - EQUIPE_ASSUMIU_H * 60 * 60_000, recomeco)) },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { texto: true, createdAt: true },
      });
  const silencio = silencioDaEquipe(falasDaEquipe, agora, recomeco);

  /** manda pelo canal por onde a conversa chegou e guarda no histórico */
  /**
   * `automatica` diz que o texto saiu pronto, sem a IA pensar.
   *
   * Vai para o histórico junto com a mensagem, e é o que a gaveta de
   * conversas do painel usa para não listar quem só mandou "oi" e recebeu
   * o link. Marcar na hora de gravar, e não adivinhar depois pelo texto:
   * a saudação carrega o nome e o link do restaurante, que mudam, e um
   * ano de histórico antigo deixaria de bater no dia em que mudassem.
   */
  const enviar = async (saida: Saida, automatica = false) => {
    if (typeof saida !== "string") {
      // Canal que não manda imagem não é falha: pela Kapso o cliente
      // continua recebendo o código copia e cola do Pix, que resolve
      // sozinho -- melhor do que deixar de responder.
      let foi = false;
      try {
        foi = await enviarImagemPeloCanal(canal, { telefone, url: saida.imagem });
      } catch (erro) {
        // Imagem que não sobe não pode derrubar o Pix: o código de texto
        // vem logo atrás e é ele que o cliente precisa.
        console.error("[ia] falha ao mandar a imagem:", erro);
        return true;
      }
      if (!foi) return true;
      await db.iaMensagem.create({ data: { restaurantId, contato, papel: "IA", texto: MARCA_IMAGEM, automatica } });
      return true;
    }
    const texto = saida;
    const foi = await enviarTextoPeloCanal(canal, { telefone, usuario, texto });
    if (!foi) return false;
    await db.iaMensagem.create({ data: { restaurantId, contato, papel: "IA", texto, automatica } });
    return true;
  };

  /**
   * Registra que uma pessoa assumiu: cala a IA e chama quem atende.
   *
   * Dois avisos, de propósito, porque falham por motivos diferentes. O
   * push chega em quem está longe da tela -- e só se o aparelho tiver
   * autorizado, o que falha calado. O `IaChamado` é o que o painel
   * aberto no balcão mostra no canto, do mesmo jeito que mostra pedido
   * novo e recado do chat: lá, quem está olhando a tela vê sem depender
   * de permissão nenhuma.
   */
  const passarParaUmaPessoa = async (motivo?: string | null) => {
    await db.iaMensagem.create({ data: { restaurantId, contato, papel: "HUMANO", texto: MARCA_CHAMOU } });

    await db.iaChamado
      .create({
        data: {
          restaurantId,
          contato: telefone ?? contato,
          // o nome do perfil do WhatsApp: pode ser "😎" ou o nome de uma
          // loja, e tudo bem -- isto vai para um aviso na tela, nao para
          // a comanda. Quem le reconhece quem esta chamando.
          nome: evento.push_name?.trim() || null,
          motivo: motivo?.trim() || "pediu para falar com uma pessoa",
        },
      })
      .catch((erro) => console.error("[ia] falha ao registrar o chamado:", erro));

    await avisarClienteChamou({
      restaurantId,
      quem: evento.push_name?.trim() || (telefone ? formatPhone(telefone) : "Um cliente"),
      contato: telefone ?? undefined,
    }).catch((erro) => console.error("[ia] falha ao avisar o dono:", erro));
  };

  /**
   * Mídia, ou qualquer coisa que não seja texto escrito.
   *
   * Calculado aqui porque o silêncio e o teto, logo abaixo, precisam saber: quem manda
   * uma foto não está esperando a IA responder, e o bloco de mídia lá
   * embaixo já sabe o que fazer com ela.
   */
  const ehMidia = !ehLocalizacao && (m.type !== "text" || !texto);

  if (silencio.quieta) {
    if (silencio.motivo === "equipe") {
      /**
       * O "sim" a uma pergunta da equipe, com o pedido conferido na mesa.
       *
       * A equipe perguntou "Confirma o pedido?" e o cliente disse "Sim".
       * Ela não cria pedido pelo painel no meio de uma conversa da Lia --
       * está esperando o sim virar pedido, como viraria se a pergunta
       * fosse da Lia. Então vira: o mesmo `criar_pedido`, com as mesmas
       * travas (resumo de menos de 30 minutos, sem pedido gêmeo), e uma
       * mensagem pronta com o número. A Lia não conversa.
       */
      const ultima = silencio.ultima;
      if (
        atendente.fazPedidos &&
        telefone &&
        !ehMidia &&
        ehSimCurto(texto) &&
        equipePediuConfirmacao(ultima.texto)
      ) {
        const rascunho = await db.iaRascunho.findUnique({
          where: { restaurantId_contato: { restaurantId, contato } },
          select: { createdAt: true },
        });
        // a pergunta da equipe veio depois do resumo: é sobre ele
        if (rascunho && rascunho.createdAt <= ultima.createdAt) {
          const conhecido = await db.restaurant.findUnique({ where: { id: restaurantId }, select: { slug: true } });
          const criado = conhecido
            ? await criarConfirmadoPelaEquipe({ restaurantId, slug: conhecido.slug, contato, telefone })
            : null;
          if (criado) {
            for (const msg of criado.mensagens) {
              await enviar("imagem" in msg ? { imagem: msg.imagem } : msg.texto, true);
            }
            console.info(`[ia] sim dado à equipe: pedido #${criado.numero} criado`);
            return;
          }
        }
      }

      /**
       * A equipe assumiu e sumiu há um tempo: avisa que o cliente escreveu.
       *
       * Antes ela voltava a falar depois de 30 minutos, por cima de quem
       * tinha assumido. Agora fica quieta por mais tempo -- e o custo disso
       * seria o cliente sem resposta se a equipe se distraiu. Então a
       * mensagem dele vira um chamado no painel, um a cada meia hora.
       */
      if (agora - ultima.createdAt.getTime() > EQUIPE_LEMBRA_MIN * 60_000 && !soUmAgradecimento(texto)) {
        const jaChamou = await db.iaChamado.count({
          where: {
            restaurantId,
            contato: telefone ?? contato,
            createdAt: { gte: new Date(agora - EQUIPE_LEMBRA_MIN * 60_000) },
          },
        });
        if (jaChamou === 0) {
          await db.iaChamado
            .create({
              data: {
                restaurantId,
                contato: telefone ?? contato,
                nome: evento.push_name?.trim() || null,
                motivo: "escreveu de novo numa conversa que vocês assumiram",
              },
            })
            .catch((erro) => console.error("[ia] falha ao registrar o chamado:", erro));
          await avisarClienteChamou({
            restaurantId,
            quem: evento.push_name?.trim() || (telefone ? formatPhone(telefone) : "Um cliente"),
            contato: telefone ?? undefined,
          }).catch((erro) => console.error("[ia] falha ao avisar o dono:", erro));
        }
      }
    }
    return;
  }


  // O teto de respostas para um cliente só.
  //
  // Existe contra conversa em laço e conta alta, e continua existindo. O
  // que mudou é o que acontece ao bater nele: antes a IA simplesmente
  // emudecia, e nem o cliente nem o dono ficavam sabendo. Agora ela chama
  // alguém pelo painel -- que é o que uma pessoa cansada faria, em vez de
  // desligar o telefone na cara. Desde 22/12/2026 sem avisar o cliente:
  // quem assumir fala com ele (ver `chamado.ts`).
  //
  // **Mas só por mensagem que pede resposta.** Chamar alguém é tirar
  // gente da chapa, e isso nunca se faz por uma mensagem que, com teto
  // ou sem teto, não ia ser respondida: a foto do comprovante e o
  // "obrigada" do fim. Em 03/12/2026 a Adrielen fechou o pedido #11 pela
  // conversa -- 27 turnos, as respostas da hora gastas --, pagou, e
  // mandou a foto do comprovante. A foto bateu no teto e o restaurante
  // foi chamado para uma conversa que já tinha acabado.
  const teto = eTeste ? RESPOSTAS_POR_HORA_TESTE : RESPOSTAS_POR_HORA;
  const respostasNaHora = await db.iaMensagem.count({
    where: {
      restaurantId,
      contato,
      papel: "IA",
      // Só o que o modelo escreveu pensando.
      //
      // Aviso automático não é resposta: "pagamento confirmado", "pedido
      // em preparo", "saiu para entrega", a boas-vindas, o recado de que
      // ela não ouve áudio. Nenhum deles custa uma chamada do modelo nem
      // tem como entrar em laço -- cada um já sai uma vez só, pela sua
      // própria trava -- e contá-los era gastar o teto com o que o teto
      // não existe para conter. Quem recebia mais avisos era justamente
      // quem tinha pedido: no #11 da Adrielen, em 03/12/2026, três
      // avisos do pedido entraram na conta das 15.
      automatica: false,
      createdAt: { gte: new Date(agora - 60 * 60_000) },
    },
  });
  if (respostasNaHora >= teto && !ehMidia) {
    // Despedida depois do teto não vira chamado nem resposta: quem
    // agradece encerrou, e gastar uma chamada do modelo para dizer "por
    // nada" é justamente o que o teto existe para evitar.
    if (soUmAgradecimento(texto)) {
      console.info(`[ia] teto de ${teto} atingido numa despedida: nada a responder`);
      return;
    }

    /**
     * Antes de passar para uma pessoa: tem pedido conferido na mesa?
     *
     * A consulta só roda aqui dentro, depois de o teto ter batido, que é
     * raro. Perguntar o rascunho a cada mensagem seria uma ida ao banco
     * por mensagem, e é esse tipo de pergunta de dez em dez segundos que
     * já comeu 80% da franquia da Neon em 30/11/2026.
     *
     * O prazo é o mesmo que o `criar_pedido` usa para aceitar o "sim":
     * rascunho vencido não segura mais nada, nem lá nem aqui.
     */
    const fechandoPedido =
      atendente.fazPedidos &&
      respostasNaHora < RESPOSTAS_POR_HORA_FECHANDO &&
      (await db.iaRascunho.count({
        where: { restaurantId, contato, createdAt: { gte: new Date(agora - RASCUNHO_VALE_MIN * 60_000) } },
      })) > 0;

    /**
     * Ou já tem pedido feito hoje: a conversa terminou, não está em laço.
     *
     * Em 22/12/2026 a Darly fechou o #16 com a Lia, pagou, e doze minutos
     * depois mandou mais uma mensagem -- a vigésima primeira da hora. A
     * Lia passou a conversa para a equipe só porque a conta estava cheia,
     * com o pedido em preparo e nada para ninguém resolver. Mesma folga do
     * rascunho: trinta, e não sem fim.
     */
    const pedidoFeito =
      !fechandoPedido &&
      telefone != null &&
      respostasNaHora < RESPOSTAS_POR_HORA_FECHANDO &&
      (await db.order.count({
        where: {
          restaurantId,
          customerWhatsapp: { in: variantes(telefone) },
          status: { not: "CANCELED" },
          createdAt: { gte: new Date(agora - PEDIDO_FEITO_FOLGA_H * 60 * 60_000) },
        },
      })) > 0;

    if (fechandoPedido) {
      console.info(`[ia] teto de ${teto} passado: pedido conferido esperando o "sim" no restaurante ${restaurantId}`);
    } else if (pedidoFeito) {
      console.info(`[ia] teto de ${teto} passado: cliente com pedido feito hoje no restaurante ${restaurantId}`);
    } else {
      console.warn(`[ia] teto de ${teto} respostas por hora atingido no restaurante ${restaurantId}`);
      try {
        await enviar(sortearFrase(), true);
        await passarParaUmaPessoa("muitas mensagens seguidas: a IA passou a conversa");
      } catch (erro) {
        console.error("[ia] falha ao passar para uma pessoa:", erro);
      }
      return;
    }
  }

  /**
   * Chegou outra mensagem do cliente depois desta?
   *
   * Quem escreve no WhatsApp escreve em rajada: o endereço numa mensagem e
   * "anoto aí?" na seguinte. Cada uma entra aqui por conta própria, e as
   * duas pensam ao mesmo tempo -- a que terminar primeiro responde lendo
   * metade da conversa, e o cliente vê a pergunta que ele acabou de
   * responder.
   *
   * Então quem foi ultrapassado sai de cena. A última sempre lê tudo o que
   * veio antes, porque só começa depois de todas estarem gravadas.
   */
  const ultrapassada = async () =>
    (await db.iaMensagem.count({
      where: { restaurantId, contato, papel: "CLIENTE", createdAt: { gt: recebida.createdAt } },
    })) > 0;

  if (await ultrapassada()) return;

  // Uns segundos para o cliente terminar de escrever (ver `espera.ts`).
  const espera = esperaAntesDeResponder(texto, ehMidia);
  if (espera > 0) {
    await new Promise((r) => setTimeout(r, espera));
    if (await ultrapassada()) return;
  }

  const conhecimento = await conhecimentoDoRestaurante(restaurantId, {
    comIds: atendente.fazPedidos,
  });
  // Fechado já foi conferido lá em cima, antes de guardar a mensagem.
  // Aqui fica como segunda guarda, e ela não é à toa: entre uma conferida
  // e outra a IA pensa alguns segundos, e o restaurante pode ter fechado
  // no meio -- no botão ou no horário.
  if (!conhecimento || !conhecimento.aberto) return;

  /** manda e registra; só se ninguém do restaurante entrou na conversa enquanto isso */
  const mandar = async (mensagens: Saida[], automatica = false) => {
    // Enquanto a IA pensava, alguém do restaurante pode ter respondido pelo
    // celular. Aí a resposta dela chega atrasada e atravessa a pessoa: melhor
    // não mandar.
    const humanoNoMeio = eTeste
      ? 0
      : await db.iaMensagem.count({
          where: {
            restaurantId,
            contato,
            papel: "HUMANO",
            createdAt: { gte: recebida.createdAt },
          },
        });
    if (humanoNoMeio > 0) return false;
    // e o cliente pode ter escrito de novo enquanto ela pensava: a
    // mensagem dela chegaria atrasada, respondendo o que já ficou para trás
    if (await ultrapassada()) return false;
    for (const msg of mensagens) if (!(await enviar(msg, automatica))) return false;
    return true;
  };

  if (ehMidia) {
    // Áudio: ela diz que não ouve, e pede por escrito.
    //
    // Vale mesmo quando ela só tira dúvidas (sem anotar pedido): quem
    // mandou áudio está esperando resposta de qualquer jeito.
    if (m.type && EH_AUDIO.has(m.type)) {
      const jaPediu = await db.iaMensagem.count({
        where: {
          restaurantId,
          contato,
          papel: "IA",
          texto: SO_TEXTO,
          createdAt: { gte: new Date(agora - AVISO_AUDIO_MIN * 60_000) },
        },
      });
      if (jaPediu === 0) await mandar([SO_TEXTO], true);
      return;
    }

    // Foto ou PDF de quem tem Pix em aberto: é o comprovante. A IA só
    // avisa que chegou -- quem confere é o restaurante (ou o Mercado Pago),
    // e o arquivo já está no WhatsApp do dono.
    if (
      !atendente.fazPedidos ||
      !telefone ||
      (m.type !== "image" && m.type !== "document")
    )
      return;
    const pedido = await pixEmAberto(restaurantId, telefone);
    if (!pedido) return;
    const aviso =
      pedido.origin === "FULL_DELIVERY"
        ? COMPROVANTE_MERCADO_PAGO
        : COMPROVANTE_MANUAL;
    // uma vez só: três fotos seguidas não viram três avisos
    const jaAvisou = await db.iaMensagem.count({
      where: {
        restaurantId,
        contato,
        papel: "IA",
        texto: aviso,
        createdAt: { gte: new Date(agora - 30 * 60_000) },
      },
    });
    if (jaAvisou === 0) await mandar([aviso], true);
    return;
  }

  const recentes = await db.iaMensagem.findMany({
    where: {
      restaurantId,
      contato,
      // Cada expediente é uma conversa nova.
      //
      // Fechou e abriu de novo, é outro dia de trabalho: quem manda "oi" na
      // noite seguinte não quer continuar de onde parou. Sem este corte, a
      // IA lia a véspera inteira e repetia o que tinha dito lá -- "o vini
      // já foi avisado" a cada mensagem nova, um dia depois do chamado.
      createdAt: { gte: new Date(Math.max(agora - 24 * 60 * 60_000, conhecimento.inicioDoTurno.getTime(), recomeco)) },
      texto: { not: MARCA_CHAMOU },
    },
    orderBy: { createdAt: "desc" },
    take: HISTORICO,
    select: { papel: true, texto: true, createdAt: true, automatica: true },
  });
  recentes.reverse();

  // Dentro do mesmo expediente, uma parada longa também recomeça a
  // conversa: vale para quem fecha e abre no botão, que não mexe no horário
  // cadastrado, e para o restaurante sem horário nenhum.
  let comeco = 0;
  for (let i = 1; i < recentes.length; i++) {
    const salto = recentes[i].createdAt.getTime() - recentes[i - 1].createdAt.getTime();
    if (salto > PAUSA_NOVA_CONVERSA_H * 60 * 60_000) comeco = i;
  }

  // Mensagens seguidas do mesmo lado viram um bloco só.
  //
  // Quem escreve no WhatsApp quebra a frase em várias mensagens: o
  // endereço numa, "anoto aí?" na outra. Entregues como turnos separados,
  // a IA lia a última e respondia pedindo o que já estava na anterior.
  // Juntas, é uma fala só -- que é como a pessoa a escreveu.
  const lidas = recentes.slice(comeco);

  // A resposta de uma mensagem anterior pode ter sido gravada depois desta
  // (ver `ordem.ts`). Sem o ajuste, a conversa terminava na fala da Lia e a
  // Anthropic recusava o pedido.
  const atraso = reordenarAtrasadas(lidas);
  if (atraso.tipo === "humano") return;
  if (atraso.tipo === "atrasada" && (soUmCumprimento(texto) || soUmAgradecimento(texto))) {
    // "Oii" e "Boa noite" juntos: a saudação que já foi responde os dois
    console.info("[ia] cumprimento já respondido pela mensagem anterior: não respondeu");
    return;
  }

  const conversa = emTurnos(lidas);

  // sem o conteúdo da conversa: só o tamanho, que é o que diz se ela está
  // lendo a mensagem inteira ou só o fim dela
  console.info(
    `[ia] vai responder com ${conversa.length} turnos (${recentes.length} mensagens, ${conversa.at(-1)?.texto.length ?? 0} letras na última)`,
  );

  // Só quando ela anota pedido: num atendente que só tira dúvidas, o
  // endereço do cliente não serve para nada e não tem por que estar no
  // contexto.
  const doBanco = atendente.fazPedidos ? await oQueSabemosDoCliente(restaurantId, telefone) : null;

  /**
   * O nome do perfil do WhatsApp, e o que fazer com ele.
   *
   * Perguntar o nome de quem está com o nome escrito no perfil é a
   * pergunta mais boba que ela faz -- o WhatsApp mostra "Maria Silva" e
   * ela pergunta "qual é o seu nome?".
   *
   * Mas o campo é livre, e o que vem nem sempre é nome de gente: "😎",
   * "Zap Lanches", "Eu mesmo", um telefone. Usar cego poria "😎" na
   * comanda, e a moto sairia com isso escrito.
   *
   * Quem decide é a IA, e não uma regra aqui: distinguir "Maria Silva"
   * de "MMP seller" é exatamente o que ela faz bem, e qualquer regra
   * que eu escrevesse erraria nos nomes compostos, nos apelidos de
   * verdade e em quem se chama Hadassa Van-Dúnem.
   */
  const doPerfil = atendente.fazPedidos && evento.push_name
    ? `No perfil do WhatsApp dele está escrito: "${evento.push_name}".\n` +
      "Se isso parece o nome de uma pessoa, é o nome dele: use nos pedidos e NÃO pergunte o nome." +
      " Se parece outra coisa — um emoji, o nome de uma loja, um apelido de internet, um número —," +
      " pergunte se pode anotar o pedido com esse nome mesmo ou se ele prefere outro, e use o que ele responder." +
      " Em qualquer caso, nunca pergunte o nome duas vezes na mesma conversa."
    : null;

  const cliente = [doBanco, doPerfil].filter(Boolean).join("\n\n") || null;

  /**
   * O "oi" que não precisa de IA.
   *
   * Só quando é a primeira fala da conversa e ela é um cumprimento e
   * nada mais. Da segunda em diante a IA assume, porque aí já existe
   * assunto -- e assunto é o trabalho dela.
   *
   * Isso é metade da conta do mês num restaurante onde a maioria só
   * pede o link. Ver `saudacao.ts`.
   */
  if (conversa.length === 1 && conversa[0].papel === "cliente" && soUmCumprimento(conversa[0].texto)) {
    const mandouSaudacao = await mandar([
      textoDaSaudacao({
        nome: conhecimento.nome,
        link: conhecimento.link,
        emoji: emojiDaCasa(conhecimento.fixo),
      }),
    ], true);
    if (mandouSaudacao) console.info("[ia] saudação respondida sem IA");
    return;
  }

  /**
   * "Tá aberto?", "qual o horário?", "manda o cardápio": sem IA.
   *
   * Pedido dele em 20/12/2026, para gastar menos crédito. Só no começo da
   * conversa, ou quando a última fala dela foi texto pronto e não há resumo
   * esperando o "sim": no meio de um pedido quem responde é ela, porque
   * mandar o link ali desviaria o cliente do que já estava anotado.
   */
  const ultimaFalaDaIa = [...lidas].reverse().find((r) => r.papel === "IA");
  const ultimoTurno = conversa.at(-1);
  if (ultimoTurno?.papel === "cliente" && (!ultimaFalaDaIa || ultimaFalaDaIa.automatica)) {
    const pronta = respostaPronta(ultimoTurno.texto, {
      aberto: conhecimento.aberto,
      turno: conhecimento.turno,
      link: conhecimento.link,
      fazPedidos: atendente.fazPedidos,
    });
    const temResumo =
      pronta !== null &&
      (await db.iaRascunho.count({
        where: { restaurantId, contato, createdAt: { gte: new Date(agora - RASCUNHO_VALE_MIN * 60_000) } },
      })) > 0;
    if (pronta && !temResumo) {
      if (await mandar([pronta], true)) console.info("[ia] pergunta de horário/cardápio respondida sem IA");
      return;
    }
  }

  /**
   * O "sim" claro ao resumo que ela mostrou: vira pedido sem a IA pensar.
   *
   * Pedido dele em 20/12/2026, para gastar menos crédito (ver `voltas.ts`).
   * Vale só quando a última fala dela pediu a confirmação do resumo (a frase
   * fixa do `conferir_pedido`, ou o lembrete), o resumo guardado é anterior a
   * essa fala e o cliente respondeu com um sim curto, sem mudar nada. As
   * travas são as do `criar_pedido`; se alguma recusar, a IA responde como
   * antes. A mensagem que sai é a mesma "Pedido #N anotado..." de sempre.
   */
  if (
    atendente.fazPedidos &&
    telefone &&
    !ehMidia &&
    ultimoTurno?.papel === "cliente" &&
    ehSimCurto(ultimoTurno.texto) &&
    ultimaFalaDaIa &&
    (pediuConfirmacaoDoResumo(ultimaFalaDaIa.texto) || LEMBRETES.includes(ultimaFalaDaIa.texto))
  ) {
    const rascunho = await db.iaRascunho.findUnique({
      where: { restaurantId_contato: { restaurantId, contato } },
      select: { createdAt: true },
    });
    // o resumo é o que ela mostrou, e o cliente não escreveu de novo enquanto isso
    if (rascunho && rascunho.createdAt <= ultimaFalaDaIa.createdAt && !(await ultrapassada())) {
      const criado = await criarConfirmadoPeloCliente({ restaurantId, slug: conhecimento.slug, contato, telefone });
      if (criado) {
        for (const msg of criado.mensagens) {
          await enviar("imagem" in msg ? { imagem: msg.imagem } : msg.texto, true);
        }
        console.info(`[ia] sim ao resumo: pedido #${criado.numero} criado sem IA`);
        return;
      }
    }
  }

  /**
   * O "Ok, obrigado" que não precisa de resposta nenhuma.
   *
   * O caso que ele viu em 02/12/2026: a cliente mandou "Olá, boa noite",
   * recebeu a saudação com o link, fez o pedido pelo cardápio, recebeu o
   * aviso de "pedido confirmado" e respondeu "Ok". A IA pensou -- e pagou
   * -- para dizer "Por nada! Qualquer coisa é só chamar". Ninguém tinha
   * perguntado nada, e a Lia não tinha atendido ninguém: as duas falas
   * dela eram texto pronto.
   *
   * As duas condições têm de valer juntas, e é a segunda que dá segurança:
   * **a última coisa que a IA mandou foi texto pronto.** Se a última fala
   * dela foi uma pergunta de verdade -- "meia ou inteira?", "posso
   * confirmar o pedido?" --, um "ok" é resposta, e às vezes é o **sim** que
   * fecha o pedido. Calar ali custaria o pedido inteiro, que é muito mais
   * caro que uma chamada do modelo.
   *
   * Silêncio, e não um "de nada" pronto: o cliente encerrou a conversa, e
   * mandar mais uma mensagem depois do ponto final é a Lia querendo a
   * última palavra. Se ele voltar a falar, ela volta a responder.
   */
  const ultimaDaIa = [...recentes].reverse().find((r) => r.papel === "IA");
  if (ultimaDaIa && conversa.at(-1)?.papel === "cliente" && soUmAgradecimento(texto)) {
    /**
     * Duas portas para o silêncio, e a segunda foi aprendida na conversa
     * do Francinaldo, em 02/12/2026.
     *
     * A primeira: **a última fala dela foi texto pronto.** Nada está
     * pendente, porque modelo preenchido não pergunta nada.
     *
     * A segunda: **ela não terminou com pergunta e não há pedido conferido
     * esperando o "sim".** Lá o pedido #6 já tinha saído para entrega e a
     * conversa foi "Ok" / "Bom apetite!" / "Obrigado" / "Por nada!" /
     * "Blz" -- duas chamadas do modelo para dizer nada, e na terceira ela
     * chamou uma pessoa, porque com pedido fechado o prompt manda chamar.
     * Um chamado falso no painel, por um "Blz".
     *
     * Sem a segunda porta, o silêncio pararia no primeiro "Ok" e o resto
     * da escada aconteceria igual.
     *
     * As duas guardas são o que protege o caso caro: "Posso confirmar o
     * pedido?" termina em "?", e "ok" ali é o **sim** que fecha o pedido.
     * Calar valeria o pedido inteiro, que custa muito mais que a chamada
     * que se quer economizar.
     */
    const elaPerguntou = ultimaDaIa.texto.trimEnd().endsWith("?");
    const esperandoOSim =
      !ultimaDaIa.automatica &&
      !elaPerguntou &&
      (await db.iaRascunho.count({
        where: { restaurantId, contato, createdAt: { gte: new Date(agora - RASCUNHO_VALE_MIN * 60_000) } },
      })) > 0;

    // o lembrete do resumo é texto pronto, mas pergunta: um "ok" ali é o sim
    const foiLembrete = LEMBRETES.includes(ultimaDaIa.texto);
    if (!foiLembrete && (ultimaDaIa.automatica || (!elaPerguntou && !esperandoOSim))) {
      console.info("[ia] despedida sem pergunta aberta: não respondeu");
      return;
    }
  }

  /**
   * O teto de gasto do dia, quando o admin definiu um (ver `gasto-regras.ts`).
   *
   * Passou do teto, ela manda só o link do cardápio, uma vez por hora na
   * conversa. Quem já estava sendo atendido (ela respondeu pensando nos
   * últimos 30 minutos) termina normal, para ninguém ficar com o pedido
   * pela metade. Saudação e respostas prontas já saíram lá em cima: não
   * gastam nada.
   */
  if (atendente.tetoDiarioCentavos != null && (await tetoEstourado(restaurantId, atendente.tetoDiarioCentavos))) {
    const noMeio =
      (await db.iaMensagem.count({
        where: { restaurantId, contato, papel: "IA", automatica: false, createdAt: { gte: new Date(agora - 30 * 60_000) } },
      })) > 0;
    if (!noMeio) {
      const aviso = textoDoTeto(conhecimento.link);
      const jaMandou =
        (await db.iaMensagem.count({
          where: { restaurantId, contato, papel: "IA", texto: aviso, createdAt: { gte: new Date(agora - 60 * 60_000) } },
        })) > 0;
      if (!jaMandou) await mandar([aviso], true);
      console.info("[ia] teto do dia atingido: só o link do cardápio");
      return;
    }
  }

  /**
   * Depois do pedido enviado, ela lê só o que veio depois dele.
   *
   * Pedido dele em 20/12/2026, para gastar menos crédito (ver
   * `historico.ts`). O que foi pedido vai numa linha, e o endereço continua
   * vindo do último pedido de entrega.
   */
  const pedidoEnviado =
    atendente.fazPedidos && telefone && lidas.length > 0
      ? await db.order.findFirst({
          where: {
            restaurantId,
            customerWhatsapp: { in: variantes(telefone) },
            createdAt: { gte: lidas[0].createdAt },
          },
          orderBy: { createdAt: "desc" },
          select: {
            number: true,
            createdAt: true,
            totalCents: true,
            type: true,
            status: true,
            items: { select: { quantity: true, productName: true, optionsText: true } },
          },
        })
      : null;
  const recorte = depoisDoPedido(lidas, pedidoEnviado?.createdAt ?? null);
  const paraIa = recorte === lidas ? conversa : emTurnos(recorte);
  const contexto =
    pedidoEnviado && recorte !== lidas
      ? [cliente, linhaDoPedidoEnviado({ ...pedidoEnviado, status: orderStatusLabel[pedidoEnviado.status] })]
          .filter(Boolean)
          .join("\n\n")
      : cliente;
  if (paraIa !== conversa) {
    console.info(`[ia] depois do pedido #${pedidoEnviado?.number}: lê ${paraIa.length} de ${conversa.length} turnos`);
  }

  /**
   * Na última hora antes de fechar, guarda as regras por cinco minutos, e
   * não por uma hora, se o guardado já venceu (ver `cache-regras.ts`).
   * Pedido dele em 20/12/2026.
   */
  const falta = conhecimento.turno ? minutosParaFechar(conhecimento.turno, new Date(agora)) : null;
  const guardarPor =
    falta != null && falta <= 60
      ? tempoDoCache({
          agora: new Date(agora),
          fechaEm: new Date(agora + falta * 60_000),
          respostas: (
            await db.iaMensagem.findMany({
              where: { restaurantId, papel: "IA", automatica: false, createdAt: { gte: new Date(agora - 3 * 60 * 60_000) } },
              select: { createdAt: true },
            })
          ).map((r) => r.createdAt),
        })
      : "1h";
  if (guardarPor === "5m") console.info("[ia] última hora antes de fechar: guarda as regras só por 5 minutos");

  const resposta = await responder({
    conhecimento,
    conversa: paraIa,
    cliente: contexto,
    // com a oferta ligada ela pode querer sugerir algo junto do resumo: aí a volta fica
    resumoDireto: !atendente.ofertas && paraIa.at(-1)?.papel === "cliente" && semPergunta(paraIa.at(-1)!.texto),
    guardarPor,
    pedidos: atendente.fazPedidos
      ? { restaurantId, slug: conhecimento.slug, contato, telefone, codigos: conhecimento.codigos, nomeDoPerfil: evento.push_name }
      : undefined,
    oferece: atendente.ofertas,
  });
  if (!resposta) return;

  // A ordem importa: a explicação, depois o QR, depois o código. Quem lê
  // de cima para baixo encontra o quadradinho já sabendo o que é, e o
  // código fica por último, que é o que se copia com um toque longo.
  //
  // Quando ela só chamou uma pessoa, vai só a frase curta que ela
  // escolheu (ver `chamado.ts`), e o `mandar` ainda confere se alguém da equipe já
  // respondeu ou se o cliente escreveu de novo enquanto ela pensava.
  const mandou = await mandar(mensagensAoCliente(resposta));

  // o registro de "humano" é o que faz a IA ficar quieta daqui em diante
  if (mandou && resposta.chamouPessoa) await passarParaUmaPessoa(resposta.motivoDaChamada);

  await registrarGasto(restaurantId, resposta.modelo, resposta.tokens);

  // só números, para acompanhar o custo: nada do conteúdo da conversa
  console.info(
    `[ia] respondeu (${resposta.modelo}): ${resposta.tokens.entrada} entrada, ${resposta.tokens.cache} do cache, ${resposta.tokens.saida} saída${resposta.tokens.escrito ? `, ${resposta.tokens.escrito} ESCRITOS no cache` : ""}`,
  );
}

/** mensagens seguidas do mesmo lado viram um turno só (ver o comentário de `lidas`) */
function emTurnos(lidas: { papel: string; texto: string }[]): Turno[] {
  const conversa: Turno[] = [];
  for (const r of lidas) {
    const papel = r.papel === "CLIENTE" ? "cliente" : "atendente";
    const anterior = conversa[conversa.length - 1];
    if (anterior?.papel === papel) anterior.texto += `\n${r.texto}`;
    else conversa.push({ papel, texto: r.texto });
  }
  return conversa;
}
