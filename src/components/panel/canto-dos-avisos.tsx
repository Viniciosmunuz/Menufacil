"use client";

import { useEffect, useRef, useState } from "react";

import { AvisosDaIa } from "./avisos-da-ia";
import { AvisosDeMensagem } from "./avisos-de-mensagem";
import { assinarFila, type ChamadoNaFila, type RecadoNaFila } from "./fila-ao-vivo";

/**
 * O canto de baixo do painel, onde os avisos sobem.
 *
 * ## Por que ele saiu da tela de Pedidos
 *
 * O canto morava dentro do bloco de impressão, que só existe em Pedidos.
 * Quem passava a noite na aba Balcão não via a Lia chamando ninguém nem
 * recado de cliente -- e é justamente quem está no balcão que atende. O
 * mesmo defeito que o sino tinha antes de 30/11/2026, pela mesma causa:
 * o aviso era da tela, e não da casa.
 *
 * Agora o canto é do painel inteiro, montado no layout. Pedidos continua
 * pondo as vias de "pedido novo" aqui dentro, por portal, então a tela
 * dele não mudou de aparência em nada -- mudou só quem é o dono da
 * caixa.
 *
 * ## Aparece uma vez, e continua aparecendo
 *
 * Como o layout não desmonta ao trocar de aba, o aviso não nasce de
 * novo a cada ida e volta: sobe uma vez e fica até alguém tocar nele.
 * Era o que ele pediu -- "aparece 1, mas se a pessoa não tiver apertado
 * e entrar na aba pedidos, aparece".
 *
 * ## O primeiro retorno é a linha de base, não aviso
 *
 * Os dois avisos guardam, ao montar, o que já estava esperando, para que
 * abrir o painel depois do almoço não despeje no canto a manhã inteira.
 * Aqui eles só são montados quando a primeira resposta chega: assim a
 * linha de base é o que havia naquele instante. Montá-los antes, com
 * lista vazia, faria tudo que já esperava virar aviso 30 segundos
 * depois.
 */

/** onde a tela de Pedidos encaixa as vias de pedido novo */
export const CANTO_DOS_AVISOS = "mf-canto-dos-avisos";

export function CantoDosAvisos({ restaurantId, base }: { restaurantId: string; base: string }) {
  // null = ainda não perguntamos.
  const [chamados, setChamados] = useState<ChamadoNaFila[] | null>(null);
  const [recados, setRecados] = useState<RecadoNaFila[] | null>(null);

  // a fila entrega listas novas a cada volta do relógio; trocar o estado
  // por uma lista de conteúdo igual faria o React repintar à toa
  const anterior = useRef("");

  useEffect(() => {
    // O relógio começa a contar aqui, fora do render: é a hora em que
    // este painel abriu, e é ela que separa chamado novo de atraso.
    const abertoEm = Date.now();
    return assinarFila(restaurantId, (fila) => {
      const agora = JSON.stringify([fila.chamados, fila.recados]);
      if (agora === anterior.current) return;
      anterior.current = agora;
      setChamados((fila.chamados ?? []).filter((c) => Date.parse(c.desde) >= abertoEm));
      setRecados(fila.recados ?? []);
    });
  }, [restaurantId]);

  return (
    <div
      role="status"
      aria-live="polite"
      // Vazio ele continua na página, e por isso não pode receber
      // toque: a tira do safe-area do iPhone daria a ele altura própria
      // no pé da tela, bem onde ficam os botões da barra de baixo. O
      // toque atravessa a caixa e só para no que tem aviso dentro.
      className="pointer-events-none fixed inset-x-4 bottom-[var(--mf-canto,6rem)] z-50 flex flex-col gap-2 pb-[env(safe-area-inset-bottom)] [&>*]:pointer-events-auto sm:inset-x-auto sm:right-6 sm:w-96 lg:bottom-[var(--mf-canto-lg,1.5rem)]"
    >
      {/* o recado fica em cima do pedido: pedido novo é dinheiro parado
          esperando um toque, recado é recado */}
      {/* Só os chamados nascidos depois de o painel abrir. O aviso tem
          linha de base própria -- o que estava na lista quando ele montou
          não vira novidade --, e amarrá-la à primeira resposta da rede
          dava um resultado errado: quem chamasse enquanto a resposta
          vinha era guardado como atraso e nunca aparecia. Por hora não
          tem esse furo, e o atraso da manhã continua fora, que é o que a
          regra sempre quis dizer. */}
      <AvisosDaIa restaurantId={restaurantId} chamados={chamados ?? []} />
      {recados && <AvisosDeMensagem mensagens={recados} base={base} />}
      {/* as vias de pedido novo, postas aqui pela tela de Pedidos.
          Sem `contents`: a caixa precisa existir de verdade para o toque
          voltar a valer nela, e some sozinha enquanto não tem nada. */}
      <div id={CANTO_DOS_AVISOS} className="flex flex-col gap-2 empty:hidden" />
    </div>
  );
}
