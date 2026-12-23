import path from "node:path";

// Fotos guardadas numa pasta do próprio servidor, quando o site roda num VPS
// (STORAGE_DRIVER="disco"). Quem grava é `src/server/storage.ts`; quem entrega
// é a rota `src/app/fotos/[...caminho]/route.ts`. As contas de caminho ficam
// aqui, sem nada de servidor, para dar para testar.

/** a pasta das fotos; fora do projeto, para sobreviver a cada publicação nova */
export function pastaDasFotos() {
  return path.resolve(process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads"));
}

/** endereço público de uma foto guardada com esta chave */
export function enderecoDaFoto(chave: string) {
  return `/fotos/${chave.replace(/^\/+/, "")}`;
}

/**
 * O arquivo de uma chave dentro da pasta, ou null se a chave tentar sair
 * dela ("..", caminho absoluto, barra invertida, byte zero).
 *
 * A rota de fotos é pública: sem esta conta, /fotos/../../.env entregaria o
 * arquivo de chaves do servidor.
 */
export function arquivoDaFoto(pasta: string, chave: string): string | null {
  if (!chave || chave.includes("\0") || chave.includes("\\")) return null;
  const partes = chave.split("/");
  if (partes.some((p) => p === "" || p === "." || p === "..")) return null;
  const raiz = path.resolve(pasta);
  const arquivo = path.resolve(raiz, ...partes);
  if (!arquivo.startsWith(raiz + path.sep)) return null;
  return arquivo;
}

const TIPOS: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

/** tipo do arquivo pela extensão; só imagem passa (nada de .html nem .svg, que podem levar código) */
export function tipoDaFoto(arquivo: string): string | null {
  return TIPOS[path.extname(arquivo).toLowerCase()] ?? null;
}
