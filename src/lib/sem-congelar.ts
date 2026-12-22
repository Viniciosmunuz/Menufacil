import { waitUntil } from "@vercel/functions";

// Consulta guardada (`unstable_cache`) que não pode ser congelada no meio.
//
// Quando a cópia de um `unstable_cache` vence, o Next entrega a cópia
// velha na hora e busca a nova em segundo plano. Essa busca devia segurar a
// função acordada até terminar, mas nas páginas que vão sendo desenhadas
// aos pedaços (o cardápio, o carrinho, "meus pedidos") ela às vezes começa
// depois que o Next já separou o que segurar. A resposta sai, a Vercel
// congela a função com a conexão ao banco ainda abrindo, e no próximo
// acesso -- minutos depois -- o relógio da conexão vence na hora:
// "Connection terminated due to connection timeout" ou "timeout exceeded
// when trying to connect", uns 120 ms depois de a página seguinte começar.
// Foram de 4 a 7 por noite desde 14/12/2026, todos na atualização do
// cardápio do Papaléguas, com o banco acordado.
//
// O cliente não via erro: levava a cópia velha. O que se perdia era a
// atualização -- um item esgotado no painel podia demorar a sumir do
// cardápio até a próxima busca dar certo.
//
// Aqui a própria consulta avisa a Vercel para esperar por ela
// (`waitUntil`), então a função só congela depois que o banco respondeu.
// Com a resposta já entregue, isso não deixa ninguém esperando. Fora da
// Vercel (teste, script) o `waitUntil` não existe e nada muda.

export function semCongelar<A extends unknown[], T>(consulta: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
  return (...args: A) => {
    const promessa = consulta(...args);
    try {
      // só segura; o erro, se houver, segue para quem chamou
      waitUntil(promessa.then(
        () => undefined,
        () => undefined,
      ));
    } catch {
      // sem contexto da Vercel: segue sem segurar
    }
    return promessa;
  };
}
