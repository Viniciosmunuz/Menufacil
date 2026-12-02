/**
 * A impressão digital de uma causa de erro.
 *
 * Tudo que muda de um acontecimento para o outro sai: identificadores,
 * números de pedido, horas. O que sobra é "qual é o defeito" -- e é por
 * isso que mil quedas iguais viram uma linha só em `/admin/erros`, em vez
 * de mil linhas e mil avisos no celular.
 *
 * Fica aqui, e não junto do registrador, porque é conta pura: sem banco,
 * sem rede e sem `server-only`, dá para testar em um segundo. O erro que
 * ela pode cometer é dos caros -- juntar duas causas diferentes numa
 * linha esconde um defeito atrás do outro.
 */
export function impressaoDigital(rota: string | null, mensagem: string) {
  const limpa = mensagem
    // Cuid, uuid, hash, token: bolo longo de letras e números. O
    // `(?=[0-9a-z]*\d)` exige ao menos um dígito no meio, e é ele que
    // impede a regra de comer palavra comprida comum -- na primeira prova
    // contra o banco, "desconectado" (doze letras) virava "#", e duas
    // causas diferentes caíam na mesma linha.
    .replace(/\b(?=[0-9a-z]*\d)[0-9a-z]{12,}\b/gi, "#")
    .replace(/\d+/g, "#")
    // "pedido #412" deixaria "##"; um # basta
    .replace(/#+/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return `${rota ?? "?"} ${limpa}`;
}
