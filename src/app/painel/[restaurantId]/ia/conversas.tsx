"use client";

import { ArrowLeft, Ban, Loader2, MessageSquare, User } from "lucide-react";
import { useState, useTransition } from "react";

import { Alert } from "@/components/ui/alert";
import { Gaveta } from "@/components/ui/gaveta";
import { cn } from "@/lib/cn";
import { formatPhone, normalizePhone } from "@/lib/format";
import type { Fala, ResumoDeConversa } from "@/server/ia/conversas";

import { marcarNaLista, verConversa } from "./actions";

// As conversas da IA, do lado do dono.
//
// Duas coisas num lugar só, e de propósito: ele lê o que ela respondeu e,
// na mesma linha, decide se aquele número volta a ser respondido. Antes
// isso eram dois lugares -- o WhatsApp no celular para ler, o painel para
// digitar o número -- e no meio do caminho ele desistia.
//
// As conversas do chat do cardápio entram junto, com etiqueta. Lá não há
// telefone (o contato é a sessão do navegador), então elas aparecem para
// ler e não têm os botões das listas: não há número para pôr neles.

/** o nome de quem falou, na bolha */
const QUEM: Record<Fala["papel"], string> = {
  CLIENTE: "Cliente",
  IA: "Lia",
  HUMANO: "Você",
};

/**
 * O recado interno de que a IA chamou uma pessoa.
 *
 * Fica gravado como HUMANO porque é isso que a faz ficar quieta, mas não
 * é fala de ninguém -- e numa bolha de conversa pareceria que o dono
 * escreveu isso para o cliente.
 */
const MARCA_CHAMOU = "[a IA chamou alguém do restaurante]";

/**
 * O que mostrar no lugar de uma mensagem sem texto.
 *
 * O histórico guarda `[image]`, `[audio]`, `[mídia]` -- rótulos internos,
 * escritos para a IA entender que ali veio algo que ela não lê. Na tela do
 * dono eles não dizem nada, e o `[text]` é pior: significa "veio marcado
 * como texto e chegou vazio", que é defeito nosso aparecendo como se fosse
 * o que a pessoa escreveu.
 */
const SEM_TEXTO: Record<string, string> = {
  "[text]": "Mensagem sem texto",
  "[mídia]": "Mandou um arquivo",
  "[image]": "Mandou uma foto",
  "[audio]": "Mandou um áudio",
  "[video]": "Mandou um vídeo",
  "[sticker]": "Mandou uma figurinha",
  "[document]": "Mandou um documento",
  "[reaction]": "Reagiu a uma mensagem",
  "[notification]": "Aviso do WhatsApp",
};

const legivel = (texto: string) =>
  texto === MARCA_CHAMOU
    ? "Ela passou a conversa para você"
    : (SEM_TEXTO[texto] ?? (/^\[\w+\]$/.test(texto) ? "Mensagem sem texto" : texto));

const quando = (d: Date) => {
  const data = new Date(d);
  const hoje = new Date();
  const mesmoDia = data.toDateString() === hoje.toDateString();
  const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (mesmoDia) return `hoje, ${hora}`;
  const ontem = new Date(hoje.getTime() - 24 * 60 * 60 * 1000);
  if (data.toDateString() === ontem.toDateString()) return `ontem, ${hora}`;
  return `${data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${hora}`;
};

/** o nome da conversa: o telefone bonito, ou que veio do cardápio */
/**
 * Com quem ela falou.
 *
 * O nome vem na frente quando existe: a lista mostrava só o número, e
 * número não diz com quem ela falou -- para saber, ele abria conversa
 * por conversa. Quem nunca pediu não tem cadastro, e aí fica o número,
 * que é o que sempre houve.
 */
const nomeDe = (c: ResumoDeConversa) =>
  c.noCardapio ? "Pelo cardápio" : c.nome || formatPhone(c.telefone);

/** a inicial, para o círculo; sem nome, continua o bonequinho */
const inicialDe = (c: ResumoDeConversa) =>
  c.noCardapio || !c.nome ? null : c.nome.trim().charAt(0).toLocaleUpperCase("pt-BR");

const BOTAO =
  "flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition-colors disabled:opacity-50";
const BOTAO_PARADO = "border-line bg-surface text-muted hover:border-line-strong";

function Linha({
  conversa,
  marcado,
  abrir,
  marcar,
  mexendo,
}: {
  conversa: ResumoDeConversa;
  marcado: boolean;
  abrir: () => void;
  marcar: (lista: "ignorado") => void;
  mexendo: boolean;
}) {
  return (
    <li className="flex gap-3 border-b border-line py-3 last:border-0">
      {/* a inicial de quem tem nome, o bonequinho de quem não tem: na
          lista corrida, a letra é o que diferencia uma linha da outra */}
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border",
          inicialDe(conversa)
            ? "border-brand/40 bg-brand-soft text-sm font-extrabold text-brand"
            : "border-line bg-surface-2 text-faint",
        )}
      >
        {inicialDe(conversa) ?? <User className="size-4" aria-hidden="true" />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-extrabold">{nomeDe(conversa)}</p>
          {conversa.noCardapio && (
            <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[0.65rem] font-extrabold text-muted">
              cardápio
            </span>
          )}
          {marcado && (
            <span className="shrink-0 rounded-full bg-danger-soft px-2 py-0.5 text-[0.65rem] font-extrabold text-danger-ink">
              não responde
            </span>
          )}
          <span className="ml-auto shrink-0 text-xs text-faint">{quando(conversa.quando)}</span>
        </div>

        {/* o número continua à vista: é por ele que ele acha a pessoa no
            WhatsApp, e some se o nome tomasse o lugar dele */}
        {conversa.nome && !conversa.noCardapio && (
          <p className="truncate text-xs text-faint">{formatPhone(conversa.telefone)}</p>
        )}

        <p className="mt-0.5 truncate text-sm text-muted">{legivel(conversa.ultima)}</p>

        <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" onClick={abrir} className={cn(BOTAO, BOTAO_PARADO)}>
            <MessageSquare className="size-3.5" aria-hidden="true" />
            Ver conversa ({conversa.total})
          </button>

          {/* sem telefone não há o que pôr na lista */}
          {!conversa.noCardapio && (
            <button
              type="button"
              disabled={mexendo}
              onClick={() => marcar("ignorado")}
              className={cn(
                BOTAO,
                marcado ? "border-danger-line bg-danger-soft text-danger-ink" : BOTAO_PARADO,
              )}
            >
              <Ban className="size-3.5" aria-hidden="true" />
              Não responder
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** o que foi dito, de cima para baixo */
function Fio({ falas, voltar }: { falas: Fala[]; voltar: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={voltar}
        className="mb-1 flex items-center gap-1.5 self-start text-sm font-extrabold text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Todas as conversas
      </button>

      {falas.map((f, i) => {
        if (f.texto === MARCA_CHAMOU)
          return (
            <p key={f.id} className="self-center text-xs font-bold text-faint">
              — ela passou a conversa para você —
            </p>
          );
        const daCasa = f.papel !== "CLIENTE";
        // o nome só quando muda de lado: numa sequência do mesmo, repetir
        // o rótulo em toda bolha só faz barulho
        const mostraQuem = i === 0 || falas[i - 1]?.papel !== f.papel;
        return (
          <div key={f.id} className={cn("flex flex-col gap-1", daCasa ? "items-end" : "items-start")}>
            {mostraQuem && <span className="text-[0.65rem] font-extrabold text-faint">{QUEM[f.papel]}</span>}
            <p
              className={cn(
                "max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                daCasa
                  ? "rounded-br-sm bg-brand-soft text-ink"
                  : "rounded-bl-sm bg-surface-2 text-ink",
              )}
            >
              {legivel(f.texto)}
            </p>
            <span className="text-[0.65rem] text-faint">{quando(f.quando)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ConversasDaIa({
  restaurantId,
  conversas,
  ignorados,
}: {
  restaurantId: string;
  conversas: ResumoDeConversa[];
  ignorados: string[];
}) {
  const [listas, setListas] = useState({ ignorados });
  const [aberta, setAberta] = useState<ResumoDeConversa | null>(null);
  const [falas, setFalas] = useState<Fala[]>([]);
  const [recado, setRecado] = useState<{ erro?: string; ok?: string }>({});
  const [carregando, abrindo] = useTransition();
  const [mexendo, marcando] = useTransition();

  /** o número está nesta lista? comparado em dígitos, como o servidor grava */
  const estaEm = (lista: string[], telefone: string) =>
    telefone ? lista.includes(normalizePhone(telefone)) : false;

  function abrir(conversa: ResumoDeConversa) {
    setRecado({});
    abrindo(async () => {
      const r = await verConversa(restaurantId, conversa.contato);
      if (r.error) return setRecado({ erro: r.error });
      setFalas(r.falas);
      setAberta(conversa);
    });
  }

  function marcar(conversa: ResumoDeConversa, lista: "ignorado") {
    marcando(async () => {
      const r = await marcarNaLista(restaurantId, conversa.telefone, lista);
      if (r.error) return setRecado({ erro: r.error });
      // o servidor devolve as duas listas salvas, e a tela passa a mostrar
      // o que está gravado -- não o que eu supus que ficaria
      if (r.ignorados) setListas({ ignorados: r.ignorados });
      setRecado({ ok: r.message });
    });
  }

  const resumo =
    conversas.length === 0
      ? "Ninguém falou com ela ainda"
      : `${conversas.length} ${conversas.length === 1 ? "conversa" : "conversas"} nos últimos 30 dias`;

  return (
    <Gaveta titulo="Conversas da IA" resumo={resumo} icone={<MessageSquare />} tom="agua">
      {recado.erro && <Alert tone="danger">{recado.erro}</Alert>}
      {recado.ok && <Alert tone="success">{recado.ok}</Alert>}

      {conversas.length === 0 ? (
        <p className="text-sm text-muted">
          Aqui aparecem as conversas dela, no WhatsApp e no chat do cardápio, com o que foi dito dos
          dois lados.
        </p>
      ) : carregando ? (
        <p className="flex items-center gap-2 py-4 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Abrindo a conversa...
        </p>
      ) : aberta ? (
        <Fio falas={falas} voltar={() => setAberta(null)} />
      ) : (
        <>
          <ul className="flex flex-col">
            {conversas.map((c) => (
              <Linha
                key={c.contato}
                conversa={c}
                marcado={estaEm(listas.ignorados, c.telefone)}
                abrir={() => abrir(c)}
                marcar={(lista) => marcar(c, lista)}
                mexendo={mexendo}
              />
            ))}
          </ul>
          <p className="text-xs text-faint">
            Marcar aqui é o mesmo que digitar o número nas listas acima. Tocar de novo tira da lista.
          </p>
        </>
      )}
    </Gaveta>
  );
}
