import { precoDoPlano } from "@/lib/cobranca";
import { WHATSAPP_MENUFACIL, linkWhatsappMenuFacil } from "@/lib/contato";

import {
  BellRing,
  Bot,
  Bike,
  HandPlatter,
  Headset,
  LayoutDashboard,
  Link2,
  Printer,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
  type LucideIcon,
} from "lucide-react";

// ============================================================
// O que você muda nesta página
//
// Tudo o que é texto comercial (preço, itens do plano, link da
// demonstração, WhatsApp, perguntas, depoimentos) está aqui. Mexa só neste
// arquivo: o desenho da página fica em sections.tsx.
// ============================================================

/** como o programa do balcão se chama para o restaurante */
export const NOME_DO_APP = "Menu Fácil para PC";

/** cardápio que abre no botão "Fazer um pedido de teste" */
// TODO: trocar por /restaurante/demonstracao quando o restaurante de demonstração existir
export const DEMO_URL = "/restaurante/papaleguas";

/**
 * Os restaurantes da faixa "já usam o MenuFácil", pelo endereço (slug).
 *
 * Escolhidos à mão, e não "todos os ativos": restaurante de teste também
 * fica ativo, e a faixa é vitrine -- só entra quem é cliente de verdade.
 */
export const VITRINE = ["papaleguas"];

/**
 * WhatsApp da equipe MenuFácil. Aceita duas formas:
 *
 *  - **só os números**, com 55 e o DDD ("5592999990000"): é a melhor. A
 *    conversa abre já com a mensagem escrita e funciona também no computador.
 *  - **um link pronto** (o do QR code): só abre no celular de quem já tem o
 *    WhatsApp instalado, e sem a mensagem pronta.
 *
 * Vazio = o botão não aparece na página.
 */
export const WHATSAPP = WHATSAPP_MENUFACIL;
export const WHATSAPP_MSG = "Olá! Quero saber mais sobre o Menu Fácil para o meu restaurante.";

/** endereço do botão "Prefiro falar no WhatsApp"; null quando não há contato */
export const linkDoWhatsapp = () => linkWhatsappMenuFacil(WHATSAPP_MSG);

/** as âncoras da página, usadas pelo menu do topo e pelos botões */
export const SECOES = {
  topo: "topo",
  /** o cartão do cadastro rápido, na chamada final */
  cadastro: "cadastro",
  filme: "video",
  lia: "lia",
  recursos: "recursos",
  planos: "planos",
  depoimentos: "depoimentos",
  duvidas: "duvidas",
  comece: "comece",
} as const;

// ─── topo ─────────────────────────────────────────────────────────────

// O topo de 14/11/2026: mais curto, e sem "Sem comissão" no título. O
// Menu Fácil não cobra por pedido, mas o pagamento online passa pelo
// Mercado Pago, que cobra a taxa dele -- e ele explica isso ao cliente
// pessoalmente. A página não promete mais do que a conversa: a frase da
// taxa está escrita ao lado do preço (PLANOS_TEXTO.nota).
export const TOPO = {
  // 22/12/2026: o topo no desenho da referência que ele mandou, com menos
  // texto -- uma frase curta embaixo do título e três selos no pé.
  titulo: "Seu restaurante mais organizado.",
  tituloDestaque: "Seus pedidos mais fáceis.",
  texto: "Cardápio digital, delivery e atendimento com IA num só sistema.",
  /** o botão principal: leva ao cadastro, no fim da página */
  botao: "Quero conhecer o sistema",
  // O teste de 7 dias saiu da página em 17/12/2026, a pedido dele.
};

/** os três selos do pé do topo, como na referência */
export const SELOS_DO_TOPO: { titulo: string; icon: LucideIcon }[] = [
  { titulo: "Rápido e intuitivo", icon: Zap },
  { titulo: "Seguro e confiável", icon: ShieldCheck },
  { titulo: "Suporte especializado", icon: Headset },
];

/**
 * A cor de fundo das faixas escuras da página: a barra do topo, o topo, o
 * vídeo e o rodapé. Em 22/12/2026 ele achou o grafite com laranja do topo
 * "não legal" e pediu "um escuro ou um azul escuro":
 *
 *  - "escuro": quase preto, com a laranja só de leve;
 *  - "azul": azul-marinho escuro, com a laranja só de leve.
 *
 * Trocar aqui troca a página inteira (ver .venda[data-fundo] em globals.css).
 */
export const FUNDO_ESCURO: "escuro" | "azul" = "escuro";

// ─── benefícios e como funciona ───────────────────────────────────────
//
// Duas seções curtas pedidas em 22/12/2026: primeiro no celular, depois
// também no computador. Mostram de uma olhada o que o restaurante ganha e
// como o pedido anda; as Soluções, mais abaixo, dão o detalhe.
//
// Nenhuma frase é nova: cada uma resume o que a página já diz nas
// Soluções, nos planos ou nas dúvidas. Recurso novo só entra aqui depois de
// estar no ar.

export type Beneficio = { titulo: string; texto: string; icon: LucideIcon };

export const BENEFICIOS_TEXTO = {
  etiqueta: "Benefícios",
  titulo: "Tudo o que o seu restaurante precisa",
};

export const BENEFICIOS: Beneficio[] = [
  { titulo: "Cardápio digital", texto: "Link próprio, com sua logo e suas fotos.", icon: Smartphone },
  { titulo: "Pedidos organizados", texto: "Pedido novo apita no painel.", icon: BellRing },
  { titulo: "Gestão do delivery", texto: "Abra, feche ou pause a entrega do celular.", icon: Bike },
  { titulo: "Comandas impressas", texto: "Saem sozinhas na impressora do balcão.", icon: Printer },
  { titulo: "Salão e mesas", texto: "Mapa das mesas e garçom no celular.", icon: HandPlatter },
  { titulo: "Fácil de usar", texto: "A gente monta o cardápio com você.", icon: Sparkles },
];

export type Passo = { titulo: string; texto: string; icon: LucideIcon };

export const COMO_FUNCIONA_TEXTO = {
  etiqueta: "Como funciona",
  titulo: "Do link do cliente ao papel no balcão",
};

export const COMO_FUNCIONA: Passo[] = [
  {
    titulo: "Seu cardápio ganha um link",
    texto: "Coloque no Instagram e no WhatsApp do restaurante.",
    icon: Link2,
  },
  {
    titulo: "O cliente pede pelo link",
    texto: "Escolhe sabor e adicionais, confere tudo e paga no Pix.",
    icon: Smartphone,
  },
  {
    titulo: "O pedido chega no painel",
    texto: "Com aviso sonoro, no celular ou no computador.",
    icon: LayoutDashboard,
  },
  {
    titulo: "A comanda sai impressa",
    texto: "Na impressora do balcão, assim que o pedido chega.",
    icon: Printer,
  },
];

// ─── soluções ─────────────────────────────────────────────────────────
//
// As abas da seção "Um sistema. Tudo conectado." Cada aba tem uma imagem
// (as telas reais, em solucoes.tsx) e frases que se revezam embaixo dela.

export type Solucao = {
  id: "delivery" | "salao" | "impressao" | "painel";
  nome: string;
  /** Nome curto para a aba no celular, onde as quatro precisam caber numa linha. */
  curto?: string;
  titulo: string;
  icon: LucideIcon;
  frases: string[];
};

export const SOLUCOES_TEXTO = {
  etiqueta: "Soluções",
  titulo: "Delivery, salão e balcão no mesmo cardápio",
  tituloDestaque: "",
  // sem frase de apoio: as abas logo abaixo já dizem o que há
  texto: "",
};

export const SOLUCOES: Solucao[] = [
  {
    id: "delivery",
    nome: "Delivery",
    titulo: "Cardápio digital",
    icon: Bike,
    frases: [
      "Seu cardápio com link próprio, sua logo e suas fotos. Coloque no Instagram e no WhatsApp.",
      "O cliente escolhe tamanho, sabor e adicionais, e confere tudo antes de enviar.",
      "Sem comissão por pedido: o cliente paga direto para você.",
      "Pix integrado ao Mercado Pago, com o dinheiro direto na conta do restaurante.",
      "O cliente acompanha o pedido pelo celular, do preparo à entrega.",
    ],
  },
  {
    id: "salao",
    nome: "Salão e mesas",
    curto: "Salão",
    titulo: "Gestão de mesas",
    icon: HandPlatter,
    frases: [
      "O mapa do salão mostra as mesas livres, as abertas e há quanto tempo cada uma está ocupada.",
      "O garçom lança o pedido no próprio celular ou na maquininha Android.",
      "Conta dividida por pessoa ou por item, com desconto e taxa de serviço.",
      "Caixa com abertura, sangria e relatório por forma de pagamento.",
      "Você decide quem pode dar desconto, transferir mesa ou fechar a conta.",
    ],
  },
  {
    id: "impressao",
    nome: "Impressão",
    titulo: "Comandas impressas",
    icon: Printer,
    frases: [
      "A comanda sai sozinha na impressora do balcão assim que o pedido chega.",
      "Itens, observações, endereço e troco calculado, numa letra que a cozinha entende.",
      "Cada setor imprime só o que é dele: a chapa os lanches, a copa as bebidas.",
    ],
  },
  {
    id: "painel",
    nome: "Painel",
    titulo: "Painel do restaurante",
    icon: LayoutDashboard,
    frases: [
      "Vendas do dia, ticket médio e pedidos em andamento logo na tela inicial.",
      "Pedido novo apita, com um som que se ouve no salão.",
      "Abra, feche ou pause a entrega com um toque, do celular.",
      "Acabou um prato? Marque esgotado e ele some de todos os cardápios.",
    ],
  },
];

// ─── planos ───────────────────────────────────────────────────────────

export type Plano = {
  nome: string;
  preco: string;
  periodo: string;
  icone: LucideIcon;
  /** uma linha dizendo para quem é */
  resumo: string;
  /** o título da lista: "Inclui" no primeiro, "Tudo do X, mais" nos outros */
  tituloDosItens: string;
  itens: string[];
  /** o que aparece no botão */
  botao: string;
  /** a mensagem que abre no WhatsApp quando ele clica */
  mensagem: string;
  /** o cartão em evidência; só um deve ter */
  destaque?: boolean;
};

// Dois planos, e o que separa um do outro é a IA.
//
// Em 17/12/2026 ele tirou o Totem (não vai mais ser oferecido) e pôs o
// Modo Salão dentro do plano Delivery, pelo mesmo preço. Desde 23/12/2026 o
// preço vem de src/lib/cobranca.ts (o mesmo que o sistema cobra). Os itens foram
// encurtados para caber de uma olhada: nenhum recurso novo entrou, e o que
// saiu da lista continua no sistema.
export const PLANOS: Plano[] = [
  {
    nome: 'Menu Fácil Delivery',
    preco: precoDoPlano('DELIVERY'),
    periodo: '/mês',
    icone: Bike,
    resumo: 'Delivery e salão no mesmo sistema.',
    tituloDosItens: 'Inclui',
    itens: [
      'Cardápio digital com link próprio',
      'Pix no app, com o dinheiro direto na sua conta',
      'Painel de pedidos com aviso sonoro',
      'Comandas impressas sozinhas',
      'Modo Salão: mesas, garçom no celular e caixa',
      'Suporte e atualizações',
    ],
    botao: 'Quero o Menu Fácil Delivery',
    mensagem: `Olá! Quero o plano Menu Fácil Delivery (${precoDoPlano('DELIVERY')}/mês) para o meu restaurante.`,
    destaque: true,
  },
  {
    nome: 'Menu Fácil IA',
    preco: precoDoPlano('IA'),
    periodo: '/mês',
    icone: Bot,
    resumo: 'Tudo do Delivery, com a Lia atendendo o WhatsApp.',
    tituloDosItens: 'Tudo do Delivery, mais',
    itens: [
      'A Lia atende o WhatsApp do restaurante',
      'Anota o pedido pela conversa e manda o Pix',
      'Entende mensagem de áudio',
      'Avisa o cliente quando o pedido sai',
      'Chama você quando o cliente pede uma pessoa',
    ],
    botao: 'Quero a Lia no meu WhatsApp',
    mensagem: `Olá! Quero o plano Menu Fácil IA (${precoDoPlano('IA')}/mês), com a Lia, para o meu restaurante.`,
  },
];

export const PLANOS_TEXTO = {
  titulo: "Dois planos. Preço fixo.",
  texto: "Mensalidade fixa, sem taxa de adesão. Troque de plano quando quiser.",
  /**
   * A linha embaixo dos dois cartões.
   *
   * É aqui que a taxa aparece escrita. O Menu Fácil não cobra por pedido;
   * quem cobra no pagamento online é o Mercado Pago. Ele pediu que isso
   * ficasse explícito, do jeito que ele fala com o cliente.
   */
  nota: "Sem comissão nossa por pedido. No pagamento online, a taxa cobrada é a do Mercado Pago.",
};

// ─── a Lia ────────────────────────────────────────────────────────────
//
// A seção dela. Cada linha daqui é uma coisa que ela já faz no sistema
// hoje -- as mesmas do cartão do plano Menu Fácil IA, mais acima. Recurso
// novo só entra aqui depois de estar no ar.

export type FalaDaLia = {
  de: "cliente" | "lia";
  hora: string;
  texto?: string;
  /** áudio do cliente ou o cartão do Pix, no lugar do texto */
  tipo?: "audio" | "pix";
};

export const LIA: {
  nome: string;
  papel: string;
  foto: string;
  titulo: string;
  tituloDestaque: string;
  texto: string;
  pontos: string[];
  nota: string;
  conversa: FalaDaLia[];
} = {
  nome: "Lia",
  papel: "assistente virtual do Menu Fácil",
  foto: "/atendente-ia.webp",
  titulo: "Ela atende o WhatsApp.",
  tituloDestaque: "Você cuida da cozinha.",
  texto: "Ela apresenta o cardápio e acompanha o cliente até o pedido fechar.",
  // Quatro linhas, e não a lista inteira: o resto do que ela faz está no
  // cartão do plano Menu Fácil IA, para quem quiser o detalhe.
  pontos: [
    "Responde sobre cardápio, preço e horário",
    "Anota o pedido e manda o Pix",
    "Entende mensagem de áudio",
    "Chama você quando pedem uma pessoa",
  ],
  nota: "Disponível no plano Menu Fácil IA.",
  conversa: [
    { de: "cliente", hora: "20:41", texto: "Boa noite! Quero uma picanha e um refri 2L" },
    { de: "lia", hora: "20:41", texto: "Boa noite! Anotado. É entrega ou retirada?" },
    { de: "cliente", hora: "20:42", tipo: "audio" },
    { de: "lia", hora: "20:42", texto: "Retirada, combinado! Segue o Pix do pedido:" },
    { de: "lia", hora: "20:42", tipo: "pix" },
    // Os dois avisos que ela manda sozinha depois do Pix: são os textos de
    // src/server/ia/avisar-cliente.ts, encurtados. Entraram para a conversa
    // ocupar a tela inteira do aparelho, que ficava com a metade vazia.
    { de: "lia", hora: "20:43", texto: "Pagamento confirmado! ✅ Seu pedido já está em preparo." },
    { de: "lia", hora: "21:04", texto: "Seu pedido está pronto!" },
  ],
};

// ─── depoimentos ──────────────────────────────────────────────────────

export type Depoimento = {
  /** o restaurante que falou */
  restaurante: string;
  /** cidade e estado, como ele quiser aparecer */
  praca: string;
  /** o que ele disse, nas palavras dele */
  texto: string;
  /** quem falou, se quiser assinar */
  quem?: string;
};

/**
 * Depoimento é palavra de cliente, e só entra aqui o que um cliente
 * realmente disse.
 *
 * A lista nasce vazia de propósito: sem depoimento de verdade, a seção
 * inteira não aparece na página, do mesmo jeito que a pergunta sem
 * resposta. Inventar elogio é o tipo de coisa que, descoberta uma vez,
 * derruba a confiança no resto -- e quem vende sistema para o vizinho não
 * tem como se dar a esse luxo.
 *
 * Para publicar: peça a frase ao dono, pergunte se pode usar o nome do
 * restaurante, e cole aqui do jeito que ele falou.
 */
export const DEPOIMENTOS: Depoimento[] = [];

// ─── como começar ─────────────────────────────────────────────────────

export const COMECAR = [
  { title: "Deixe seu contato", text: "Leva 1 minuto." },
  { title: "A gente te chama no WhatsApp", text: "E monta o cardápio junto com você." },
  { title: "Seu link fica pronto", text: "É só divulgar e receber pedidos." },
];

// ─── dúvidas ──────────────────────────────────────────────────────────

/** pergunta sem resposta não aparece na página */
export const DUVIDAS = [
  {
    q: "Preciso ter computador?",
    a: "Não. O painel funciona no celular. O computador só é necessário para a impressão automática.",
  },
  {
    q: "Preciso saber mexer em sistema?",
    a: "Não. A gente monta seu cardápio e te ensina.",
  },
  {
    q: "Posso usar só o salão, sem delivery?",
    a: "Pode. O Modo Salão vem no plano Delivery e funciona sozinho: nada obriga você a ligar o delivery.",
  },
  {
    q: "O garçom precisa de celular da empresa?",
    a: "Não. Funciona no celular dele mesmo, pelo navegador, com o CPF e a senha que você cadastrar. Se o restaurante tiver maquininha Android, também roda nela.",
  },
  {
    q: "Dá para trocar de plano depois?",
    a: "Dá, a qualquer momento. Começa no Delivery e sobe para o Menu Fácil IA quando precisar, sem perder nada do que já está cadastrado.",
  },
  // TODO: responder sobre fidelidade (enquanto estiver vazio, a pergunta não aparece)
  { q: "Tem fidelidade?", a: "" },
  {
    q: "E se eu tiver problema?",
    a: "O suporte está incluso: é só chamar no WhatsApp.",
  },
];

// ─── chamada final ────────────────────────────────────────────────────

export const FINAL = {
  titulo: "Quer ver funcionando",
  tituloDestaque: "com o seu cardápio",
  texto: "A gente mostra o sistema rodando com os seus pratos.",
  /** o que vem embaixo do botão: só o que já é verdade em todos os planos */
  // Em 17/12/2026 a lista voltou à página, ao lado do cadastro, só com o que
  // a própria página já diz nos planos. "Cardápio montado por nós" saiu:
  // ninguém confirmou que é verdade para todo cliente.
  garantias: ["Mensalidade fixa", "Sem taxa de adesão", "Sem comissão por pedido"],
};

/** o e-mail do rodapé */
export const EMAIL = "contato@menufacildelivery.com.br";
