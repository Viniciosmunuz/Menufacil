// A cor dos ícones do painel, num lugar só.
//
// Pedido dele em 30/11/2026, olhando a tela de Início: um pouco de cor
// dentro dos cartões, não nos botões -- e valendo para o sistema inteiro,
// não para uma tela. Os tons moram aqui para que "o troféu é âmbar" seja
// uma decisão tomada uma vez, e não a mesma classe repetida em dez
// arquivos até alguém escrever um laranja diferente.
//
// A regra que isto NÃO quebra: desde 16/11/2026 o laranja da marca é do
// que se toca, e gastá-lo em enfeite tira força dos botões de verdade.
// Por isso ícone de conteúdo não usa `brand` -- ele continua reservado
// para o botão, para o link e para a seção aberta no menu.
//
// Água e uva são as duas sem recado (ver o globals.css): existem para os
// assuntos que não são "deu certo", "cuidado" nem "deu errado", e que
// antes ficavam cinza por falta de uma cor que não mentisse.

export type Tom = "brand" | "info" | "success" | "warning" | "danger" | "agua" | "uva";

/** a cor no próprio elemento (um <span> em volta do ícone) */
export const TOM_DO_ICONE: Record<Tom, string> = {
  brand: "text-brand",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  agua: "text-agua",
  uva: "text-uva",
};

/**
 * A cor no ícone de dentro, quando o elemento de fora já pinta o texto.
 *
 * É o caso do menu: o item inteiro é um link com cor própria, e sem
 * alcançar o `svg` por dentro a cor do ícone seria vencida pela do
 * texto. Um pouco mais lavada de propósito -- ali a cor acompanha, não
 * chama.
 */
export const TOM_DO_SVG: Record<Tom, string> = {
  brand: "[&_svg]:text-brand/70",
  info: "[&_svg]:text-info/80",
  success: "[&_svg]:text-success/80",
  warning: "[&_svg]:text-warning/90",
  danger: "[&_svg]:text-danger/75",
  agua: "[&_svg]:text-agua/85",
  uva: "[&_svg]:text-uva/85",
};
