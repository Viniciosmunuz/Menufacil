import { MarcaCarregando } from "@/components/brand/carregando";

// A entrada no sistema.
//
// Entre acertar a senha e ver os pedidos há três idas ao servidor: a que
// confere a senha, a que descobre qual é o restaurante da conta e a que
// monta o painel. Até aqui isso era tela parada -- e quem abre o Menu
// Fácil PC já logado via o branco da janela até a primeira resposta
// chegar da Virgínia.
//
// Agora é a marca. Esta tela cobre o painel inteiro, menu lateral
// incluído (o outro `loading` só troca o miolo, de uma tela para outra),
// e vale também na primeira abertura: o Next manda este pedaço na frente
// e o conteúdo logo atrás, no mesmo carregamento.
//
// Pedido dele em 07/12/2026: "seria legal quando entrasse no sistema, se
// tiver o atraso, se tivesse essa tela de carregamento".
export default function EntrandoNoPainel() {
  return (
    <main className="grid min-h-dvh place-items-center px-4" role="status" aria-live="polite">
      <MarcaCarregando id="entrada" className="h-20 w-auto sm:h-24" />
      <span className="sr-only">Carregando</span>
    </main>
  );
}
