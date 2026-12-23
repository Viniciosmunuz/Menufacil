import { readFile } from "node:fs/promises";

import { arquivoDaFoto, pastaDasFotos, tipoDaFoto } from "@/lib/fotos-disco";

// Entrega as fotos guardadas na pasta do servidor (STORAGE_DRIVER="disco",
// quando o site roda num VPS). Ver `src/lib/fotos-disco.ts`.
//
// Na Vercel esta rota não é usada: lá as fotos ficam no Vercel Blob e o
// endereço delas é outro. No VPS o Nginx pode entregar a mesma pasta direto,
// sem passar por aqui; a rota fica de reserva e para o `next/image`, que
// busca a foto original no próprio site para gerar os tamanhos menores.

export async function GET(_request: Request, { params }: RouteContext<"/fotos/[...caminho]">) {
  const { caminho } = await params;
  const arquivo = arquivoDaFoto(pastaDasFotos(), caminho.join("/"));
  const tipo = arquivo && tipoDaFoto(arquivo);
  if (!arquivo || !tipo) return new Response("não encontrado", { status: 404 });

  try {
    const dados = await readFile(arquivo);
    return new Response(new Uint8Array(dados), {
      headers: {
        "Content-Type": tipo,
        // nome novo a cada troca de foto: pode guardar por muito tempo
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("não encontrado", { status: 404 });
  }
}
