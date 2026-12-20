import { cn } from "@/lib/cn";

// A fitinha "LIA" pendurada na borda de cima do pedido que a Lia anotou.
//
// Pedido dele em 20/12/2026: no lugar da foto dela ao lado do nome, que ele
// achou feia, uma etiqueta laranja presa no alto do cartão (ele provou a preta e voltou para a laranja), como a de uma
// pasta. Não ocupa espaço na linha -- o nome, o selo de status e o valor
// continuam no mesmo lugar em todo pedido -- e se vê de longe.
//
// Quem a usa põe `relative` no pai e escolhe a altura e o lado com
// `className` (a altura não vem aqui porque `cn` não desempata classes).

export function FitaDaLia({ className }: { className?: string }) {
  return (
    <span
      title="Pedido anotado pela Lia"
      className={cn(
        "pointer-events-none absolute z-10 rounded-b-md bg-brand px-2 pt-0.5 pb-1 text-[10px] leading-none font-extrabold tracking-wider text-white",
        className,
      )}
    >
      <span aria-hidden="true">LIA</span>
      <span className="sr-only">Pedido anotado pela Lia</span>
    </span>
  );
}
