// O nome que o banco do cliente mostra na hora de pagar.
//
// O "copia e cola" do Pix é um BR Code: pedaços no formato
// ID (2 dígitos) + tamanho (2 dígitos) + valor. O campo 59 é o nome de
// quem recebe, e é dele que o aplicativo do banco tira o que aparece na
// tela de confirmação.
//
// Por que ler daqui e não de um campo do painel: no 100% Delivery quem
// recebe é a conta do Mercado Pago, e esse nome ninguém digitou em lugar
// nenhum -- o do painel é o da chave manual, que é outra pessoa. O QR é
// o único lugar onde está exatamente o que o cliente vai ver.
//
// O padrão corta o campo em 25 letras e quase todo banco manda em caixa
// alta, então isto devolve algo como "SIMONE DE OLIVEIRA PINTO" -- serve
// para reconhecer a pessoa, não para comparar letra por letra.

/** o nome de quem recebe (campo 59) dentro de um "copia e cola" do Pix */
export function nomeNoBrCode(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const texto = payload.trim();
  let i = 0;
  // o payload é plano: não é preciso entrar nos campos compostos, porque o
  // 59 está sempre no primeiro nível
  while (i + 4 <= texto.length) {
    const id = texto.slice(i, i + 2);
    const tamanho = Number(texto.slice(i + 2, i + 4));
    // tamanho que não é número é payload quebrado: parar em vez de
    // devolver um pedaço do meio de outro campo
    if (!Number.isInteger(tamanho) || tamanho < 0) return null;
    const inicio = i + 4;
    const fim = inicio + tamanho;
    if (fim > texto.length) return null;
    if (id === "59") {
      const nome = texto.slice(inicio, fim).trim();
      return nome.length > 0 ? nome : null;
    }
    i = fim;
  }
  return null;
}
