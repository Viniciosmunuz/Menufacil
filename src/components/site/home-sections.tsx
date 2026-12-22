import { ArrowRight, ChefHat, Eye, MessageCircle, Smartphone, Zap } from "lucide-react";
import Link from "next/link";

// O que sobrou das seções da vitrine: as duas que a página /sobre usa.
//
// O resto -- o topo "Bateu a fome?", a faixa de categorias, o cartão "Em
// breve" -- existia só para a lista de restaurantes, que saiu do site em
// 07/12/2026. Quem vende é a página principal, e quem pede comida chega
// pelo link do restaurante.

const steps = [
  { title: "Faça seu cadastro", text: "Informe os dados do seu restaurante." },
  { title: "Envie seu cardápio", text: "Adicione os produtos, fotos e preços." },
  { title: "Aguarde a aprovação", text: "Nossa equipe vai analisar seu cadastro." },
  { title: "Comece a receber pedidos", text: "Seus clientes já podem fazer pedidos pelo WhatsApp." },
];

export function HowItWorks() {
  return (
    <section className="rounded-card border border-line bg-surface p-4 sm:p-7">
      <div className="flex items-start gap-3">
        <ChefHat className="mt-0.5 size-6 shrink-0 text-ink sm:size-7" strokeWidth={1.6} aria-hidden="true" />
        <div>
          <h2 className="text-base font-extrabold sm:text-xl">Como funciona?</h2>
          <p className="text-xs text-muted sm:text-sm">Em poucos passos você já pode estar no Menu Fácil e receber pedidos.</p>
        </div>
      </div>
      {/* quatro passos na mesma linha, também no celular */}
      <ol className="mt-4 grid grid-cols-4 divide-x divide-line sm:mt-6">
        {steps.map((s, i) => (
          <li key={s.title} className="px-2 first:pl-0 last:pr-0 sm:px-4">
            <span className="grid size-6 place-items-center rounded-full bg-brand text-xs font-extrabold text-brand-ink sm:size-8 sm:text-base">
              {i + 1}
            </span>
            <p className="mt-2 text-[0.7rem] leading-tight font-extrabold sm:text-base">{s.title}</p>
            <p className="mt-1 text-[0.62rem] leading-snug text-muted sm:text-sm">{s.text}</p>
          </li>
        ))}
      </ol>
      <Link href="/" className="mt-6 hidden items-center gap-1.5 font-bold text-brand hover:underline sm:inline-flex">
        Quero cadastrar meu restaurante
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}

const reasons = [
  { icon: Eye, title: "Mais visibilidade", text: "Seu restaurante aparece para mais pessoas da região." },
  { icon: Smartphone, title: "Praticidade", text: "Cardápio digital, sem papel e sem complicação." },
  { icon: MessageCircle, title: "Pedidos pelo WhatsApp", text: "O pedido chega organizado no WhatsApp do restaurante." },
  { icon: Zap, title: "Simples e rápido", text: "Tudo em um só lugar, de forma fácil e intuitiva." },
];

export function WhyMenuFacil() {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="text-xl leading-tight font-extrabold">Por que usar o Menu Fácil?</h2>
      <ul className="mt-5 flex flex-col gap-5">
        {reasons.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-brand/50 text-brand">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block font-extrabold">{title}</span>
              <span className="block text-sm text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
