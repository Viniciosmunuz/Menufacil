import React from "react";
import { Composition, Still } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont } from "@remotion/google-fonts/Nunito";
import { Lamina2, Lamina3, Lamina4, Lamina5, Lamina6, QUADRO_DA_LAMINA } from "./Carrossel";
import { Comissao1, Comissao2, Comissao3, Comissao4, Comissao5, Comissao6 } from "./CarrosselComissao";
import { Link1, Link2, Link3, Link4, Link5, Link6 } from "./CarrosselLink";
import { Whats1, Whats2, Whats3, Whats4, Whats5, Whats6 } from "./CarrosselWhatsapp";
import { Chamada, QUADROS_DA_CHAMADA } from "./Chamada";
import { DemoBalcao, DURACAO_DEMOBALCAO } from "./DemoBalcao";
import { PostImpressora } from "./PostImpressora";
import { PostSalao } from "./PostSalao";
import { Demonstracao, DURACAO_DEMO } from "./Demonstracao";
import { Comercial, DURACAO_COMERCIAL, PostSistema } from "./Comercial";
import { DURACAO_EM_SEGUNDOS, Explicacao } from "./Explicacao";
import { DURACAO_LIA, Lia } from "./Lia";
import { DURACAO_LIAFALA, LiaFala } from "./LiaFala";
import { DURACAO_PAINEL, PainelDoDia } from "./Painel";
import { DURACAO_HISTORIA, Historia } from "./Historia";
import { DURACAO_PERDIDO, PedidoPerdido } from "./PedidoPerdido";
import { PostCardapio } from "./Post";
import { QUADROS_RESULTADOS, Resultados } from "./Resultados";
import { DURACAO_LINKEDIN, TecnicoLinkedIn } from "./TecnicoLinkedIn";
import { DURACAO_TUTORIAL, Tutorial } from "./Tutorial";
import { FPS } from "./marca";

// A Nunito é a fonte do sistema (src/app/globals.css). Carregada aqui, no
// topo, ela já está pronta quando o primeiro quadro é desenhado -- fonte
// que chega atrasada faz o render sair com a fonte errada.
loadFont();

// A JetBrains Mono é só do vídeo técnico, onde o código ocupa a tela
// inteira. Sem ela o render cai na mono do sistema, que muda de máquina
// para máquina -- e com isso muda onde cada linha de código quebra.
loadMono();

// A serifada italica do video em formato tutorial: e o contraste com a
// sans pesada que carrega aquele estilo.
loadSerif();

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* O story de venda, no molde do patrocinado da concorrencia que
          ele mandou: um recado por cartao, letra enorme, a lista se
          montando e o botao no pe o tempo todo. */}
      {/* A demonstracao gravada no balcao: material dele, em 16:9. As
          outras pecas sao 1080x1920 porque nascem para o story; esta
          nasce de uma filmagem deitada, e cortar para vertical jogaria
          fora justamente os tres aparelhos lado a lado, que sao o
          assunto. */}
      {/* Post de feed, 1080x1350. Duas cores: ele escolhe. */}
      <Composition id="PostImpressora" component={PostImpressora} durationInFrames={90} fps={FPS} width={1080} height={1350} defaultProps={{ tema: "laranja" as const }} />
      <Composition id="PostImpressoraClaro" component={PostImpressora} durationInFrames={90} fps={FPS} width={1080} height={1350} defaultProps={{ tema: "claro" as const }} />
      <Composition id="PostSalao" component={PostSalao} durationInFrames={90} fps={FPS} width={1080} height={1350} defaultProps={{ tema: "claro" as const }} />
      <Composition id="PostSalaoLaranja" component={PostSalao} durationInFrames={90} fps={FPS} width={1080} height={1350} defaultProps={{ tema: "laranja" as const }} />

      <Composition
        id="DemoBalcao"
        component={DemoBalcao}
        durationInFrames={DURACAO_DEMOBALCAO}
        fps={FPS}
        width={1920}
        height={1080}
      />

      <Composition
        id="Historia"
        component={Historia}
        durationInFrames={Math.round(DURACAO_HISTORIA * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* O reel de 15 segundos: o pedido que chega partido em quatro
          mensagens no WhatsApp, e o mesmo pedido inteiro no painel. */}
      <Composition
        id="PedidoPerdido"
        component={PedidoPerdido}
        durationInFrames={Math.round(DURACAO_PERDIDO * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* A demonstracao do sistema: as telas de verdade do cardapio no
          ar, o painel recebendo e a Lia atendendo. So delivery e Lia. */}
      <Composition
        id="Demonstracao"
        component={Demonstracao}
        durationInFrames={Math.round(DURACAO_DEMO * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* O comercial sem voz, feito para chamar o dono de restaurante:
          letra grande e tela de verdade, em 25 segundos. */}
      <Composition id="Chamada" component={Chamada} durationInFrames={QUADROS_DA_CHAMADA} fps={FPS} width={1080} height={1920} />
      {/* A prova: um mês de um restaurante de verdade, em números de
          movimento. Sem valor em dinheiro e sem o nome dele. */}
      <Composition id="Resultados" component={Resultados} durationInFrames={QUADROS_RESULTADOS} fps={FPS} width={1080} height={1920} />
      {/* A imagem de feed do Instagram sobre o sistema, feita das peças
          do comercial. Parada: sai com "remotion still PostSistema". */}
      <Still id="PostSistema" component={PostSistema} width={1080} height={1350} />
      {/* O post da oferta: "me manda o seu cardapio, te devolvo no ar".
          Uma ideia so, para o direct de prospeccao chegar morno.
          Sai com "remotion still PostCardapio". */}
      <Still id="PostCardapio" component={PostCardapio} width={1080} height={1350} />
      {/* O terceiro carrossel: o restaurante que vende pelo WhatsApp, que
          é o caso de Presidente Figueiredo. Mesmo molde do da comissão. */}
      {[Whats1, Whats2, Whats3, Whats4, Whats5, Whats6].map((L, i) => (
        <Still key={i} id={`Whats${i + 1}`} component={L} width={1080} height={1350} />
      ))}
      {/* O quarto carrossel: o que acontece depois que o cardapio vira
          link. Segue um pedido do comeco ao fim, e nao a lista de
          recursos -- essa o primeiro carrossel ja fez. */}
      {[Link1, Link2, Link3, Link4, Link5, Link6].map((L, i) => (
        <Still key={i} id={`Link${i + 1}`} component={L} width={1080} height={1350} />
      ))}
      {/* O segundo carrossel: a conta da comissão do aplicativo de
          delivery. Outro argumento e outra fonte; nada animado. */}
      {[Comissao1, Comissao2, Comissao3, Comissao4, Comissao5, Comissao6].map((L, i) => (
        <Still key={i} id={`Comissao${i + 1}`} component={L} width={1080} height={1350} />
      ))}
      {/* O carrossel: a capa é o PostSistema, e estas são as lâminas 2 a
          6. São composições porque usam as peças animadas do comercial;
          a lâmina é o quadro em que tudo já assentou. */}
      {[Lamina2, Lamina3, Lamina4, Lamina5, Lamina6].map((L, i) => (
        <Composition
          key={i}
          id={`Carrossel${i + 2}`}
          component={L}
          durationInFrames={QUADRO_DA_LAMINA + 1}
          fps={FPS}
          width={1080}
          height={1350}
        />
      ))}
      {/* O comercial do sistema: papel claro, um aparelho em cena, sem
          voz. */}
      <Composition
        id="Comercial"
        component={Comercial}
        durationInFrames={Math.round(DURACAO_COMERCIAL * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* O comercial da Lia: a conversa acontecendo, bolha por bolha. */}
      <Composition
        id="Lia"
        component={Lia}
        durationInFrames={Math.round(DURACAO_LIA * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* A Lia se apresentando, na voz dela: primeira pessoa, rosto na
          tela o tempo todo. */}
      <Composition
        id="LiaFala"
        component={LiaFala}
        durationInFrames={Math.round(DURACAO_LIAFALA * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* O bastidor técnico, para o LinkedIn: quadrado, nas cores do
          sistema, com legenda. Os cortes escuros e o 9:16 que vieram
          antes dele foram substituídos por este. */}
      <Composition
        id="TecnicoLinkedIn"
        component={TecnicoLinkedIn}
        durationInFrames={Math.round(DURACAO_LINKEDIN * FPS)}
        fps={FPS}
        width={1080}
        height={1080}
      />
      {/* O passo a passo de fundo branco, no molde da referência que ele
          mandou: para o Instagram, mostrando os dois caminhos do pedido. */}
      <Composition
        id="Tutorial"
        component={Tutorial}
        durationInFrames={Math.round(DURACAO_TUTORIAL * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* O vídeo em estilo painel: cartões de vidro sobre a comida do
          Papaléguas, no jeito da referência que ele mandou. */}
      <Composition
        id="PainelDoDia"
        component={PainelDoDia}
        durationInFrames={Math.round(DURACAO_PAINEL * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* A primeira versão, chapada sobre fundo branco. Fica aqui porque
          serve para o site, onde o clima é outro. */}
      <Composition
        id="Explicacao"
        component={Explicacao}
        durationInFrames={Math.round(DURACAO_EM_SEGUNDOS * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
