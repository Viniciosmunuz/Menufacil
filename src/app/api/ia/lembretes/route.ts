import { NextResponse } from "next/server";

import { lembrarResumosParados } from "@/server/ia/lembrete";

// O cron de minuto em minuto do lembrete de quem parou no resumo (ver
// `src/server/ia/lembrete.ts` e `vercel.json`).
//
// Quando a variável CRON_SECRET existe, a Vercel manda ela no cabeçalho
// e só o cron passa. Sem ela a rota responde a qualquer um, e tudo bem:
// chamar de fora só adianta um lembrete que já ia sair, e a marca no
// rascunho garante que ninguém recebe dois. O intervalo mínimo abaixo
// segura quem chamar em rajada.

export const dynamic = "force-dynamic";

const INTERVALO_MIN_MS = 30_000;
let ultimaVez = 0;

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const agora = Date.now();
  if (agora - ultimaVez < INTERVALO_MIN_MS) return NextResponse.json({ ok: true, pulou: true });
  ultimaVez = agora;

  const resultado = await lembrarResumosParados();
  return NextResponse.json({ ok: true, ...resultado });
}
