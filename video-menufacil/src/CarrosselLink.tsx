import React from "react";

import { Lamina } from "./CarrosselComissao";
import { CelularPro } from "./celular-pro";
import { COR } from "./marca";

/**
 * O pedido que atravessa o carrossel, num lugar só.
 *
 * As lâminas 3, 4 e 5 são o MESMO pedido em três momentos -- é isso que
 * faz a peça ser uma corrente e não uma lista. Na primeira versão cada
 * lâmina tinha o seu exemplo (um pedido #41 de R$ 78,00 pago em
 * dinheiro virava, na comanda, um #1 de R$ 53,00 pago em Pix), e quem
 * lesse as três seguidas via três pedidos diferentes.
 *
 * A taxa de entrega é R$ 3,00 porque é a que o Papaléguas cobra, e o
 * nome dele está impresso na comanda.
 */
const PEDIDO = {
  numero: "41",
  hora: "19:33",
  cliente: "Marina Souza",
  rua: "Rua das Flores, 120",
  referencia: "em frente à praça",
  itens: [
    ["1x Pizza 2 sabores", "32,00"],
    ["1x Pizza 1 sabor", "22,00"],
    ["1x Refri 2L", "15,00"],
  ],
  entrega: "3,00",
  total: "R$ 72,00",
} as const;

/**
 * O quarto carrossel: o que acontece depois que o cardápio vira link.
 *
 * Ele nasce do post `Post.tsx`, que ele escolheu entre três escritas, e
 * repete a capa daquele post de propósito: quem viu a imagem no feed
 * reconhece o carrossel como a continuação dela, e não como peça nova.
 *
 * **Não é a lista de recursos de novo.** O primeiro carrossel já
 * mostrou o sistema parte por parte, e ele recusa peça que repete
 * argumento. Aqui a linha é outra: segue UM pedido do começo ao fim --
 * o cardápio que nunca está velho, o pedido que chega escrito, o Pix
 * que vem pago, a comanda que sai sozinha. É uma corrente, e cada
 * lâmina é um elo que só existe porque o cardápio tem endereço.
 *
 * **O que esta peça não promete.** Não diz "sem taxa": a mensalidade é
 * fixa e não há comissão nossa, mas no pagamento online quem cobra é o
 * Mercado Pago, e a última lâmina fala isso com todas as letras -- do
 * jeito que ele explica pessoalmente. Também não cita cidade, nem
 * aplicativo de delivery pelo nome.
 *
 * **Uma fonte só**, Bricolage, com o destaque na cor. A serifada
 * itálica do carrossel da comissão não entra: ele gostou da pesada e
 * não dela.
 */

// ─── peças desta peça ─────────────────────────────────────────────────

/** o título de duas linhas: a segunda muda de cor, não de letra */
const Titulo: React.FC<{ a: string; b: string; tamanho?: number }> = ({ a, b, tamanho = 100 }) => (
  <div
    style={{
      position: "absolute",
      top: 172,
      left: 70,
      right: 70,
      fontSize: tamanho,
      fontWeight: 800,
      letterSpacing: -tamanho * 0.044,
      lineHeight: 0.98,
    }}
  >
    <div>{a}</div>
    <div style={{ color: COR.brand }}>{b}</div>
  </div>
);

/** a linha de explicação, sempre uma só e sempre no mesmo lugar */
const Apoio: React.FC<{ children: React.ReactNode; topo?: number }> = ({ children, topo = 390 }) => (
  <div
    style={{
      position: "absolute",
      top: topo,
      left: 72,
      right: 80,
      fontSize: 36,
      fontWeight: 600,
      lineHeight: 1.3,
      color: COR.muted,
    }}
  >
    {children}
  </div>
);

/** o quadro claro onde as cenas acontecem: creme no miúdo, branco em volta */
const Palco: React.FC<{ children: React.ReactNode; topo?: number; altura?: number }> = ({
  children,
  topo = 560,
  altura = 620,
}) => (
  <div
    style={{
      position: "absolute",
      top: topo,
      left: 70,
      right: 70,
      height: altura,
      borderRadius: 44,
      background: COR.surface,
      border: `1px solid ${COR.line}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    }}
  >
    {children}
  </div>
);

// ─── 1. a capa ────────────────────────────────────────────────────────

export const Link1: React.FC = () => (
  <Lamina n={1}>
    <div
      style={{
        position: "absolute",
        top: 178,
        left: 70,
        right: 70,
        fontSize: 106,
        fontWeight: 800,
        letterSpacing: -4.6,
        lineHeight: 0.98,
      }}
    >
      <div>Seu cardápio</div>
      <div style={{ color: COR.brand }}>vira um link.</div>
    </div>
    <div style={{ position: "absolute", top: 398, left: 72, right: 80, fontSize: 36, fontWeight: 600, color: COR.muted }}>
      E o que muda depois disso.
    </div>
    {/* o mesmo aparelho do post: quem viu a imagem reconhece a peça */}
    <div style={{ position: "absolute", top: 492, left: 290 }}>
      <CelularPro arquivo="telas/cardapio-longo.png" largura={500} imagem={{ w: 1170, h: 4500 }} montado />
    </div>
  </Lamina>
);

// ─── 2. o cardápio nunca está velho ───────────────────────────────────

const Preco: React.FC<{ nome: string; valor: string; antigo?: boolean }> = ({ nome, valor, antigo }) => (
  <div
    style={{
      width: 380,
      padding: "30px 34px",
      borderRadius: 30,
      background: antigo ? "transparent" : COR.bg,
      border: `${antigo ? 2 : 1}px ${antigo ? "dashed" : "solid"} ${antigo ? COR.lineForte : COR.line}`,
      boxShadow: antigo ? "none" : "0 24px 40px -28px rgba(29,32,38,0.4)",
      opacity: antigo ? 0.55 : 1,
    }}
  >
    <div style={{ fontSize: 26, fontWeight: 700, color: COR.faint, letterSpacing: -0.5 }}>{nome}</div>
    <div
      style={{
        marginTop: 10,
        fontSize: 60,
        fontWeight: 800,
        letterSpacing: -2.4,
        color: antigo ? COR.faint : COR.ink,
        textDecoration: antigo ? "line-through" : "none",
      }}
    >
      {valor}
    </div>
  </div>
);

export const Link2: React.FC = () => (
  <Lamina n={2}>
    <Titulo a="Mudou o preço?" b="Todo mundo já vê." />
    <Apoio topo={388}>
      Cardápio impresso envelhece e foto no Instagram fica para trás. O link não.
    </Apoio>
    {/* o refrigerante, e nao a pizza: 15,00 e o preco que aparece na
        comanda da lamina 5, entao o aumento desta lamina e o que esta
        impresso la -- a correnteza da peca tambem passa por aqui */}
    <Palco topo={624} altura={380}>
      <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
        <Preco nome="Refri 2L" valor="R$ 13,00" antigo />
        <div style={{ fontSize: 54, fontWeight: 800, color: COR.brand }}>→</div>
        <Preco nome="Refri 2L" valor="R$ 15,00" />
      </div>
    </Palco>
  </Lamina>
);

// ─── 3. o pedido chega escrito ────────────────────────────────────────

const LinhaDoPedido: React.FC<{ rotulo: string; valor: string; forte?: boolean }> = ({ rotulo, valor, forte }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 24 }}>
    <span style={{ fontSize: 28, fontWeight: 700, color: COR.faint, letterSpacing: -0.4 }}>{rotulo}</span>
    <span
      style={{
        fontSize: forte ? 34 : 30,
        fontWeight: forte ? 800 : 700,
        color: forte ? COR.ink : COR.ink,
        textAlign: "right",
      }}
    >
      {valor}
    </span>
  </div>
);

export const Link3: React.FC = () => (
  <Lamina n={3}>
    <Titulo a="O pedido chega" b="escrito." />
    <Apoio topo={388}>
      Nome, endereço, referência e pagamento — e o troco, quando é dinheiro. Ninguém anota em
      papel, ninguém pergunta duas vezes.
    </Apoio>
    <div style={{ position: "absolute", top: 616, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          width: 820,
          padding: "38px 42px",
          borderRadius: 32,
          background: COR.bg,
          border: `1px solid ${COR.line}`,
          boxShadow: "0 30px 50px -34px rgba(29,32,38,0.45)",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: -1.4 }}>Pedido #{PEDIDO.numero}</span>
          <span
            style={{
              padding: "8px 20px",
              borderRadius: 999,
              background: COR.brandTint,
              color: COR.brandPress,
              fontSize: 25,
              fontWeight: 800,
            }}
          >
            Entrega
          </span>
        </div>
        <div style={{ height: 1, background: COR.line }} />
        <LinhaDoPedido rotulo="Cliente" valor={PEDIDO.cliente} />
        <LinhaDoPedido rotulo="Endereço" valor={PEDIDO.rua} />
        <LinhaDoPedido rotulo="Referência" valor={PEDIDO.referencia} />
        <LinhaDoPedido rotulo="Pagamento" valor="Pix · pago" />
        <div style={{ height: 1, background: COR.line }} />
        <LinhaDoPedido rotulo="Total" valor={PEDIDO.total} forte />
      </div>
    </div>
  </Lamina>
);

// ─── 4. o Pix vem pago ────────────────────────────────────────────────

export const Link4: React.FC = () => (
  <Lamina n={4}>
    <Titulo a="O Pix já vem" b="pago." />
    <Apoio topo={388}>
      O cliente paga dentro do próprio cardápio e o dinheiro cai na conta do restaurante. Você não
      confere comprovante no meio do serviço.
    </Apoio>
    <Palco topo={640} altura={470}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 18,
            padding: "22px 44px",
            borderRadius: 999,
            background: COR.successSoft,
            color: COR.successInk,
            fontSize: 44,
            fontWeight: 800,
            letterSpacing: -1.2,
          }}
        >
          <span
            style={{
              width: 52,
              height: 52,
              borderRadius: 52,
              background: COR.success,
              color: "#fff",
              fontSize: 32,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✓
          </span>
          Pagamento confirmado
        </div>
        <div style={{ marginTop: 30, fontSize: 104, fontWeight: 800, letterSpacing: -4, color: COR.ink }}>
          {PEDIDO.total}
        </div>
        <div style={{ marginTop: 6, fontSize: 30, fontWeight: 700, color: COR.faint }}>
          na conta do restaurante
        </div>
      </div>
    </Palco>
  </Lamina>
);

// ─── 5. a comanda sai sozinha ─────────────────────────────────────────

/**
 * O papel da térmica, parado.
 *
 * A `Impressora` de `cozinha-pecas.tsx` é animada -- o papel sai linha
 * por linha ao longo de segundos --, e numa lâmina não há segundos.
 * Aqui o papel já está cortado, e o que importa é o que está escrito
 * nele: o mesmo pedido das duas lâminas anteriores.
 */
const LINHAS_DA_COMANDA: [string, string][] = [
  ["PAPALEGUAS", ""],
  ["----------------------", ""],
  [`PEDIDO #${PEDIDO.numero}`, PEDIDO.hora],
  [PEDIDO.cliente, ""],
  ["ENTREGA", ""],
  [PEDIDO.rua, ""],
  ["----------------------", ""],
  ...PEDIDO.itens.map(([nome, valor]) => [nome, valor] as [string, string]),
  ["----------------------", ""],
  ["Entrega", PEDIDO.entrega],
  ["TOTAL", PEDIDO.total],
  ["PIX", "PAGO"],
];

const Comanda: React.FC = () => (
  <div
    style={{
      width: 500,
      padding: "36px 38px 48px",
      background: "#fff",
      borderRadius: "6px 6px 3px 3px",
      border: "1px solid " + COR.line,
      boxShadow: "0 30px 50px -30px rgba(29,32,38,0.5)",
      fontFamily: "ui-monospace, 'JetBrains Mono', monospace",
      fontSize: 24,
      lineHeight: 1.7,
      color: "#2a2d33",
    }}
  >
    {LINHAS_DA_COMANDA.map(([esq, dir], i) => (
      <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span style={{ whiteSpace: "pre" }}>{esq}</span>
        <span>{dir}</span>
      </div>
    ))}
  </div>
);

export const Link5: React.FC = () => (
  <Lamina n={5}>
    <Titulo a="A comanda sai" b="na cozinha." />
    <Apoio topo={388}>
      Sozinha, assim que o pedido entra. Ninguém no balcão precisa parar para mandar imprimir.
    </Apoio>
    <div style={{ position: "absolute", top: 600, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <Comanda />
    </div>
  </Lamina>
);

// ─── 6. o fecho ───────────────────────────────────────────────────────

export const Link6: React.FC = () => (
  <Lamina n={6} semSeta>
    <Titulo a="Tudo isso por" b="R$ 120 por mês." tamanho={96} />
    <Apoio topo={392}>
      Mensalidade fixa, sem comissão nossa por pedido. No pagamento online, a taxa é a do Mercado
      Pago.
    </Apoio>
    <div style={{ position: "absolute", top: 596, left: 70, right: 70 }}>
      <div
        style={{
          padding: "46px 52px",
          borderRadius: 44,
          background: COR.surface,
          border: `1px solid ${COR.line}`,
        }}
      >
        <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.6, lineHeight: 1.18 }}>
          Eu monto o cardápio do seu restaurante e te mando funcionando.
        </div>
        <div style={{ marginTop: 18, fontSize: 36, fontWeight: 600, color: COR.muted }}>
          Com as suas fotos e os seus preços. Você só confere.
        </div>
      </div>
      <div style={{ marginTop: 44, fontSize: 48, fontWeight: 800, color: COR.brand, letterSpacing: -1.8 }}>
        Chama no direct.
      </div>
      <div style={{ marginTop: 10, fontSize: 34, fontWeight: 700, color: COR.faint, letterSpacing: -0.8 }}>
        menufacildelivery.com.br
      </div>
    </div>
  </Lamina>
);
