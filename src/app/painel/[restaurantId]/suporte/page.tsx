import { CircleCheck, Clock, History } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/panel/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Gaveta } from "@/components/ui/gaveta";
import { db } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { requireDono } from "@/server/auth/dal";
import { falasDoChamado, marcarLidasPeloDono } from "@/server/suporte/conversa";

import { Conversa } from "./conversa";
import { SuporteForm } from "./form";

export const metadata: Metadata = { title: "Suporte" };

/** quantos ainda esperam resposta, que é o que importa na gaveta fechada */
function resumoDosChamados(chamados: { status: string }[]) {
  const esperando = chamados.filter((c) => c.status !== "RESOLVIDO").length;
  if (esperando === 0) return chamados.length === 1 ? "1 chamado, resolvido" : `${chamados.length} chamados, todos resolvidos`;
  return esperando === 1 ? "1 esperando resposta" : `${esperando} esperando resposta`;
}

// Pedir ajuda, e conversar.
//
// O suporte do MenuFácil é o WhatsApp, e vai continuar sendo: é por onde o
// dono já fala, no meio do movimento, com uma mão só. O que esta tela faz
// é deixar o pedido registrado antes de abrir a conversa -- para ninguém
// ficar esperando resposta de uma mensagem que se perdeu entre outras
// três.
//
// Desde 03/12/2026 ela também é o caminho de volta: o MenuFácil escreve
// por aqui, o dono responde por aqui, e cada chamado é uma conversa em
// vez de uma mensagem solta. Abrir esta tela marca como lido o que veio
// de lá -- é o que apaga o aviso no canto da tela de Pedidos.

export default async function SuportePage({ params }: PageProps<"/painel/[restaurantId]/suporte">) {
  const { restaurantId } = await params;
  const { restaurant } = await requireDono(restaurantId);

  await marcarLidasPeloDono(restaurant.id);

  const chamados = await db.supportTicket.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, assunto: true, mensagem: true, status: true, createdAt: true, abertoPeloSuporte: true },
  });

  const conversas = await Promise.all(
    chamados.map(async (c) => ({
      ...c,
      falas: (await falasDoChamado(c.id)).map((f) => ({ ...f, quando: f.quando.toISOString() })),
    })),
  );

  // O que o MenuFácil começou fica em cima, aberto: é recado que chegou
  // agora, e procurar dentro de uma gaveta o que acabou de tocar o sino
  // seria o contrário do aviso.
  const doSuporte = conversas.filter((c) => c.abertoPeloSuporte && c.status !== "RESOLVIDO");
  const resto = conversas.filter((c) => !doSuporte.includes(c));

  return (
    // Largura de leitura, não a da tela inteira.
    //
    // O formulário ocupava os 1800 pixels do painel num computador: uma
    // caixa de texto larga daquele jeito faz o olho perder a linha, e o
    // botão terminava sozinho a um palmo do campo. Aqui dentro são duas
    // perguntas curtas, e duas perguntas curtas pedem uma coluna.
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title="Suporte" description="Conte o que está acontecendo. A conversa abre no WhatsApp do Menu Fácil com tudo escrito." />

      {doSuporte.map((c) => (
        <Card key={c.id} className="flex flex-col gap-3 border-brand/40">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone="brand">Menu Fácil</Badge>
            <span className="min-w-0 flex-1 font-extrabold">{c.assunto}</span>
            <span className="shrink-0 text-sm text-faint">{formatWhen(c.createdAt)}</span>
          </div>
          <Conversa restaurantId={restaurant.id} ticketId={c.id} falas={c.falas} />
        </Card>
      ))}

      <Card>
        <SuporteForm restaurantId={restaurant.id} />
      </Card>

      {/* O histórico fica numa gaveta: a pergunta "eu já avisei disso?"
          aparece de vez em quando, e fechada a gaveta já responde quantos
          ainda estão esperando -- que é a parte urgente dela. */}
      {resto.length > 0 && (
        <Gaveta titulo="O que você já contou" resumo={resumoDosChamados(resto)} icone={<History />}>
          <ul className="flex flex-col divide-y divide-line">
            {resto.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 py-4 first:pt-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Badge tone={c.status === "RESOLVIDO" ? "success" : "warning"}>
                    {c.status === "RESOLVIDO" ? (
                      <>
                        <CircleCheck className="size-3.5" aria-hidden="true" /> Resolvido
                      </>
                    ) : (
                      <>
                        <Clock className="size-3.5" aria-hidden="true" /> Esperando
                      </>
                    )}
                  </Badge>
                  <span className="min-w-0 flex-1 font-bold">{c.assunto}</span>
                  <span className="shrink-0 text-sm text-faint">{formatWhen(c.createdAt)}</span>
                </div>
                <Conversa restaurantId={restaurant.id} ticketId={c.id} falas={c.falas} />
              </li>
            ))}
          </ul>
        </Gaveta>
      )}
    </div>
  );
}
