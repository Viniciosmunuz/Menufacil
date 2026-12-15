import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { COR, seg } from "./marca";
import { FundoVivo } from "./motion";

/**
 * A demonstração gravada no balcão: o celular do cliente, a impressora e
 * o painel do restaurante, os três na mesma mesa.
 *
 * O material é dele, gravado de verdade. Então o trabalho aqui é o
 * contrário do das outras peças: em vez de construir a cena, **tirar o
 * que atrapalha e apontar o que importa**, sem pisar em cima da
 * filmagem.
 *
 * ## A segunda versão
 *
 * A primeira marcava a impressora e o painel com um anel laranja
 * pulsando. Ele viu e disse que estava estranho, e estava: anel aceso é
 * recurso de tutorial, não de vídeo. Quem edita vídeo não desenha em
 * cima da imagem -- **move a câmera**. Agora a imagem se aproxima da
 * impressora quando o papel sai, desliza até o painel quando o pedido
 * entra, e volta. Mesma função, sem desenho por cima.
 *
 * A legenda também mudou de lugar: era texto no papel branco, embaixo do
 * cartão, e virou legenda dentro do vídeo, como em qualquer filme. O
 * texto dela é a narração, escrita na voz de quem está gravando e
 * mostrando -- quando a voz entrar, a legenda já é o que ele diz.
 *
 * ## O que foi medido, e não chutado
 *
 * Na filmagem: 38,5 s o dedo confirma; 40,5 s "Pedido #1 criado";
 * 43,5 s o papel aparece na impressora; 46 s o pedido entra no painel.
 * Do toque ao papel são 4,5 segundos, e é o número do fecho.
 */

export const { fontFamily: GROTESCA } = loadBricolage("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"],
});

/** Os seis primeiros segundos são a mesa parada: ficam fora. */
const INICIO_FONTE = 6.0;
const FIM_FONTE = 52.6;
const ABERTURA = 2.6;
const FILME = FIM_FONTE - INICIO_FONTE;
const FECHO = 4.4;
const FIM_DO_FILME = ABERTURA + FILME;

export const DURACAO_DEMOBALCAO = seg(ABERTURA + FILME + FECHO);

/** de um tempo da filmagem para o tempo do vídeo pronto */
const emCena = (sFonte: number) => sFonte - INICIO_FONTE + ABERTURA;

const SUAVE = Easing.bezier(0.22, 1, 0.36, 1);

/**
 * O cartão onde a filmagem vive.
 *
 * Maior que na primeira versão: com a legenda dentro do vídeo, a margem
 * de baixo deixou de ter função, e a filmagem pôde crescer. O papel da
 * marca vira uma moldura fina em volta, em vez de meia tela vazia.
 */
const CARD = { x: 240, y: 135, l: 1440, a: 810 };

/**
 * Onde cada aparelho está no quadro, em fração. Medido num quadro cheio
 * com grade, aos 46,2 s. A câmera não se mexe na filmagem inteira, então
 * uma medição serve para o vídeo todo.
 */
/**
 * As duas marcacoes, medidas num quadro de 1280x720 com grade de 40 px,
 * aos 47 s -- com o papel ja fora e o pedido ja no painel.
 *
 * Nao e o aparelho inteiro que vai marcado, e a coisa que acabou de
 * acontecer nele: o papel, e a linha do pedido. Duas razoes. Marcar o
 * celular do painel e impossivel de fazer direito -- ele esta deitado
 * para tras E torto, entao em perspectiva ele e um quadrilatero, e
 * nenhum retangulo, nem girado, encosta nos quatro cantos: sobra de um
 * lado e corta do outro. E um retangulo pequeno, sobre um pedaco plano,
 * fecha certinho e ainda e mais discreto do que um que abraca o
 * aparelho todo.
 *
 * O giro de 11 graus do pedido foi lido na propria linha de texto do
 * painel: "#1 Jose vinicios" desce 35 px em 175 px de largura.
 */
const PAPEL = { x: 542 / 1280, y: 192 / 720, l: 168 / 1280, a: 150 / 720, giro: 0 };
const PEDIDO = { x: 892 / 1280, y: 204 / 720, l: 262 / 1280, a: 92 / 720, giro: 11 };

const aparece = (t: number, de: number, ate: number, some?: number, fim?: number) => {
  const entra = interpolate(t, [de, ate], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE });
  if (some === undefined) return entra;
  const sai = interpolate(t, [some, fim ?? some + 0.4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return entra * sai;
};

/**
 * A filmagem, parada.
 *
 * Teve uma versao com aproximacao de camera nos dois momentos. Ele viu e
 * cortou, com razao: a origem e 1280x720, ja esticada ate 1440 aqui, e
 * fechar mais 1,5x levava a quase o dobro -- a imagem amolecia na hora
 * exata em que o espectador mais precisa enxergar. Quem aponta agora e o
 * anel, que nao custa nitidez nenhuma.
 */
const Filme: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const entrada = interpolate(t, [ABERTURA, ABERTURA + 0.8], [0.975, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <div
      style={{
        position: "absolute",
        left: CARD.x,
        top: CARD.y,
        width: CARD.l,
        height: CARD.a,
        borderRadius: 20,
        overflow: "hidden",
        scale: String(entrada),
        boxShadow: "0 54px 100px -30px rgba(29,32,38,0.38), 0 10px 26px -12px rgba(29,32,38,0.2)",
      }}
    >
      <Sequence from={seg(ABERTURA)} layout="none">
        <OffthreadVideo
          src={staticFile("demo-balcao.mp4")}
          trimBefore={seg(INICIO_FONTE)}
          trimAfter={seg(FIM_FONTE)}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </Sequence>
    </div>
  );
};

/**
 * O anel que aponta o aparelho.
 *
 * A primeira versao usava o Foco de motion.tsx: traco grosso, halo
 * pulsando e sem saida -- uma vez aceso, ficava ate o fim. Este e o
 * mesmo recado em voz baixa: um fio de 3 px, sem pulso, que entra
 * crescendo de leve e **sai** quando o assunto passa.
 */
const Anel: React.FC<{
  area: { x: number; y: number; l: number; a: number; giro: number };
  de: number;
  ate: number;
}> = ({ area, de, ate }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const v = aparece(t, de, de + 0.45, ate - 0.45, ate);
  if (v <= 0.001) return null;
  const cresce = interpolate(t, [de, de + 0.55], [1.045, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <div
      style={{
        position: "absolute",
        left: CARD.x + area.x * CARD.l,
        top: CARD.y + area.y * CARD.a,
        width: area.l * CARD.l,
        height: area.a * CARD.a,
        border: `3px solid ${COR.brand}`,
        borderRadius: 14,
        opacity: v * 0.92,
        transform: `rotate(${area.giro}deg) scale(${cresce})`,
        pointerEvents: "none",
      }}
    />
  );
};

/** A abertura: a cúpula e uma linha. */
const Abertura: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const v = aparece(t, 0.15, 0.9, ABERTURA - 0.45, ABERTURA);
  const sobe = interpolate(t, [0.15, 1.1], [26, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: v, translate: `0px ${sobe}px` }}>
      <Img src={staticFile("logo-menufacil.svg")} style={{ width: 118, marginBottom: 34 }} />
      <div style={{ fontFamily: GROTESCA, fontWeight: 800, fontSize: 70, color: COR.ink, letterSpacing: -1.6, textAlign: "center", lineHeight: 1.1 }}>
        Do link do cliente
        <br />
        ao <span style={{ color: COR.brand }}>papel no balcão</span>
      </div>
    </AbsoluteFill>
  );
};

/**
 * A narração, em legenda dentro do vídeo.
 *
 * Escrita na voz de quem gravou e está mostrando: é ele falando, não um
 * letreiro de propaganda. Quando a voz entrar, estas mesmas linhas são o
 * que ele diz, e os tempos passam a sair do áudio medido.
 */
const FALA: { de: number; ate: number; texto: string }[] = [
  { de: 3.4, ate: 6.74, texto: "Deixa eu te mostrar como um pedido entra no Menu Fácil." },
  { de: 6.76, ate: 11.56, texto: "O celular do cliente, a impressora do balcão e o painel do restaurante." },
  { de: 11.61, ate: 16.28, texto: "O cliente abre o link. Não baixa aplicativo, não cria conta." },
  { de: 16.3, ate: 18.73, texto: "Escolhe o que quer, do jeito dele." },
  { de: 18.76, ate: 21.46, texto: "O preço vai fechando enquanto ele escolhe." },
  { de: 21.5, ate: 23.82, texto: "No carrinho, ele confere tudo." },
  { de: 24.69, ate: 26.65, texto: "Põe o nome e o WhatsApp." },
  { de: 27.51, ate: 29.8, texto: "O endereço, e como vai pagar." },
  { de: 30.67, ate: 33.73, texto: "Nada disso o restaurante vai digitar depois." },
  { de: 34.6, ate: 35.8, texto: "E confirma." },
  { de: 36.9, ate: 39.06, texto: "Pronto. O pedido nasceu." },
  { de: 39.6, ate: 42.72, texto: "Olha a impressora: o papel já está saindo." },
  { de: 42.9, ate: 47.47, texto: "E no painel o pedido aparece: nome, endereço e valor." },
  { de: 47.7, ate: 52.45, texto: "Do toque do cliente ao papel na mão da cozinha: quatro segundos e meio." },
];

const Legenda: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const atual = FALA.find((f) => t >= f.de - 0.25 && t <= f.ate + 0.25);
  if (!atual) return null;
  const v = aparece(t, atual.de - 0.2, atual.de + 0.18, atual.ate - 0.18, atual.ate + 0.2);
  // a ultima frase comeca sobre a filmagem e termina sobre o papel
  // branco do fecho: ali ela troca de cor, senao sumiria
  const noCartao = t >= FIM_DO_FILME;

  return (
    <div
      style={{
        position: "absolute",
        left: CARD.x + 110,
        top: noCartao ? 1080 - 132 : CARD.y + CARD.a - 128,
        width: CARD.l - 220,
        textAlign: "center",
        opacity: v,
        fontFamily: GROTESCA,
        fontWeight: 600,
        fontSize: 36,
        lineHeight: 1.26,
        color: noCartao ? COR.muted : "#ffffff",
        textShadow: noCartao ? "none" : "0 2px 10px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.95)",
      }}
    >
      {atual.texto}
    </div>
  );
};

/** O fecho: a marca, e mais nada. */
const Fecho: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const v = aparece(t, FIM_DO_FILME, FIM_DO_FILME + 0.6);
  const sobe = interpolate(t, [FIM_DO_FILME, FIM_DO_FILME + 0.9], [24, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: v, translate: `0px ${sobe}px` }}>
      <Img src={staticFile("logo-menufacil.svg")} style={{ width: 150 }} />
      <div style={{ fontFamily: GROTESCA, fontWeight: 800, fontSize: 92, color: COR.ink, letterSpacing: -2.6, marginTop: 34 }}>
        Menu <span style={{ color: COR.brand }}>Fácil</span>
      </div>
      <div style={{ fontFamily: GROTESCA, fontWeight: 600, fontSize: 36, color: COR.muted, marginTop: 20 }}>menufacildelivery.com.br</div>
    </AbsoluteFill>
  );
};

export const DemoBalcao: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const vFilme = aparece(t, ABERTURA, ABERTURA + 0.35, FIM_DO_FILME - 0.5, FIM_DO_FILME);

  return (
    <AbsoluteFill>
      <FundoVivo />

      {t < ABERTURA + 0.2 && <Abertura />}

      <AbsoluteFill style={{ opacity: vFilme }}>
        <Filme />

        {/* a sombra que segura a legenda: sem ela, letra branca sobre a
            madeira clara da mesa some em alguns quadros */}
        <div
          style={{
            position: "absolute",
            left: CARD.x,
            top: CARD.y + CARD.a - 300,
            width: CARD.l,
            height: 300,
            borderRadius: "0 0 20px 20px",
            background: "linear-gradient(to bottom, rgba(10,12,16,0) 0%, rgba(10,12,16,0.5) 62%, rgba(10,12,16,0.68) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* a marca fica no canto do vídeo, pequena, como assinatura */}
        <Img
          src={staticFile("logo-menufacil.svg")}
          style={{ position: "absolute", left: CARD.x + CARD.l - 104, top: CARD.y + 40, width: 58, opacity: 0.95 }}
        />

        <Anel area={PAPEL} de={emCena(43.5)} ate={emCena(48.0)} />
        <Anel area={PEDIDO} de={emCena(46.0)} ate={emCena(51.0)} />
      </AbsoluteFill>

      {t > FIM_DO_FILME - 0.3 && <Fecho />}

      <Legenda />

      <Audio src={staticFile("narracao.wav")} />

      {/*
        O sino do balcao, no segundo em que o pedido cai no painel.
        E o arquivo do proprio sistema -- public/som-sino.wav do Menu
        Facil, que e o SOM_PADRAO de aviso-local.ts -- e nao um som
        qualquer: quem ja usa reconhece, e quem nao usa esta ouvindo o
        que vai ouvir no balcao dele.
        Vem a 0,3 do volume. Cheio ele bate em -0,1 dB, acima do pico da
        voz, e assustaria em vez de avisar.
      */}
      <Sequence from={seg(emCena(46.0))} layout="none">
        <Audio src={staticFile("som-sino.wav")} volume={0.3} />
      </Sequence>
    </AbsoluteFill>
  );
};
