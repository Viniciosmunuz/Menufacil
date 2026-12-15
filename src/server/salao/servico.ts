import "server-only";

// A taxa de serviço do salão.
//
// A casa guarda um percentual, não um valor: "dez por cento" continua
// certo enquanto a mesa pede mais coisa, e "cinco reais" não. A conta é
// feita na hora da soma, sobre os itens que estão na comanda naquele
// momento -- nunca gravada.
//
// Quem decide se esta mesa paga é o retrato guardado na própria comanda
// (`Comanda.servicoPercent`), tirado da casa quando a mesa abriu. Zerar o
// da comanda é o cliente que não quis pagar; mexer no da casa só vale
// para as mesas que abrirem depois.

/** o teto: acima disto é dedo escorregado, não taxa */
export const TAXA_MAXIMA = 30;

export function taxaValida(percent: unknown): percent is number {
  return typeof percent === "number" && Number.isInteger(percent) && percent >= 0 && percent <= TAXA_MAXIMA;
}

/**
 * Quanto a taxa dá em dinheiro, arredondado ao centavo.
 *
 * O desconto não entra na base: dez por cento são do garçom pelo que a
 * mesa consumiu, e um desconto que a casa deu não tira o trabalho dele.
 */
export function taxaDeServico(subtotalCents: number, percent: number) {
  if (!percent || percent <= 0 || subtotalCents <= 0) return 0;
  return Math.round((subtotalCents * percent) / 100);
}
