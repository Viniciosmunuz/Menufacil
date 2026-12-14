"use client";

import { Download, Printer } from "lucide-react";
import { useSyncExternalStore } from "react";

import { buttonClasses } from "@/components/ui/button";

/**
 * A ponte que o Menu Fácil Celular instala na página.
 *
 * Ela só existe quando o painel está aberto dentro do aplicativo. No
 * computador e no navegador do celular não há nada aqui, e é assim que
 * sabemos onde estamos.
 */
declare global {
  interface Window {
    MenuFacilCelular?: { ajustes?: () => void };
  }
}

// A ponte nasce com a página e não muda depois, então não há o que
// escutar. O servidor, que não tem janela, responde sempre que não está
// no aplicativo -- e é essa a primeira pintura, igual nos dois lados.
const nadaMuda = () => () => {};
const aqui = () => typeof window.MenuFacilCelular?.ajustes === "function";
const noServidor = () => false;

/**
 * Dentro do aplicativo, a porta para a tela da impressora.
 *
 * Fora dele, o botão de baixar. Nunca os dois: quem já está no aplicativo
 * não tem o que baixar, e quem está no computador não tem impressora
 * Bluetooth para ajustar.
 *
 * Esta é a única porta que existe com a impressão funcionando. O aviso na
 * barra de notificação só aparece com ela parada, e a tela da primeira vez
 * não volta -- sem este botão, trocar de impressora ou de tamanho de papel
 * exigia desinstalar o aplicativo.
 */
export function BotaoCelular({ url }: { url: string }) {
  const noAplicativo = useSyncExternalStore(nadaMuda, aqui, noServidor);

  if (noAplicativo) {
    return (
      <button
        type="button"
        onClick={() => window.MenuFacilCelular?.ajustes?.()}
        className={buttonClasses("primary", "md")}
      >
        <Printer className="size-4" aria-hidden="true" />
        Impressora deste celular
      </button>
    );
  }

  return (
    <a href={url} className={buttonClasses("primary", "md")}>
      <Download className="size-4" aria-hidden="true" />
      Baixar
    </a>
  );
}
