/**
 * As paletas do sistema.
 *
 * As cores vivem no `globals.css` como fichas (`--color-bg`,
 * `--color-brand`...), e cada tema troca o valor delas por uma classe.
 * Aqui fica só a lista: qual classe cada tema usa e como ele se mostra na
 * tela de Configurações. Nenhum componente conhece hex -- quem pinta é o
 * CSS, como no `.tema-entregador`.
 *
 * O tema do restaurante vale no painel do dono e no cardápio dele. Não
 * vale no admin, na página de venda nem nas telas de impressão: papel é
 * branco.
 */
export type Tema = {
  /** o que fica guardado no banco */
  chave: string;
  nome: string;
  /** uma linha, para o dono saber o que está escolhendo */
  descricao: string;
  /** a classe do globals.css; o padrão não precisa de nenhuma */
  classe: string;
  /** as três cores da amostra: fundo, cartão e ação */
  amostra: { fundo: string; cartao: string; acao: string; texto: string };
};

export const TEMAS: Tema[] = [
  {
    chave: "padrao",
    nome: "Menu Fácil",
    descricao: "Branco, vermelho e creme, com o amarelo de apoio.",
    classe: "",
    amostra: { fundo: "#ffffff", cartao: "#f9e6d5", acao: "#b43e2c", texto: "#362520" },
  },
  {
    chave: "brasa",
    nome: "Brasa",
    descricao: "Preto, branco e vermelho. Para quem tem marca escura.",
    classe: "tema-brasa",
    amostra: { fundo: "#0a0a0c", cartao: "#1c1c21", acao: "#e11d2f", texto: "#f6f6f7" },
  },
];

export const TEMA_PADRAO = TEMAS[0];

export function acharTema(chave: string | null | undefined): Tema {
  return TEMAS.find((t) => t.chave === chave) ?? TEMA_PADRAO;
}

/**
 * A classe que pinta a tela. Vazia no tema padrão -- e de propósito: assim
 * quem nunca escolheu nada continua exatamente como estava.
 */
export function classeDoTema(chave: string | null | undefined): string {
  return acharTema(chave).classe;
}

export function temaValido(chave: unknown): chave is string {
  return typeof chave === "string" && TEMAS.some((t) => t.chave === chave);
}
