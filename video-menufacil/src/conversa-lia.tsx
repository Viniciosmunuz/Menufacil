import React from "react";
import { Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { Bolha, Digitando, JanelaWhats } from "./lia-pecas";
import { COR, FONTE } from "./marca";

/**
 * A conversa inteira, rolando sozinha como no telefone.
 *
 * O vídeo anterior mostrava quatro bolhas e cortava. Mas a Lia não é
 * uma saudação automática: ela anota o pedido, confere o bairro, soma a
 * taxa, manda o Pix e avisa quando a moto sai. Isso só se prova vendo a
 * conversa do "boa noite" até o pedido na rua -- e uma conversa dessas
 * não cabe parada numa tela.
 *
 * **A rolagem é o próprio layout, e não uma conta.** A primeira versão
 * somava a altura declarada de cada bolha para saber quanto deslocar, e
 * errava: o texto quebra em mais linhas do que a gente estima, e a
 * última bolha saía cortada pela borda de baixo -- justo a que o
 * espectador está lendo. Agora a pilha é ancorada no fundo da janela e
 * só carrega as bolhas que já chegaram: a mais nova fica sempre inteira
 * à vista, e as velhas somem por cima, como no WhatsApp. Sem medir nada,
 * e sem jeito de errar.
 */

const ENTRE = 20;

export type Fala = {
  de: "cliente" | "lia";
  /** quando a bolha entra, em segundos desta cena */
  t: number;
  hora: string;
  texto: React.ReactNode;
  /** segundos de "digitando" antes dela (só do lado da Lia) */
  digita?: number;
};

export const ConversaDaLia: React.FC<{
  falas: Fala[];
  /** altura visível do corpo da conversa */
  altura: number;
  atrasa?: number;
}> = ({ falas, altura, atrasa = 0.4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const agora = frame / fps;

  // Só o que já chegou entra no layout. Bolha futura com opacidade zero
  // continuaria ocupando o seu lugar, e a pilha ancorada no fundo subiria
  // antes da hora -- a conversa começaria pelo meio.
  const chegaram = falas.filter((f) => agora >= f.t);
  const digitando = falas.find((f) => f.digita && agora >= f.t - f.digita && agora < f.t);

  return (
    <JanelaWhats atrasa={atrasa}>
      <div
        style={{
          height: altura,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          gap: ENTRE,
        }}
      >
        {chegaram.map((f) => (
          <Bolha key={f.t} de={f.de} atrasa={f.t} hora={f.hora}>
            {f.texto}
          </Bolha>
        ))}
        {digitando && <Digitando atrasa={digitando.t - (digitando.digita ?? 0)} some={digitando.t} />}
      </div>

      {/* O som de cada bolha, no quadro em que ela entra.
          A tela é a do cliente, então o lado dele soa como mensagem
          enviada e a Lia como mensagem recebida -- o contrário disso
          soa errado mesmo sem a pessoa saber dizer por quê. */}
      {falas.map((f) => (
        <Sequence key={`som-${f.t}`} from={Math.round(f.t * fps)} durationInFrames={Math.round(0.5 * fps)}>
          <Audio src={staticFile(f.de === "cliente" ? "sons/sai.wav" : "sons/chega.wav")} volume={0.32} />
        </Sequence>
      ))}
    </JanelaWhats>
  );
};

/**
 * A linha que diz, por fora, o que a Lia acabou de fazer.
 *
 * Quem assiste não vai ler a conversa inteira: lê a legenda e confere na
 * bolha. Uma de cada vez, trocando junto com a conversa.
 */
export const Legenda: React.FC<{ marcos: { t: number; texto: React.ReactNode }[] }> = ({
  marcos,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const agora = frame / fps;

  const atual = [...marcos].reverse().find((m) => agora >= m.t);
  if (!atual) return null;

  const entrou = agora - atual.t;
  const opacidade = interpolate(entrou, [0, 0.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <p
      style={{
        margin: "28px 0 0",
        fontFamily: FONTE,
        fontSize: 36,
        fontWeight: 700,
        lineHeight: 1.35,
        color: COR.ink,
        opacity: opacidade,
        translate: `0px ${(1 - opacidade) * 12}px`,
      }}
    >
      {atual.texto}
    </p>
  );
};
