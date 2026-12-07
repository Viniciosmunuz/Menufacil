import { MarcaCarregando } from "@/components/brand/carregando";

// O que aparece enquanto a tela do painel carrega.
//
// Sem este arquivo o Next espera o servidor terminar a tela nova antes de
// trocar o que está na frente: quem clica fica olhando a tela anterior,
// parada, por quase um segundo. No navegador a aba girando conta essa
// história; dentro do Menu Fácil PC não há aba nenhuma, e o clique
// parecia não ter funcionado. Foi o que ele notou em 07/12/2026.
//
// Um arquivo só, aqui em cima, serve todas as telas do painel: o menu
// lateral fica onde está e o miolo vira a marca.
export default function CarregandoPainel() {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status" aria-live="polite">
      <MarcaCarregando id="miolo" />
      <span className="sr-only">Carregando</span>
    </div>
  );
}
