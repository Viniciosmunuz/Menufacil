import "server-only";

import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { del, put } from "@vercel/blob";
import sharp, { type Sharp } from "sharp";

import { arquivoDaFoto, enderecoDaFoto, pastaDasFotos } from "@/lib/fotos-disco";

// Fotos do restaurante e do cardápio. Toda imagem passa pelo sharp: gira
// conforme a câmera, reduz para o tamanho de uso, vira WebP e perde os
// metadados (inclusive a localização GPS que o celular grava na foto).
//
// O armazenamento fica atrás de um "driver": "local" grava em public/uploads
// (só desenvolvimento); "vercel-blob" usa o Vercel Blob, ligado sozinho
// quando existe BLOB_READ_WRITE_TOKEN; "disco" grava numa pasta do próprio
// servidor (UPLOADS_DIR), para quando o site roda num VPS, e a rota
// /fotos/... entrega o arquivo. Outro provedor (S3/R2) entra aqui sem
// mudar quem chama saveImage.

export type ImageKind = "logo" | "cover" | "banner" | "product" | "descanso" | "chat" | "entregador";

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

const presets: Record<ImageKind, (img: Sharp) => Sharp> = {
  logo: (img) => img.resize(512, 512, { fit: "cover" }),
  // A capa sobe inteira, e quem corta é o enquadramento do painel.
  //
  // Era `fit: "cover"` em 1600x900: a foto já chegava cortada no
  // servidor, e os controles de aproximar e mover só podiam andar
  // dentro do que tinha sobrado. Quem mandasse uma foto em pé perdia o
  // alto e o pé antes de ver a prévia.
  cover: (img) => img.resize(1600, 1600, { fit: "inside", withoutEnlargement: true }),
  // O banner não é cortado ao subir. Antes saía em 16:9 à força, e um
  // cartaz quadrado perdia o alto e o pé antes de o dono poder fazer
  // nada; agora ele chega inteiro e o dono enquadra no painel, olhando.
  // Nome próprio para o arquivo se reconhecer no armazenamento: trocar
  // a capa não pode apagar um banner por engano.
  banner: (img) => img.resize(1600, 1600, { fit: "inside", withoutEnlargement: true }),
  // 800 chega: a foto aparece no máximo numa folha de 512px de largura, e
  // o que se vê na lista é um quadrado de 112px. Guardar 1000 só engordava
  // o arquivo e o que a transformação tem de ler.
  product: (img) => img.resize(800, 800, { fit: "inside", withoutEnlargement: true }),
  // o cartaz do totem é feito à parte, muitas vezes em pé (o tablet fica
  // em pé no balcão): aqui não se corta nada, só se limita o tamanho
  descanso: (img) => img.resize(1400, 2000, { fit: "inside", withoutEnlargement: true }),
  // O que entra pela conversa quase sempre é print de comprovante, e
  // comprovante tem letra miúda: cortar o tamanho embaixo de 1200 deixa o
  // valor e o nome ilegíveis justamente na hora de conferir. Em pé ou
  // deitada, a foto cabe dentro do quadrado sem perder proporção.
  chat: (img) => img.resize(1200, 1600, { fit: "inside", withoutEnlargement: true }),
  // Retrato, e pequeno: na tela do cliente ele aparece num circulo de
  // 48px, e no painel numa lista. Cortado em quadrado porque foto de
  // rosto tirada na hora vem em pe, e o circulo corta a testa se nao for.
  entregador: (img) => img.resize(512, 512, { fit: "cover" }),
};

export class ImageError extends Error {}

interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<string>;
  remove(url: string): Promise<void>;
}

const localDriver: StorageDriver = {
  async put(key, data) {
    const file = path.join(process.cwd(), "public", "uploads", key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
    return `/uploads/${key}`;
  },
  async remove(url) {
    if (!url.startsWith("/uploads/") || url.includes("..")) return;
    await unlink(path.join(process.cwd(), "public", url)).catch(() => {});
  },
};

/**
 * Fotos numa pasta do servidor (VPS).
 *
 * Não dá para gravar em public/: o `next start` só entrega o que já estava
 * em public/ na hora do build. Por isso a pasta fica fora do projeto
 * (UPLOADS_DIR, que sobrevive a cada publicação nova) e quem entrega é a
 * rota /fotos/[...caminho] -- ou o Nginx, direto, se estiver configurado.
 */
const discoDriver: StorageDriver = {
  async put(key, data) {
    const file = arquivoDaFoto(pastaDasFotos(), key);
    if (!file) throw new ImageError("Não consegui guardar a foto.");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data);
    return enderecoDaFoto(key);
  },
  async remove(url) {
    if (!url.startsWith("/fotos/")) return;
    const file = arquivoDaFoto(pastaDasFotos(), url.slice("/fotos/".length));
    if (file) await unlink(file).catch(() => {});
  },
};

const vercelBlobDriver: StorageDriver = {
  async put(key, data, contentType) {
    const blob = await put(`menufacil/${key}`, data, {
      access: "public",
      contentType,
      addRandomSuffix: false, // o nome já é aleatório
      cacheControlMaxAge: 60 * 60 * 24 * 365, // nome novo a cada troca: pode guardar por muito tempo
    });
    return blob.url;
  },
  async remove(url) {
    if (!/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(url)) return;
    await del(url);
  },
};

function driver(): StorageDriver {
  const name =
    process.env.STORAGE_DRIVER ||
    (process.env.BLOB_READ_WRITE_TOKEN ? "vercel-blob" : process.env.NODE_ENV === "production" ? "" : "local");
  if (name === "local") return localDriver;
  if (name === "vercel-blob") return vercelBlobDriver;
  if (name === "disco") return discoDriver;
  throw new ImageError("O envio de fotos ainda não está configurado neste servidor.");
}

/** um arquivo de verdade foi escolhido no campo? */
export function hasFile(value: FormDataEntryValue | null): value is File {
  return typeof value === "object" && value !== null && value.size > 0;
}

export async function saveImage(params: { restaurantId: string; kind: ImageKind; file: File }) {
  return (await saveImageComMedida(params)).url;
}

/**
 * Igual ao `saveImage`, e devolve também a medida do arquivo guardado.
 *
 * É o banner que precisa dela: ele não é mais cortado ao subir, então
 * cada um tem a sua proporção, e é com ela que o cardápio sabe onde a
 * imagem inteira cabe dentro da faixa.
 */
export async function saveImageComMedida(params: { restaurantId: string; kind: ImageKind; file: File }) {
  const { restaurantId, kind, file } = params;
  if (file.size > MAX_INPUT_BYTES) throw new ImageError("A foto é muito grande. Use uma de até 8 MB.");
  if (file.type && !ACCEPTED_TYPES.includes(file.type)) {
    throw new ImageError("Formato de foto não aceito. Use JPG, PNG ou WebP.");
  }

  let output: Buffer;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    output = await presets[kind](sharp(input, { failOn: "error" }).rotate()).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new ImageError("Não consegui abrir essa foto. Tente outra ou tire um print dela.");
  }

  const { width = 0, height = 0 } = await sharp(output).metadata();
  const key = `${restaurantId}/${kind}-${randomBytes(8).toString("hex")}.webp`;
  return { url: await driver().put(key, output, "image/webp"), width, height };
}

export async function deleteImage(url: string | null | undefined) {
  if (!url) return;
  try {
    await driver().remove(url);
  } catch {
    // apagar a foto antiga não pode impedir a alteração principal
  }
}
