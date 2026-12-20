// O nome do cliente na lista de pedidos do painel: só os dois primeiros.
//
// Pedido dele em 20/12/2026: "Ana Paula Ribeiro dos Santos" enchia a
// linha e empurrava o resto. Na lista basta reconhecer a pessoa; o nome
// inteiro continua no pedido aberto.
//
// As partículas do meio (da, de, do, das, dos, e) não contam como nome:
// "Maria da Silva" vira "Maria Silva", e não "Maria da", que não diz nada.

const PARTICULAS = new Set(["da", "de", "do", "das", "dos", "e", "d'"]);

export function doisPrimeirosNomes(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length <= 2) return partes.join(" ");
  const [primeiro, ...resto] = partes;
  const segundo = resto.find((p) => !PARTICULAS.has(p.toLowerCase()));
  return segundo ? `${primeiro} ${segundo}` : primeiro;
}
