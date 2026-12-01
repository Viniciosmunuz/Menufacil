import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "agua" | "uva" | "info";
type Size = "sm" | "md" | "lg";

// As três de baixo são do painel, e só dele.
//
// Pedido dele em 30/11/2026: um pouco de cor, sem mexer no cardápio do
// cliente. Elas vêm no mesmo molde da "danger" -- fundo lavado, texto e
// borda na cor -- justamente para não disputarem com a "primary": o
// laranja cheio continua sendo o único que diz "a ação é esta". Cor aqui
// separa assuntos; ela não promove botão nenhum.
const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-ink hover:bg-brand-hover active:bg-brand-press",
  secondary: "bg-surface-2 text-ink border border-line hover:bg-surface-3",
  outline: "border border-brand text-brand hover:bg-brand-soft",
  ghost: "text-muted hover:text-ink hover:bg-surface-2",
  danger: "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
  agua: "bg-agua/12 text-agua border border-agua/30 hover:bg-agua/20",
  uva: "bg-uva/12 text-uva border border-uva/30 hover:bg-uva/20",
  info: "bg-info/12 text-info border border-info/30 hover:bg-info/20",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-[0.95rem] gap-2",
  lg: "h-13 px-6 text-base gap-2",
};

// Mesmas classes para <button> e <Link>, para os dois terem cara de botão.
export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-control font-bold whitespace-nowrap",
    "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
