import type { SVGProps } from "react";

// Os ícones do menu do painel.
//
// Ele mandou uma folha de referência em 30/11/2026 e pediu "exatamente
// assim": traço arredondado, cantos generosos, tudo no laranja da marca.
// A biblioteca que o painel usa (lucide) é parecida, mas não igual --
// mais angulosa e mais fina --, e numa coluna de dez ícones a diferença
// aparece. Então esta meia dúzia de formas é desenhada aqui.
//
// A regra do conjunto, para quem for acrescentar o próximo:
//   - caixa de 24 por 24, nada encostando na borda (margem de ~3);
//   - traço de 1.9, ponta e emenda redondas, sem preenchimento;
//   - canto de 2 a 2.6 em tudo que é retângulo;
//   - a cor NUNCA vem daqui: vem do `currentColor` de quem usa.
//
// O de Pedidos é o mesmo de antes, redesenhado nesta régua: ele pediu
// para reaproveitar aquele e só deixar no estilo dos outros.

type Props = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Início: quatro quadradinhos, como na folha */
export const IconeInicio = (p: Props) => (
  <Base {...p}>
    <rect x="3.2" y="3.2" width="7.4" height="7.4" rx="2.2" />
    <rect x="13.4" y="3.2" width="7.4" height="7.4" rx="2.2" />
    <rect x="3.2" y="13.4" width="7.4" height="7.4" rx="2.2" />
    <rect x="13.4" y="13.4" width="7.4" height="7.4" rx="2.2" />
  </Base>
);

/** Pedidos: a prancheta de sempre, no traço novo */
export const IconePedidos = (p: Props) => (
  <Base {...p}>
    <path d="M8.6 4.4H6.4A2.2 2.2 0 0 0 4.2 6.6v12.6a2.2 2.2 0 0 0 2.2 2.2h11.2a2.2 2.2 0 0 0 2.2-2.2V6.6a2.2 2.2 0 0 0-2.2-2.2h-2.2" />
    <rect x="8.6" y="2.4" width="6.8" height="4" rx="1.6" />
    <path d="M8.4 11.6h7.2M8.4 15.8h4.6" />
  </Base>
);

/** Salão: garfo e faca */
export const IconeSalao = (p: Props) => (
  <Base {...p}>
    <path d="M7 3.2v4.4a2.6 2.6 0 0 0 5.2 0V3.2" />
    <path d="M9.6 10.2v10.6" />
    <path d="M18.2 3.2c-1.5 1.9-2.4 4.1-2.4 6.3a2.4 2.4 0 0 0 2.4 2.4v8.9" />
  </Base>
);

/** Entregadores: a moto */
export const IconeEntregadores = (p: Props) => (
  <Base {...p}>
    <circle cx="6" cy="16.8" r="3.4" />
    <circle cx="18" cy="16.8" r="3.4" />
    <path d="M9.4 16.8h5.2l-2.8-6.6H9.2" />
    <path d="M11.8 10.2 13.6 6.8h3" />
  </Base>
);

/** Cardápio: o livro aberto da folha */
export const IconeCardapio = (p: Props) => (
  <Base {...p}>
    <path d="M12 7.4v12.4" />
    <path d="M12 7.4C10.3 5.8 8 5 5 5a1.4 1.4 0 0 0-1.4 1.4v9.8c0 .8.6 1.4 1.4 1.4 3 0 5.3.8 7 2.2" />
    <path d="M12 7.4C13.7 5.8 16 5 19 5a1.4 1.4 0 0 1 1.4 1.4v9.8c0 .8-.6 1.4-1.4 1.4-3 0-5.3.8-7 2.2" />
  </Base>
);

/** Restaurante: a lojinha com o toldo */
export const IconeRestaurante = (p: Props) => (
  <Base {...p}>
    <path d="M3.6 9.3 5.5 4.8a1.5 1.5 0 0 1 1.4-.9h10.2c.6 0 1.2.4 1.4.9l1.9 4.5" />
    <path d="M5.1 9.3v9.5a2 2 0 0 0 2 2h9.8a2 2 0 0 0 2-2V9.3" />
    <path d="M3.6 9.3h16.8" />
    <path d="M9.6 20.8v-4a2.4 2.4 0 0 1 4.8 0v4" />
  </Base>
);

/** Totem: a tela no pé */
export const IconeTotem = (p: Props) => (
  <Base {...p}>
    <rect x="3.6" y="3.4" width="16.8" height="12.4" rx="2.4" />
    <path d="M12 15.8v4.8M9.2 20.6h5.6" />
  </Base>
);

/** Pagamentos: a carteira da folha */
export const IconePagamentos = (p: Props) => (
  <Base {...p}>
    <path d="M20.4 10V7.6a2.2 2.2 0 0 0-2.2-2.2H5.8a2.2 2.2 0 0 0-2.2 2.2v8.8a2.2 2.2 0 0 0 2.2 2.2h12.4a2.2 2.2 0 0 0 2.2-2.2V14" />
    <path d="M20.8 10h-3.4a2 2 0 0 0 0 4h3.4z" />
  </Base>
);

/** WhatsApp IA: o balão da folha, com o rabinho embaixo */
export const IconeIa = (p: Props) => (
  <Base {...p}>
    <path d="M12 4.2c-4.4 0-8 3.1-8 7s3.6 7 8 7c.5 0 1-.04 1.5-.12l-2.3 3.1c-.3.4.1.9.5.7 3.5-1.5 8.3-4.6 8.3-10.68 0-3.9-3.6-7-8-7z" />
  </Base>
);

/** Ajustes: a engrenagem (o contorno foi calculado, não traçado no olho) */
export const IconeAjustes = (p: Props) => (
  <Base {...p}>
    <path d="M10.13 2.99L13.87 2.99L13.85 5.46L15.32 6.07L17.05 4.31L19.69 6.95L17.93 8.68L18.54 10.15L21.01 10.13L21.01 13.87L18.54 13.85L17.93 15.32L19.69 17.05L17.05 19.69L15.32 17.93L13.85 18.54L13.87 21.01L10.13 21.01L10.15 18.54L8.68 17.93L6.95 19.69L4.31 17.05L6.07 15.32L5.46 13.85L2.99 13.87L2.99 10.13L5.46 10.15L6.07 8.68L4.31 6.95L6.95 4.31L8.68 6.07L10.15 5.46Z" />
    <circle cx="12" cy="12" r="3.1" />
  </Base>
);

/** Suporte: o fone com microfone da folha */
export const IconeSuporte = (p: Props) => (
  <Base {...p}>
    <path d="M4.6 14.4v-2.3a7.4 7.4 0 0 1 14.8 0v2.3" />
    <rect x="2.6" y="13.2" width="4" height="5.8" rx="2" />
    <rect x="17.4" y="13.2" width="4" height="5.8" rx="2" />
    <path d="M19.4 19v.6a2.4 2.4 0 0 1-2.4 2.4h-2.8" />
  </Base>
);

// ─── admin ────────────────────────────────────────────────────────────

/** Visão geral do admin: as barrinhas */
export const IconeVisaoGeral = (p: Props) => (
  <Base {...p}>
    <rect x="3.2" y="3.2" width="7.4" height="9.4" rx="2.2" />
    <rect x="13.4" y="3.2" width="7.4" height="5.4" rx="2.2" />
    <rect x="3.2" y="15.4" width="7.4" height="5.4" rx="2.2" />
    <rect x="13.4" y="11.4" width="7.4" height="9.4" rx="2.2" />
  </Base>
);

/** Pedidos do admin: a notinha */
export const IconeNota = (p: Props) => (
  <Base {...p}>
    <path d="M5.4 3.6h13.2v16.1l-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5z" />
    <path d="M9 8.4h6M9 12.4h4" />
  </Base>
);

/** Contatos do admin: dois balões */
export const IconeContatos = (p: Props) => (
  <Base {...p}>
    <path d="M15.4 12.6c0 2.9-2.7 5.2-6 5.2-.6 0-1.2-.07-1.7-.2l-3.3 1.3 1-2.7a5 5 0 0 1-2-3.6c0-2.9 2.7-5.2 6-5.2s6 2.3 6 5.2z" />
    <path d="M17 15.4c1.9-.8 3.2-2.5 3.2-4.4 0-2.9-2.7-5.2-6-5.2-1.1 0-2.2.3-3.1.7" />
  </Base>
);

/** Anthropic no admin: a faísca */
export const IconeFaisca = (p: Props) => (
  <Base {...p}>
    <path d="M12 3.4c0 3.6 2.4 6 6 6-3.6 0-6 2.4-6 6 0-3.6-2.4-6-6-6 3.6 0 6-2.4 6-6z" />
    <path d="M18.4 16.2c0 1.5 1 2.5 2.4 2.5-1.5 0-2.4 1-2.4 2.5 0-1.5-1-2.5-2.4-2.5 1.5 0 2.4-1 2.4-2.5z" />
  </Base>
);
