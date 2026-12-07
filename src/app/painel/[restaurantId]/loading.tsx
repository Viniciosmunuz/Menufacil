// O que aparece enquanto a tela do painel carrega.
//
// Sem este arquivo o Next espera o servidor terminar a tela nova antes de
// trocar o que está na frente: quem clica fica olhando a tela anterior,
// parada, por quase um segundo. No navegador a aba girando conta essa
// história; dentro do Menu Fácil PC não há aba nenhuma, e o clique
// parecia não ter funcionado. Foi o que ele notou em 07/12/2026.
//
// Um arquivo só, aqui em cima, serve todas as telas do painel: o menu
// lateral fica onde está e o miolo vira este rascunho. De propósito é
// pouca coisa -- três faixas e quatro cartões, na medida dos de verdade.
// Esqueleto parecido demais com a tela certa faz a pessoa tentar clicar
// no que ainda não existe.
export default function CarregandoPainel() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="h-7 w-48 rounded-control bg-surface-2" />
        <div className="h-4 w-64 rounded-control bg-surface-2" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-card border border-line bg-surface" />
        ))}
      </div>
      <div className="h-64 rounded-card border border-line bg-surface" />
      <span className="sr-only" aria-live="polite">
        Carregando
      </span>
    </div>
  );
}
