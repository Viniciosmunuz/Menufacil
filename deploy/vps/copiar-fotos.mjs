// Copia as fotos do Vercel Blob para a pasta do VPS e troca os endereços
// NO BANCO DO VPS (nunca no da Neon). As fotos do Blob são públicas: não
// precisa de token. Pode rodar quantas vezes quiser: o que já foi baixado não
// baixa de novo, e o que já foi trocado não aparece mais.
//
// Rodar como o usuário menufacil, de dentro de /srv/menufacil/app, depois do
// copiar-banco.sh:
//   set -a; . ./.env; set +a; node deploy/vps/copiar-fotos.mjs
//   (com --so-listar, só conta o que faria, sem baixar nem trocar)

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import pg from "pg";

const SO_LISTAR = process.argv.includes("--so-listar");
const PASTA = path.resolve(process.env.UPLOADS_DIR || "/srv/menufacil/fotos");
const URL_DO_BLOB = /https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^\s"'\\<>()]+/g;
const EXTENSOES = new Set([".webp", ".jpg", ".jpeg", ".png", ".gif", ".avif"]);

const banco = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!banco || !/(127\.0\.0\.1|localhost)/.test(banco)) {
  console.error("DATABASE_URL tem de ser o banco local do VPS. Por segurança, não rodo em outro banco.");
  process.exit(1);
}

/** chave dentro da pasta, ou null se não for uma foto que dá para guardar com segurança */
function chaveDa(url) {
  let caminho;
  try {
    caminho = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, "");
  } catch {
    return null;
  }
  caminho = caminho.replace(/^menufacil\//, ""); // o storage.ts grava em menufacil/<chave>
  const partes = caminho.split("/");
  if (!caminho || partes.some((p) => p === "" || p === "." || p === "..") || caminho.includes("\\")) return null;
  if (!EXTENSOES.has(path.extname(caminho).toLowerCase())) return null;
  return caminho;
}

const cliente = new pg.Client({ connectionString: banco.replace(/[?&]sslmode=[^&]*/, ""), ssl: false });
await cliente.connect();

const { rows: colunas } = await cliente.query(`
  SELECT table_name, column_name, data_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND data_type IN ('text', 'character varying', 'json', 'jsonb', 'ARRAY')
    AND table_name <> '_prisma_migrations'`);

const q = (nome) => `"${nome.replace(/"/g, '""')}"`;
const achadas = new Map(); // url -> chave
const ondeEsta = []; // { tabela, coluna, tipo }

for (const { table_name: tabela, column_name: coluna, data_type: tipo } of colunas) {
  const { rows } = await cliente.query(
    `SELECT DISTINCT ${q(coluna)}::text AS v FROM ${q(tabela)} WHERE ${q(coluna)}::text LIKE '%.public.blob.vercel-storage.com/%'`,
  );
  if (rows.length === 0) continue;
  if (tipo === "ARRAY") {
    console.warn(`Aviso: ${tabela}.${coluna} é uma lista e tem endereço do Blob; fica como está, conferir à mão.`);
    continue;
  }
  ondeEsta.push({ tabela, coluna, tipo });
  for (const { v } of rows) for (const url of v.match(URL_DO_BLOB) ?? []) achadas.set(url, chaveDa(url));
}

const fotos = [...achadas].filter(([, chave]) => chave);
const outras = [...achadas].filter(([, chave]) => !chave);
console.log(`${fotos.length} fotos do Blob no banco, em ${ondeEsta.length} colunas.`);
if (outras.length) console.log(`${outras.length} endereços do Blob que não são foto ficam como estão (ex.: ${outras[0][0]}).`);
if (SO_LISTAR) {
  await cliente.end();
  process.exit(0);
}

const prontas = [];
let falhas = 0;
for (const [url, chave] of fotos) {
  const arquivo = path.join(PASTA, ...chave.split("/"));
  if (!existsSync(arquivo)) {
    try {
      const resposta = await fetch(url);
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      await mkdir(path.dirname(arquivo), { recursive: true });
      await writeFile(arquivo, Buffer.from(await resposta.arrayBuffer()));
    } catch (erro) {
      falhas++;
      console.warn(`Não baixei ${url}: ${erro.message} (o endereço antigo fica no banco)`);
      continue;
    }
  }
  prontas.push([url, `/fotos/${chave}`]);
}

await cliente.query("BEGIN");
for (const { tabela, coluna, tipo } of ondeEsta) {
  const json = tipo === "json" || tipo === "jsonb";
  for (const [antigo, novo] of prontas) {
    const valor = json ? `replace(${q(coluna)}::text, $1, $2)::${tipo}` : `replace(${q(coluna)}, $1, $2)`;
    await cliente.query(`UPDATE ${q(tabela)} SET ${q(coluna)} = ${valor} WHERE ${q(coluna)}::text LIKE '%' || $1 || '%'`, [
      antigo,
      novo,
    ]);
  }
}
await cliente.query("COMMIT");
await cliente.end();

console.log(`${prontas.length} fotos na pasta ${PASTA} e com endereço novo no banco do VPS. ${falhas} falharam.`);
