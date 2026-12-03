import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, staticFile } from "remotion";

import { CelularPro } from "./celular-pro";
import { ConversaDaLia, Legenda, type Fala } from "./conversa-lia";
import { Impressora, Notebook } from "./cozinha-pecas";
import { COR, FONTE, seg } from "./marca";
import {
  Camada,
  Camera,
  CenaMotion,
  Foco,
  FundoVivo,
  Ponto,
  Regua,
  SeloVidro,
  TituloMotion,
  Varredura,
} from "./motion";
import { TelaDoPainel } from "./painel-tela";
import { QrPix } from "./qr-pix";
import { Apoio } from "./pecas";

/**
 * A demonstração do sistema: o delivery e a Lia, e nada mais.
 *
 * **As telas são as de verdade, da produção.** Não há cardápio recriado
 * em CSS aqui: cada tela de celular é uma captura do cardápio do
 * Papaléguas no ar, tirada em 390x844 a 3x -- nítida o bastante para
 * encher 1080 de largura sem borrar. A exceção é o painel, desenhado em
 * `painel-tela.tsx`, pelos motivos que estão lá.
 *
 * **A Lia tem a conversa inteira, do "boa noite" ao pedido na rua.** A
 * primeira versão mostrava a saudação e cortava, e com isso ela parecia
 * uma resposta automática. O que vende é o resto: ela anota o pedido de
 * quem não quer abrir link, confere o bairro, soma a taxa, manda o Pix e
 * avisa quando a moto sai. Metade do vídeo é isso.
 *
 * **O movimento é de vídeo de produto, no claro da marca.** Ele mandou
 * uma referência de motion graphics -- escura, com vidro e gradiente --
 * e escolheu a pegada sem o fundo preto, que já tinha sido recusado
 * antes. Então o que veio de lá é o movimento (cenas encadeadas, texto
 * em pedaços, selos de vidro, nada parado) e o que ficou é o papel
 * branco com a luz creme. As peças estão em `motion.tsx`.
 *
 * Os tempos saem da narração: ver `CENA`.
 */

export const DURACAO_DEMO = 122.04;

/**
 * Onde cada cena entra e sai, em segundos.
 *
 * **Os tempos saem da narração, não o contrário.** O arquivo
 * `public/narracao-demonstracao.mp3` é a locução pronta, e cada corte
 * cai na pausa onde o bloco seguinte começa -- medido no silêncio do
 * próprio áudio, não no olho. O vídeo mudo tinha 72 segundos; a voz
 * pediu 89, e quem esticou foi a imagem.
 *
 * Se a locução for regravada, estes números precisam ser medidos de
 * novo: não dá para apertar a fala para caber num vídeo já montado.
 */
const CENA = {
  abre: [0, 9.31],
  link: [9.31, 18.87],
  escolhe: [18.87, 26.63],
  fecha: [26.63, 34.09],
  // os três blocos novos: o pedido entrando, o dono tocando o pedido
  // para a frente, e a comanda saindo
  chega: [34.09, 48.62],
  aceita: [48.62, 62.47],
  comanda: [62.47, 71.85],
  lia: [71.85, 119.59],
  marca: [119.59, 122.04],
} as const;

const quadros = ([a, b]: readonly [number, number]) => ({
  from: seg(a),
  durationInFrames: seg(b - a),
});

const dura = ([a, b]: readonly [number, number]) => b - a;

/** O respiro de todas as cenas. O fundo fica por fora, e vivo. */
const Quadro: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ fontFamily: FONTE, padding: "140px 84px 120px" }}>{children}</AbsoluteFill>
);

/** O cabeçalho da cena: a régua do progresso e o nome do passo. */
const Passo: React.FC<{ n: number; texto: string }> = ({ n, texto }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
    <Regua etapa={n} />
    <span
      style={{
        fontSize: 27,
        fontWeight: 800,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: COR.muted,
      }}
    >
      {texto}
    </span>
  </div>
);

/** o tamanho da tela do aparelho nas cenas, para posicionar os focos */
const TELA = { largura: 486, altura: Math.round(486 / (390 / 844)) };

/**
 * A cena de celular: o texto em cima, o aparelho embaixo -- e a câmera
 * andando.
 *
 * O texto sobe junto com a câmera e sai de quadro enquanto ela
 * aproxima: é por isso que a cena não parece uma lâmina parada. Quando
 * a aproximação termina, o aparelho ocupa a tela e o foco acende no
 * pedaço de que a narração está falando.
 */
const CenaDeCelular: React.FC<{
  n: number;
  etapa: string;
  titulo: [string, string];
  apoio: React.ReactNode;
  arquivo: string;
  escorre?: number;
  /** tamanho da captura, para a tela não escorrer além do que ela tem */
  imagem?: { w: number; h: number };
  selos?: React.ReactNode;
  focos?: React.ReactNode;
  /** até onde a câmera aproxima, e a partir de quando */
  zoom?: { para: number; comeca: number; dura: number; sobe: number };
}> = ({ n, etapa, titulo, apoio, arquivo, escorre = 0, imagem, selos, focos, zoom }) => (
  <Camera
    de={{ escala: 1, y: 0 }}
    para={{ escala: zoom?.para ?? 1.12, y: zoom?.sobe ?? -120 }}
    comeca={zoom?.comeca ?? 1.6}
    dura={zoom?.dura ?? 4.2}
    origem="50% 72%"
  >
    <Quadro>
      <Camada profundidade={0.35}>
        <Passo n={n} texto={etapa} />
        <TituloMotion linhas={titulo} />
        <Apoio atrasa={0.75}>{apoio}</Apoio>
      </Camada>
      <div style={{ position: "relative", display: "flex", justifyContent: "center", marginTop: 44 }}>
        <div style={{ position: "relative" }}>
          <CelularPro arquivo={arquivo} escorre={escorre} imagem={imagem} />
          {/* os focos vivem dentro da tela, e por isso entram aqui: a
              moldura tem 11px de borda de cada lado */}
          <div style={{ position: "absolute", left: 11, top: 11, width: TELA.largura, height: TELA.altura }}>
            {focos}
          </div>
        </div>
        {selos}
      </div>
    </Quadro>
  </Camera>
);

/** A abertura: o que o vídeo vai mostrar, em duas linhas. */
const Abertura: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: FONTE, overflow: 'hidden' }}>
    {/**
     * A capa.
     *
     * Duas tentativas antes desta: o título de marca ('O seu delivery,
     * do link à cozinha') e a frase grande em tinta sobre papel. As
     * duas ele recusou, e o motivo é o mesmo -- na grade do Instagram
     * elas são mais uma peça branca entre outras.
     *
     * Esta é a única tela do vídeo com cor cheia. O laranja da marca
     * ocupando tudo é o que separa a miniatura das vizinhas, e é a
     * mesma cor das varreduras de capítulo, então não vem de fora: é a
     * casa gritando o nome dela uma vez só, no começo.
     */}
    <AbsoluteFill style={{ background: COR.brand }} />
    {/* um brilho no alto, para o laranja não sair chapado */}
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(60% 34% at 50% 8%, rgba(255,255,255,0.26), transparent 70%)',
      }}
    />

    <AbsoluteFill style={{ padding: '140px 84px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <Img src={staticFile('logo-menufacil.svg')} style={{ width: 92, filter: 'brightness(0)' }} />
        <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.4, color: COR.brandInk }}>
          Menu Fácil
        </div>
      </div>

      <h1
        style={{
          margin: '44px 0 0',
          fontSize: 128,
          lineHeight: 0.9,
          letterSpacing: '-0.05em',
          fontWeight: 800,
          color: '#fff',
          textShadow: '0 10px 40px rgba(120,42,0,0.25)',
        }}
      >
        Seu cliente
        <br />
        pede sozinho.
      </h1>
      <p
        style={{
          margin: '30px 0 0',
          fontSize: 40,
          lineHeight: 1.3,
          fontWeight: 700,
          color: 'rgba(26,13,3,0.72)',
          maxWidth: 760,
        }}
      >
        Pelo link ou pelo WhatsApp. O pedido chega pronto na sua cozinha.
      </p>

      {/* o aparelho saindo do laranja: é o contraste que faz a tela do
          cardápio brilhar na miniatura */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          marginTop: 56,
          perspective: 2400,
        }}
      >
        <div style={{ transform: 'rotateX(10deg) rotateZ(-3deg)' }}>
          <CelularPro
            arquivo="telas/cardapio-longo.png"
            imagem={{ w: 1170, h: 4500 }}
            largura={470}
            atrasa={0}
            montado
            escorre={120}
            duracaoDoEscorre={8}
          />
        </div>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

/**
 * O balcão, em três tempos.
 *
 * Era uma cena só, de sete segundos, e a narração nova dedica três
 * blocos a ela: o pedido entrando, o dono empurrando o pedido para a
 * frente, e a comanda saindo. Cada bloco virou uma cena, e as três
 * partilham o mesmo notebook -- muda o que acontece dentro da tela.
 *
 * Isto responde a pergunta que o vídeo não respondia: 'e do meu lado,
 * como é?'.
 */

/** 1. o pedido entra, com som */
const PainelChega: React.FC = () => (
  <Quadro>
    <Camada profundidade={0.35}>
      <Passo n={4} texto="Chega na cozinha" />
      <TituloMotion linhas={['O pedido cai', 'no seu painel.']} />
      <Apoio atrasa={0.75}>
        Nome, endereço, o que foi pedido e o valor — tudo escrito, com um toque junto, para
        ninguém perder pedido no meio do movimento.
      </Apoio>
    </Camada>

    <div
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        marginTop: 190,
        marginLeft: -84,
        marginRight: -84,
      }}
    >
      <Notebook largura={760} atrasa={0.3}>
        <TelaDoPainel chega={1.6} />
      </Notebook>
      <SeloVidro atrasa={2.0} lado="esquerda" style={{ left: 40, top: -58 }}>
        <Ponto /> Pedido #1 chegou agora
      </SeloVidro>
    </div>

    {/* o sino do sistema, no quadro em que o pedido acende */}
    <Sequence from={seg(1.6)} durationInFrames={seg(2.4)}>
      <Audio src={staticFile('sons/sino.wav')} volume={0.3} />
    </Sequence>
  </Quadro>
);

/** 2. o dono aceita, e o pedido anda */
const PainelAceita: React.FC = () => (
  <Quadro>
    <Camada profundidade={0.35}>
      <Passo n={4} texto="Você no comando" />
      <TituloMotion linhas={['Aceita, prepara,', 'manda para a rua.']} />
      <Apoio atrasa={0.75}>
        Um toque em cada passo. O cliente vê a mudança pelo mesmo link que usou para pedir — e
        para de ligar perguntando se já saiu.
      </Apoio>
    </Camada>

    <div
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        marginTop: 190,
        marginLeft: -84,
        marginRight: -84,
      }}
    >
      <Notebook largura={760} atrasa={0.2}>
        {/* a linha do #1 troca de estado na tela, no tempo da fala */}
        <TelaDoPainel chega={0} aceita={2.6} rota={7.4} />
      </Notebook>
      {/* um selo de cada vez: o primeiro sai quando o segundo entra,
          senão a tela mostra "Em preparo" ao lado de um pedido que já
          está na rua */}
      <SeloVidro atrasa={3.0} some={7.2} lado="esquerda" style={{ left: 40, top: -58 }}>
        <Ponto /> Em preparo
      </SeloVidro>
      <SeloVidro atrasa={7.8} lado="esquerda" style={{ left: 40, top: -58 }}>
        <Ponto /> Saiu para entrega
      </SeloVidro>
    </div>
  </Quadro>
);

/** 3. a comanda sai na cozinha */
const PainelComanda: React.FC = () => (
  <Quadro>
    <Camada profundidade={0.35}>
      <Passo n={4} texto="E na cozinha" />
      <TituloMotion linhas={['A comanda sai', 'impressa.']} />
      <Apoio atrasa={0.75}>
        O pedido inteiro em papel, do jeito que a cozinha precisa ler — sem ninguém digitar nada
        de novo.
      </Apoio>
    </Camada>

    <div
      style={{
        position: 'relative',
        display: 'flex',
        justifyContent: 'center',
        marginTop: 150,
      }}
    >
      <Impressora comeca={1.4} dura={3.4} largura={380} atrasa={0.3} />
    </div>
  </Quadro>
);

/**
 * A conversa com a Lia, inteira.
 *
 * Os tempos são de conversa, não de slide: o cliente escreve, ela leva
 * um instante digitando e responde. A saudação, que é a bolha mais
 * longa, fica seis segundos antes de a próxima entrar -- é o tempo de
 * ler oito linhas numa tela de celular.
 */
const FALAS: Fala[] = [
  { de: "cliente", t: 1, hora: "19:58", texto: "Boa noite" },
  {
    de: "lia",
    t: 3.5,
    digita: 0.8,
    hora: "19:58",
    texto: (
      <>
        🍔 Olá! Seja bem-vindo(a) ao <b>Papaléguas</b>! 😊
        <br />
        <br />
        Aqui é a Lia, assistente virtual do restaurante.
        <br />
        <br />
        <b>É pelo nosso cardápio digital que você faz o pedido:</b>
        <br />
        {/* O link é uma palavra só de 35 letras: sem isto ele não quebra
            em lugar nenhum e atravessa a borda da bolha. */}
        <span
          style={{
            color: "#53bdeb",
            display: "inline-block",
            maxWidth: "100%",
            fontSize: 36,
            overflowWrap: "anywhere",
          }}
        >
          menufacildelivery.com.br/papaleguas
        </span>
      </>
    ),
  },
  {
    de: "cliente",
    t: 11,
    hora: "19:59",
    /* Terceira tentativa, e a que casa com a locução. "Tô dirigindo"
       ele cortou na hora, com razão: a pessoa não devia estar com o
       celular na mão. "Mão ocupada no serviço" ele cortou também. O
       narrador diz "se a pessoa não puder abrir, ela mesma anota" --
       então o motivo é o link não abrir, e mais nada. */
    texto: "poxa, não sei mexer muito bem nisso 😅 pode anotar pra mim?",
  },
  {
    de: "lia",
    t: 13.5,
    digita: 0.7,
    hora: "19:59",
    texto: "Claro! Eu anoto pra você 😊 Pode ir falando o que quer.",
  },
  {
    de: "cliente",
    t: 18,
    hora: "20:00",
    texto: "1 contra filé sem salada e uma coca 2 litros",
  },
  {
    de: "lia",
    t: 20,
    digita: 0.9,
    hora: "20:00",
    texto: (
      <>
        Anotei 😋
        <br />• 1 Contra filé — <b>sem salada</b>
        <br />• 1 Coca-Cola 2L
        <br />É entrega ou retirada?
      </>
    ),
  },
  {
    de: "cliente",
    t: 23.5,
    hora: "20:01",
    texto: "entrega, rua das flores 128, no centro",
  },
  {
    de: "lia",
    t: 25.5,
    digita: 0.8,
    hora: "20:01",
    texto: (
      <>
        Centro a gente entrega sim, a taxa é <b>R$ 3,00</b> 🛵
        <br />
        Como você vai pagar: Pix, cartão ou dinheiro?
      </>
    ),
  },
  { de: "cliente", t: 27.6, hora: "20:02", texto: "pix" },
  {
    de: "lia",
    t: 29.5,
    digita: 0.9,
    hora: "20:02",
    texto: (
      <>
        Fechando então:
        <br />• 1 Contra filé (sem salada) — R$ 34,00
        <br />• 1 Coca-Cola 2L — R$ 12,00
        <br />
        Entrega — R$ 3,00
        <br />
        <b>Total: R$ 49,00</b>
        <br />
        Confirma?
      </>
    ),
  },
  { de: "cliente", t: 33, hora: "20:03", texto: "confirma" },
  {
    de: "lia",
    t: 34.3,
    digita: 0.8,
    hora: "20:03",
    texto: (
      <>
        Pedido <b>#42</b> feito! 🎉 Já caiu na cozinha.
        <br />
        Mandei o Pix aqui embaixo — é só pagar e pronto.
      </>
    ),
  },
  {
    /* O QR que faltava: ela dizia "mandei o Pix aqui embaixo" e embaixo
       não vinha nada. No atendimento de verdade a imagem vem logo
       depois da confirmação, e é isso que a conversa mostra agora. */
    de: "lia",
    t: 36.5,
    hora: "20:03",
    texto: <QrPix tamanho={340} valor="R$ 49,00" />,
  },
  {
    de: "lia",
    t: 41.5,
    hora: "20:28",
    texto: (
      <>
        Seu pedido <b>saiu para entrega</b> 🛵
        <br />
        Chega em uns 15 minutos!
      </>
    ),
  },
];

/**
 * As legendas de baixo, uma por vez.
 *
 * Com narração elas deixam de explicar e passam a marcar: são três ou
 * quatro palavras que o olho pega sem tirar a atenção da conversa, e que
 * seguram o vídeo para quem assiste sem som -- metade do Instagram.
 * Repetir a frase do locutor por escrito faria o espectador ler e ouvir
 * a mesma coisa, meio segundo fora de sincronia.
 */
const MARCOS = [
  { t: 0.8, texto: "Responde na hora, a qualquer hora" },
  { t: 3.7, texto: "Manda o link primeiro" },
  { t: 11.2, texto: "Quem tem dificuldade, ela anota" },
  { t: 20.2, texto: <>Guarda a observação: <b>sem salada</b></> },
  { t: 25.7, texto: "Confere o bairro e a taxa" },
  { t: 29.7, texto: "Fecha a conta e lê o pedido inteiro" },
  { t: 34.5, texto: "Cria o pedido no mesmo painel" },
  { t: 36.7, texto: "O Pix vem na conversa, pronto para pagar" },
  { t: 41.7, texto: "E avisa quando a moto sai" },
];

const ComALia: React.FC = () => (
  <Quadro>
    <Camada profundidade={0.3}>
      <Passo n={5} texto="E quem chama no WhatsApp?" />
      <TituloMotion linhas={["A Lia atende,", "do oi ao pedido na rua."]} tamanho={82} />
    </Camada>
    <div style={{ marginTop: 30 }}>
      <ConversaDaLia falas={FALAS} altura={940} atrasa={0.5} />
    </div>
    <Legenda marcos={MARCOS} />
  </Quadro>
);

/** O fecho: a marca e o endereço, sem promessa nova. */
const Fecho: React.FC = () => (
  <Quadro>
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        gap: 28,
        textAlign: "center",
      }}
    >
      <Camada profundidade={0.6}>
        <Img src={staticFile("logo-menufacil.svg")} style={{ width: 300 }} />
      </Camada>
      <div style={{ fontSize: 110, fontWeight: 800, letterSpacing: -3.4 }}>
        <span style={{ color: COR.ink }}>Menu </span>
        <span style={{ color: COR.brand }}>Fácil</span>
      </div>
      <div style={{ fontSize: 40, fontWeight: 700, color: COR.muted }}>menufacildelivery.com.br</div>
    </div>

    {/* as duas notas do fecho, baixinhas: é a assinatura dos outros
        vídeos, e não música -- o vídeo segue sem trilha nenhuma */}
    <Sequence from={seg(0.2)} durationInFrames={seg(2.2)}>
      <Audio src={staticFile("sons/fecho.wav")} volume={0.26} />
    </Sequence>
  </Quadro>
);

export const Demonstracao: React.FC = () => (
  <AbsoluteFill style={{ background: COR.bg, fontFamily: FONTE }}>
    <FundoVivo />

    {/* A locução, do primeiro ao último quadro. É ela que manda nos
        tempos: os cortes abaixo foram medidos nas pausas deste arquivo. */}
    <Audio src={staticFile("narracao-demonstracao.mp3")} />

    <Sequence {...quadros(CENA.abre)}>
      <CenaMotion dura={dura(CENA.abre)} semEntrada>
        <Abertura />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.link)}>
      <CenaMotion dura={dura(CENA.link)}>
        <CenaDeCelular
          n={1}
          etapa="O seu link"
          titulo={["Um link,", "o seu cardápio."]}
          apoio="Foto, preço e o que está esgotado — sempre em dia. O cliente abre no navegador, sem baixar aplicativo nenhum."
          /* a captura longa (390x1500), que é o que permite a tela
             escorrer por dentro do aparelho sem o fundo aparecer */
          arquivo="telas/cardapio-longo.png"
          escorre={900}
          imagem={{ w: 1170, h: 4500 }}
          selos={
            <>
              <SeloVidro atrasa={1.6} lado="esquerda" style={{ left: 26, top: 60 }}>
                <Ponto /> Sem baixar app
              </SeloVidro>
              <SeloVidro atrasa={2.6} style={{ right: 26, top: 232 }}>
                <Ponto /> Preço sempre em dia
              </SeloVidro>
            </>
          }
        />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.escolhe)}>
      <CenaMotion dura={dura(CENA.escolhe)}>
        <CenaDeCelular
          n={2}
          etapa="O cliente escolhe"
          titulo={["Ele monta", "do jeito dele."]}
          apoio={
            <>
              Quantidade, opções e observação: <b>sem cebola</b>, <b>ponto da carne</b>, molho à
              parte. Sai escrito na sua comanda.
            </>
          }
          arquivo="telas/04-produto.png"
          /* aqui a câmera entra forte: o campo de observação é um
             detalhe pequeno no pé da tela, e é dele que a narração
             fala */
          zoom={{ para: 1.5, comeca: 1.4, dura: 3.6, sobe: -250 }}
          focos={
            <Foco
              x={0.05}
              y={0.755}
              largura={0.9}
              altura={0.115}
              telaLargura={TELA.largura}
              telaAltura={TELA.altura}
              atrasa={2.6}
              rotulo="A observação dele"
            />
          }
        />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.fecha)}>
      <CenaMotion dura={dura(CENA.fecha)}>
        <CenaDeCelular
          n={3}
          etapa="Fecha o pedido"
          titulo={["Endereço e pagamento,", "na mesma tela."]}
          apoio="Pix na hora pelo QR, cartão na entrega ou dinheiro. A taxa do bairro entra sozinha, e o total fecha antes de confirmar."
          arquivo="telas/07-checkout-endereco.png"
          zoom={{ para: 1.38, comeca: 1.5, dura: 4, sobe: -210 }}
          focos={
            /* O anel pegava só o cabeçalho e o Pix, e o rótulo dizia
               "Pix, cartão ou dinheiro" -- apontava para um e falava de
               três. Agora ele cerca o bloco inteiro de pagamento, até o
               fim do Dinheiro. */
            <Foco
              x={0.04}
              y={0.645}
              largura={0.92}
              altura={0.325}
              telaLargura={TELA.largura}
              telaAltura={TELA.altura}
              atrasa={3.2}
              rotulo="Pix, cartão ou dinheiro"
            />
          }
          /* Sem selos aqui. A câmera aproxima 1,38 nesta cena, e com
             isso qualquer coisa encostada na borda sai pela lateral --
             "Taxa do bairro" aparecia com o T cortado e "Pix na hora"
             virava "Pix na ho". Com o foco e o rótulo laranja dentro da
             tela, os selos só disputavam espaço. */
        />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.chega)}>
      <CenaMotion dura={dura(CENA.chega)}>
        <PainelChega />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.aceita)}>
      <CenaMotion dura={dura(CENA.aceita)}>
        <PainelAceita />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.comanda)}>
      <CenaMotion dura={dura(CENA.comanda)}>
        <PainelComanda />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.lia)}>
      <CenaMotion dura={dura(CENA.lia)} desliza={50}>
        <ComALia />
      </CenaMotion>
    </Sequence>

    <Sequence {...quadros(CENA.marca)}>
      <CenaMotion dura={dura(CENA.marca)}>
        <Fecho />
      </CenaMotion>
    </Sequence>

    {/* As viradas de capítulo, por último para passarem por cima de
        tudo. São três, e só três: a entrada do caminho pelo link, a
        chegada na cozinha e a virada para a Lia. Pôr uma em cada corte
        faria a transição virar o assunto do vídeo. */}
    <Sequence from={seg(CENA.link[0] - 0.3)} durationInFrames={seg(0.62)}>
      <Varredura texto="1 · Pelo link" />
    </Sequence>
    <Sequence from={seg(CENA.chega[0] - 0.3)} durationInFrames={seg(0.62)}>
      <Varredura texto="Na cozinha" />
    </Sequence>
    <Sequence from={seg(CENA.lia[0] - 0.3)} durationInFrames={seg(0.62)}>
      <Varredura texto="2 · Pelo WhatsApp" />
    </Sequence>
  </AbsoluteFill>
);
