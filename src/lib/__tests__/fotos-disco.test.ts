import path from "node:path";

import { describe, expect, it } from "vitest";

import { arquivoDaFoto, enderecoDaFoto, tipoDaFoto } from "@/lib/fotos-disco";

// Fotos numa pasta do servidor (VPS): a rota /fotos/... é pública, então
// nenhum caminho pode sair da pasta.

const PASTA = path.resolve("/srv/menufacil/fotos");

describe("arquivoDaFoto", () => {
  it("monta o arquivo dentro da pasta", () => {
    expect(arquivoDaFoto(PASTA, "abc/logo-1.webp")).toBe(path.join(PASTA, "abc", "logo-1.webp"));
  });

  it("recusa quem tenta sair da pasta", () => {
    for (const chave of ["../.env", "abc/../../.env", "/etc/passwd", "abc//x.webp", "abc\\..\\x", "a\0b.webp", "", "./x.webp"]) {
      expect(arquivoDaFoto(PASTA, chave)).toBeNull();
    }
  });
});

describe("enderecoDaFoto", () => {
  it("fica sob /fotos/", () => {
    expect(enderecoDaFoto("abc/logo-1.webp")).toBe("/fotos/abc/logo-1.webp");
  });
});

describe("tipoDaFoto", () => {
  it("só imagem", () => {
    expect(tipoDaFoto("x.webp")).toBe("image/webp");
    expect(tipoDaFoto("x.JPG")).toBe("image/jpeg");
    expect(tipoDaFoto("x.svg")).toBeNull();
    expect(tipoDaFoto("x.html")).toBeNull();
    expect(tipoDaFoto(".env")).toBeNull();
  });
});
