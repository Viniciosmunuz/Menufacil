// O que, gravado no banco, pode mudar a fila de impressão.
//
// Com a loja fechada a fila fica guardada fora do banco (veja
// `src/server/print/sono-da-fila.ts`), para o banco poder dormir. Guardar
// só é seguro se toda gravação que mexe na fila derrubar a cópia na hora.
// Então a regra mora num lugar só, o cliente do banco, e não em cada
// tela que cria pedido: pedido do site, da Lia, do totem e do salão,
// pagamento que caiu, via pedida de novo, conta de mesa, impressora
// trocada de restaurante -- tudo passa por aqui.
//
// A lista é larga de propósito. Derrubar a cópia sem precisar custa uma
// consulta a mais; deixar de derrubar custa um pedido que não sai no papel.

/** as tabelas que a fila lê, direta ou indiretamente */
const MEXEM_NA_FILA = new Set(["Order", "OrderItem", "Payment", "Comanda", "OrderPrint", "PrintDevice", "MenuCategory", "Product"]);

/** as tabelas que o aparelho guardado leva junto: restaurante e horário */
const MEXEM_NO_APARELHO = new Set(["PrintDevice", "Restaurant", "OpeningHour"]);

const GRAVACOES = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "updateManyAndReturn", "upsert", "delete", "deleteMany"]);
const SQL_SOLTO = new Set(["$executeRaw", "$executeRawUnsafe"]);

/**
 * O "estou vivo" do Print Fácil (`touchDevice`) grava a cada pergunta.
 * Se ele derrubasse a cópia, a impressora apagaria a própria fila a cada
 * cinco segundos -- e cada derrubada é uma chamada de rede a mais.
 */
const SO_ESTOU_VIVO = new Set(["lastSeenAt", "printerName", "appVersion"]);

function soDisseQueEstaVivo(args: unknown) {
  const data = (args as { data?: unknown } | undefined)?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const campos = Object.keys(data);
  return campos.length > 0 && campos.every((c) => SO_ESTOU_VIVO.has(c));
}

export type QueMudou = { fila: boolean; aparelho: boolean };

/** a gravação derruba a fila guardada? e o aparelho guardado? */
export function queMudou(model: string | undefined, operation: string, args: unknown): QueMudou {
  // SQL escrito à mão não diz que tabela mexe: derruba tudo
  if (SQL_SOLTO.has(operation)) return { fila: true, aparelho: true };
  if (!model || !GRAVACOES.has(operation)) return { fila: false, aparelho: false };
  if (model === "PrintDevice" && operation === "update" && soDisseQueEstaVivo(args)) return { fila: false, aparelho: false };
  return { fila: MEXEM_NA_FILA.has(model), aparelho: MEXEM_NO_APARELHO.has(model) };
}
