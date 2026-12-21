"use client";

import { useEffect, useState } from "react";

// A fila de espera, perguntada UMA vez para o painel inteiro.
//
// Duas coisas querem o mesmo dado em qualquer tela: o selo em cima do
// ícone de Pedidos e o sino que anuncia pedido novo. Cada um com o seu
// relógio seria o dobro de perguntas, e a Neon cobra tempo de banco
// acordado -- em 30/11/2026 o painel já tinha comido 80% da franquia do
// mês perguntando sozinho. Então aqui mora um relógio só, e quem precisa
// se inscreve.
//
// Fora da tela ninguém pergunta nada: o celular no bolso e a aba atrás de
// outra não precisam saber. Ao voltar para a tela, pergunta na hora, sem
// esperar a próxima volta -- é o que faz o balcão ver o pedido assim que
// alguém olha.

/** de quanto em quanto tempo a fila é conferida */
const INTERVALO_MS = 30_000;

export type PedidoNaFila = { id: string; numero: number; entrouEm: string };

/** quem pediu para falar com uma pessoa e ainda espera */
export type ChamadoNaFila = { chave: string; contato: string; quem: string; motivo: string; desde: string };
/** recado do chat que o balcao ainda nao leu */
export type RecadoNaFila = { chave: string; orderId: string; number: number; cliente: string; texto: string; quantas: number };

/**
 * Tudo que o painel inteiro confere de tempos em tempos.
 *
 * Os dois ultimos campos chegaram depois: ate entao os avisos do canto
 * vinham do render da tela de Pedidos, e por isso nao existiam no Balcao.
 * Como ja havia um relogio so para o painel, eles pegaram carona nele em
 * vez de abrir outro -- banco acordado e o que a Neon cobra.
 */
export type Fila = { n: number; novo: PedidoNaFila | null; chamados: ChamadoNaFila[]; recados: RecadoNaFila[] };

/**
 * A resposta do servidor: a fila e, com a loja fechada e nada esperando,
 * quanto tempo dá para ficar sem perguntar (`dormirMs`). Com a loja
 * dormindo, perguntar a cada meio minuto mantinha o banco da Neon acordado
 * a madrugada inteira só porque o painel estava aberto no balcão.
 */
type Resposta = Fila & { dormirMs?: number | null };

type Assinante = (fila: Fila) => void;

type Sala = { assinantes: Set<Assinante>; timer: ReturnType<typeof setTimeout> | null; aoVoltar: () => void; ultima: Fila | null };
const salas = new Map<string, Sala>();

/** marca a próxima volta do relógio, trocando a que estava marcada */
function agendar(restaurantId: string, emMs: number) {
  const sala = salas.get(restaurantId);
  if (!sala) return;
  if (sala.timer) clearTimeout(sala.timer);
  sala.timer = setTimeout(() => void perguntar(restaurantId), emMs);
}

async function perguntar(restaurantId: string) {
  const sala = salas.get(restaurantId);
  if (!sala) return;
  // fora da tela não pergunta, mas o relógio continua: ao voltar, o
  // `aoVoltar` pergunta na hora
  if (document.visibilityState !== "visible") return agendar(restaurantId, INTERVALO_MS);
  let proxima = INTERVALO_MS;
  try {
    const r = await fetch(`/api/painel/${restaurantId}/esperando`, { cache: "no-store" });
    if (r.ok) {
      const { dormirMs, ...fila } = (await r.json()) as Resposta;
      if (typeof dormirMs === "number" && dormirMs > INTERVALO_MS) proxima = dormirMs;
      // a sala pode ter fechado enquanto a resposta vinha
      const viva = salas.get(restaurantId);
      if (!viva) return;
      viva.ultima = fila;
      for (const avisar of viva.assinantes) avisar(fila);
    }
  } catch {
    // sem rede agora: a próxima volta tenta de novo, e quem está na tela
    // continua vendo o último número que chegou
  }
  agendar(restaurantId, proxima);
}

/**
 * Ouvir a fila direto, sem passar por estado.
 *
 * Quem precisa REAGIR à chegada (tocar o sino) se inscreve por aqui: a
 * decisão acontece dentro do aviso do relógio, que é um sistema de fora.
 * Derivar isso de um `useState` faria o React reclamar com razão -- seria
 * um efeito respondendo a si mesmo.
 */
export function assinarFila(restaurantId: string, assinante: Assinante) {
  return entrar(restaurantId, assinante);
}

function entrar(restaurantId: string, assinante: Assinante) {
  let sala = salas.get(restaurantId);
  if (!sala) {
    const aoVoltar = () => void perguntar(restaurantId);
    sala = { assinantes: new Set(), timer: null, aoVoltar, ultima: null };
    salas.set(restaurantId, sala);
    agendar(restaurantId, INTERVALO_MS);
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
  }
  const nasceuAgora = sala.ultima === null && sala.assinantes.size === 0;
  sala.assinantes.add(assinante);
  // quem chega depois não espera meio minuto para saber o que já se sabe
  if (sala.ultima) assinante(sala.ultima);
  // E quem chega primeiro também não. Até 15/12/2026 a primeira pergunta
  // só saía na primeira volta do relógio: meio minuto em que o painel
  // recém-aberto não sabia de nada. Pior que não saber era o que isso
  // fazia com os avisos -- o que chegasse nesse vão entrava junto com a
  // primeira resposta e era guardado como "já estava aqui", sumindo sem
  // nunca ter aparecido. É uma pergunta a mais por abertura de painel,
  // não por troca de aba: a sala vive enquanto a página viver.
  if (nasceuAgora) void perguntar(restaurantId);
  return () => {
    const atual = salas.get(restaurantId);
    if (!atual) return;
    atual.assinantes.delete(assinante);
    if (atual.assinantes.size > 0) return;
    if (atual.timer) clearTimeout(atual.timer);
    document.removeEventListener("visibilitychange", atual.aoVoltar);
    window.removeEventListener("focus", atual.aoVoltar);
    salas.delete(restaurantId);
  };
}

/**
 * A fila de agora, mantida por um relógio que o painel inteiro divide.
 *
 * `ligado` false fica de fora do relógio: é como o sino se cala com o
 * restaurante fechado, sem desmontar o componente.
 */
export function useFila(restaurantId: string, ligado = true): Fila | null {
  const [fila, setFila] = useState<Fila | null>(null);
  useEffect(() => {
    if (!ligado) return;
    return entrar(restaurantId, setFila);
  }, [restaurantId, ligado]);
  return fila;
}
