/**
 * Os DDDs que existem no Brasil.
 *
 * A regra de antes era `[1-9]` seguido de qualquer dígito, e com isso
 * (23), (30), (56) e outros vinte e poucos passavam sem existir. Número
 * com DDD inventado tem a mesma cara de um bom: onze dígitos, começa com
 * 9. Só se descobre que está errado na hora de avisar o cliente, quando a
 * uazapi responde que aquilo não tem WhatsApp -- e aí o pedido já saiu.
 *
 * A lista é fechada de propósito. A Anatel não cria DDD novo de surpresa;
 * quando criar, é uma linha aqui.
 */
const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/** o DDD de verdade existe? recebe os dois primeiros dígitos */
export function dddExiste(ddd: string | number) {
  return DDDS.has(Number(ddd));
}
