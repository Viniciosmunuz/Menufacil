"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

// Pedido novo aparece sozinho: a tela pergunta ao servidor, de dez em dez
// segundos, um resumo do que está aberto, e se atualiza quando o resumo
// muda. É isto que tirou a espera de até um minuto entre o cliente
// confirmar e o pedido surgir no balcão.
//
// Era um canal aberto (SSE), com uma função do servidor de pé o tempo todo
// por tela aberta. Isso estourou a memória da conta na Vercel em 15/11/2026
// e o projeto inteiro corria o risco de ser pausado -- cardápio fora do ar.
// A pergunta curta custa um centésimo e o balcão não sente: dez segundos no
// pior caso, e na hora quando alguém volta para a tela.
//
// O <AutoRefresh /> que fica ao lado continua de reserva: se a pergunta
// falhar (internet ruim), o painel ainda se atualiza sozinho.

/** de quanto em quanto tempo a tela pergunta se mudou alguma coisa */
const INTERVALO_MS = 10_000;

/**
 * Um minuto de folga depois da hora de abrir.
 *
 * O relógio do navegador e o do servidor não batem no segundo, e
 * acordar meio minuto antes faria a tela recarregar e continuar
 * fechada -- aí ela esperaria o dia seguinte para tentar de novo.
 */
const FOLGA_AO_ABRIR_MS = 60_000;

export function OrdersLive({
  restaurantId,
  aberto = true,
  minutosAteAbrir = null,
}: {
  restaurantId: string;
  /**
   * Fechado, a tela não pergunta nada ao servidor.
   *
   * A Neon cobra tempo de banco acordado e só adormece depois de cinco
   * minutos sem consulta; perguntando de dez em dez segundos, o banco
   * nunca dormia, e com o Menu Fácil PC aberto no balcão isso rodava a
   * noite inteira. Em 30/11/2026 tinha comido 80% da franquia do mês.
   *
   * E não se perde nada: com o restaurante fechado não entra pedido
   * pelo link -- o cardápio recusa e a Lia avisa --, então não há o que
   * o sino anunciaria.
   *
   * O padrão é `true` para as telas que ainda não passam o estado
   * continuarem como eram.
   */
  aberto?: boolean;
  /** quanto falta para abrir, para a tela voltar sozinha na hora */
  minutosAteAbrir?: number | null;
}) {
  const router = useRouter();
  const [ligado, setLigado] = useState(false);

  useEffect(() => {
    let vivo = true;
    let anterior: string | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let perguntando = false;

    const perguntar = async () => {
      if (!vivo || perguntando) return;
      perguntando = true;
      try {
        const r = await fetch(`/api/painel/${restaurantId}/eventos`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const { retrato } = (await r.json()) as { retrato: string };
        if (!vivo) return;
        setLigado(true);
        // a primeira resposta só serve de ponto de partida
        if (anterior !== null && retrato !== anterior) router.refresh();
        anterior = retrato;
      } catch {
        // sem internet agora: a próxima volta tenta de novo
        if (vivo) setLigado(false);
      } finally {
        perguntando = false;
      }
    };

    const volta = async () => {
      await perguntar();
      if (vivo) timer = setTimeout(volta, INTERVALO_MS);
    };

    if (aberto) {
      void volta();
    } else {
      // Fechado: uma pergunta só, para a tela nascer certa, e nada mais.
      //
      // Daí em diante só três coisas acordam o painel: alguém voltar
      // para a tela, o dono abrir no botão (que recarrega a página
      // sozinho) e a hora de abrir chegar.
      void perguntar();
    }

    // voltou para a tela depois de um tempo: não espera a próxima volta
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void perguntar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);

    /**
     * A hora de abrir, marcada uma vez.
     *
     * Em vez de perguntar a noite toda para descobrir que abriu, a tela
     * dorme até a hora e aí recarrega: o `isOpenNow` do servidor vira
     * `true`, o `aberto` chega `true` aqui, e o laço volta a rodar.
     *
     * Quem abre no botão não depende disto -- aquilo já recarrega a
     * página na hora.
     */
    let despertador: ReturnType<typeof setTimeout> | null = null;
    if (!aberto && minutosAteAbrir !== null && minutosAteAbrir > 0) {
      despertador = setTimeout(() => {
        if (vivo) router.refresh();
      }, minutosAteAbrir * 60_000 + FOLGA_AO_ABRIR_MS);
    }

    return () => {
      vivo = false;
      if (timer) clearTimeout(timer);
      if (despertador) clearTimeout(despertador);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [restaurantId, router, aberto, minutosAteAbrir]);

  // a tela não muda de forma por causa disto; o estado serve para o título
  return <span hidden data-ao-vivo={ligado ? "sim" : "nao"} />;
}
