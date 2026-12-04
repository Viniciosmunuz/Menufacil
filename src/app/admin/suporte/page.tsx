import { CircleCheck, LifeBuoy, MessageCircle, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/panel/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";
import { db } from "@/lib/db";
import { formatPhone, formatWhen } from "@/lib/format";
import { requireAdmin } from "@/server/auth/dal";
import { falasDoChamado } from "@/server/suporte/conversa";

import { puxarAssunto, resolverChamado, responderChamado } from "./actions";

export const metadata: Metadata = { title: "Suporte" };

// Quem está esperando ajuda, e o caminho de volta.
//
// Os chamados abertos primeiro, porque é a única pergunta que esta tela
// responde: quem pediu socorro e ainda não teve resposta. Os resolvidos
// ficam abaixo, poucos, só para lembrar o que já passou por aqui.
//
// Cada linha leva ao WhatsApp do restaurante -- a conversa continua onde
// ela começou --, e desde 03/12/2026 também dá para responder por dentro
// do painel dele. O que se escreve aqui sobe no canto da tela de Pedidos
// do restaurante e vira push no celular de quem manda lá.

export default async function AdminSuportePage() {
  await requireAdmin();

  const [abertos, resolvidos, restaurantes] = await Promise.all([
    db.supportTicket.findMany({
      where: { status: "ABERTO" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        assunto: true,
        abertoPor: true,
        abertoPeloSuporte: true,
        createdAt: true,
        restaurant: { select: { id: true, name: true, whatsapp: true } },
      },
    }),
    db.supportTicket.findMany({
      where: { status: "RESOLVIDO" },
      orderBy: { resolvedAt: "desc" },
      take: 10,
      select: { id: true, assunto: true, resolvedAt: true, restaurant: { select: { name: true } } },
    }),
    db.restaurant.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const conversas = await Promise.all(abertos.map(async (c) => ({ ...c, falas: await falasDoChamado(c.id) })));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Suporte"
        description={
          abertos.length === 0
            ? "Ninguém esperando agora."
            : abertos.length === 1
              ? "1 conversa aberta."
              : `${abertos.length} conversas abertas.`
        }
      />

      {/* Puxar assunto fica no alto, e não escondido no fim da lista: na
          maior parte dos dias não há chamado nenhum, e é justamente por
          isso que se vem aqui escrever para alguém. */}
      <Card className="flex flex-col gap-4">
        <p className="font-extrabold">Falar com um restaurante</p>
        <form action={puxarAssunto} className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-3">
            <Field label="Restaurante" htmlFor="restaurantId" className="min-w-60 flex-1">
              <Select id="restaurantId" name="restaurantId" required>
                {restaurantes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Assunto" htmlFor="assunto" className="min-w-48 flex-1">
              <Input id="assunto" name="assunto" maxLength={40} placeholder="Ex.: Mensalidade" />
            </Field>
          </div>
          <Textarea name="texto" rows={3} maxLength={2000} placeholder="Escreva o recado" aria-label="Recado" required />
          <div>
            <SubmitButton pendingText="Enviando...">
              <Send className="size-4" aria-hidden="true" />
              Enviar
            </SubmitButton>
          </div>
        </form>
      </Card>

      {conversas.length === 0 ? (
        <Card className="flex items-center gap-3 text-muted">
          <LifeBuoy className="size-5 shrink-0 text-success" aria-hidden="true" />
          Nenhuma conversa aberta.
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {conversas.map((c) => (
            <li key={c.id}>
              <Card className={cn("flex flex-col gap-3", c.abertoPeloSuporte ? "border-brand/40" : "border-warning/40")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link
                    href={`/admin/restaurantes/${c.restaurant.id}`}
                    className="font-extrabold text-ink underline-offset-4 hover:underline"
                  >
                    {c.restaurant.name}
                  </Link>
                  <Badge tone={c.abertoPeloSuporte ? "brand" : "warning"}>{c.assunto}</Badge>
                  <span className="text-sm text-faint">
                    {c.abertoPor} · {formatWhen(c.createdAt)}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {c.falas.map((f) => (
                    <div
                      key={f.id}
                      className={cn(
                        "max-w-[85%] whitespace-pre-wrap rounded-control px-3 py-2 text-sm",
                        f.autor === "DONO" ? "self-start bg-surface-2" : "self-end bg-brand-soft text-ink",
                      )}
                    >
                      {f.texto}
                    </div>
                  ))}
                </div>

                <form action={responderChamado} className="flex flex-col gap-2">
                  <input type="hidden" name="ticketId" value={c.id} />
                  <Textarea name="texto" rows={2} maxLength={2000} placeholder="Escreva uma resposta" aria-label="Resposta" />
                  <div className="flex flex-wrap items-center gap-2">
                    <SubmitButton size="sm" pendingText="Enviando...">
                      <Send className="size-4" aria-hidden="true" />
                      Responder
                    </SubmitButton>
                    {c.restaurant.whatsapp && (
                      <a
                        href={`https://wa.me/${c.restaurant.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClasses("secondary", "sm")}
                      >
                        <MessageCircle className="size-4" aria-hidden="true" />
                        {formatPhone(c.restaurant.whatsapp)}
                      </a>
                    )}
                  </div>
                </form>

                <form action={resolverChamado}>
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton size="sm" variant="ghost" pendingText="Fechando...">
                    <CircleCheck className="size-4" aria-hidden="true" />
                    Marcar como resolvido
                  </SubmitButton>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {resolvidos.length > 0 && (
        <Card className="flex flex-col gap-2">
          <p className="text-sm font-bold text-muted">Resolvidos</p>
          <ul className="flex flex-col divide-y divide-line text-sm">
            {resolvidos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                <span>
                  <span className="font-bold">{c.restaurant.name}</span> <span className="text-muted">· {c.assunto}</span>
                </span>
                <span className="text-faint">{c.resolvedAt ? formatWhen(c.resolvedAt) : ""}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
