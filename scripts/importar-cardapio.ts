// Importa um cardápio inteiro, de um arquivo JSON, para um restaurante.
//
//   npx tsx scripts/importar-cardapio.ts cardapios/gostoso-burguer.json --criar
//   npx tsx scripts/importar-cardapio.ts cardapios/gostoso-burguer.json --criar --aplicar
//
// Nasceu da prospecção. Chegar no dono com o cardápio dele já montado é o
// que faz a conversa virar venda, e digitar trinta itens na mão, um a um,
// é o que faz isso não acontecer: é meia hora por restaurante visitado,
// antes de saber se ele quer.
//
// **Roda sem gravar nada por padrão.** Sem `--aplicar` ele só mostra o que
// faria. Isso é de propósito: o banco que importa é o de produção, e um
// cardápio escrito no restaurante errado não tem desfazer.
//
// A conexão vem do ambiente, nunca de um arquivo deste repositório:
//
//   $env:DATABASE_URL = "postgres://..."   (PowerShell, só naquela janela)
//
// Opções:
//   --criar        cria o restaurante se o slug ainda não existe (nasce rascunho)
//   --slug=nome    força o slug; sem ele, sai do nome do restaurante
//   --substituir   apaga o cardápio que já estiver lá antes de escrever
//   --aplicar      grava de verdade
import "dotenv/config";

import { readFileSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

type ItemDoArquivo = { nome: string; preco: number; descricao?: string };
type CategoriaDoArquivo = { nome: string; itens: ItemDoArquivo[] };
type Arquivo = {
  restaurante: {
    nome: string;
    cidade?: string;
    estado?: string;
    whatsapp?: string;
    instagram?: string;
    horario?: string;
  };
  categorias: CategoriaDoArquivo[];
};

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

function pegarOpcao(nome: string): string | null {
  const achado = process.argv.find((a) => a.startsWith(`--${nome}=`));
  return achado ? achado.slice(nome.length + 3) : null;
}

const temFlag = (nome: string) => process.argv.includes(`--${nome}`);

/** "Gostoso Burguer" -> "gostoso-burguer" */
function paraSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "18:00 as 02:00" -> { abre: "18:00", fecha: "02:00" } */
function lerHorario(texto: string | undefined) {
  if (!texto) return null;
  const horas = texto.match(/\d{1,2}:\d{2}/g);
  if (!horas || horas.length < 2) return null;
  const doisDigitos = (h: string) => (h.length === 4 ? `0${h}` : h);
  return { abre: doisDigitos(horas[0]), fecha: doisDigitos(horas[1]) };
}

const reais = (centavos: number) => (centavos / 100).toFixed(2).replace(".", ",");

async function main() {
  const caminho = process.argv[2];
  if (!caminho || caminho.startsWith("--")) {
    console.error("Falta o arquivo. Ex.: npx tsx scripts/importar-cardapio.ts cardapios/gostoso-burguer.json --criar");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error("Sem DATABASE_URL no ambiente.");
    process.exit(1);
  }

  const dados = JSON.parse(readFileSync(caminho, "utf8")) as Arquivo;
  const slug = pegarOpcao("slug") ?? paraSlug(dados.restaurante.nome);
  const aplicar = temFlag("aplicar");
  const substituir = temFlag("substituir");

  const itens = dados.categorias.reduce((n, c) => n + c.itens.length, 0);
  console.log(`\n${dados.restaurante.nome}  (/${slug})`);
  console.log(`${dados.categorias.length} categorias, ${itens} itens\n`);
  for (const categoria of dados.categorias) {
    console.log(`  ${categoria.nome}`);
    for (const item of categoria.itens) console.log(`    ${item.nome.padEnd(26)} R$ ${reais(item.preco)}`);
  }

  const restaurante = await db.restaurant.findUnique({ where: { slug }, select: { id: true, name: true, status: true } });

  if (!restaurante && !temFlag("criar")) {
    console.error(`\nNão existe restaurante com o slug "${slug}". Use --criar, ou --slug= com o certo.`);
    process.exit(1);
  }

  if (restaurante) {
    const [categorias, produtos, pedidos] = await Promise.all([
      db.menuCategory.count({ where: { restaurantId: restaurante.id } }),
      db.product.count({ where: { restaurantId: restaurante.id } }),
      db.order.count({ where: { restaurantId: restaurante.id } }),
    ]);
    console.log(`\nJá existe: ${restaurante.name} (${restaurante.status}) com ${categorias} categorias e ${produtos} produtos.`);
    // Apagar produto de restaurante que já vendeu é mexer no histórico do
    // pedido, não no cardápio. Quem quiser trocar o cardápio de um lugar
    // que já roda faz isso pelo painel, item a item, vendo o que some.
    if (substituir && pedidos > 0) {
      console.error(`\nEste restaurante já tem ${pedidos} pedidos. --substituir está bloqueado aqui.`);
      process.exit(1);
    }
    if (!substituir && produtos > 0) {
      console.log("Sem --substituir, o que já está lá fica e o novo entra junto.");
    }
  }

  if (!aplicar) {
    console.log("\n--- nada foi gravado (rode de novo com --aplicar) ---\n");
    return;
  }

  const horario = lerHorario(dados.restaurante.horario);

  const resultado = await db.$transaction(async (tx) => {
    let restaurantId = restaurante?.id;

    if (!restaurantId) {
      const criado = await tx.restaurant.create({
        data: {
          slug,
          name: dados.restaurante.nome,
          city: dados.restaurante.cidade,
          state: dados.restaurante.estado,
          whatsapp: dados.restaurante.whatsapp,
          instagram: dados.restaurante.instagram,
        },
        select: { id: true },
      });
      restaurantId = criado.id;

      if (horario) {
        await tx.openingHour.createMany({
          data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
            restaurantId: restaurantId!,
            weekday,
            opensAt: horario.abre,
            closesAt: horario.fecha,
          })),
        });
      }
    }

    if (substituir) {
      // os produtos vão junto, por cascata
      await tx.menuCategory.deleteMany({ where: { restaurantId } });
    }

    let categorias = 0;
    let produtos = 0;
    for (const [i, categoria] of dados.categorias.entries()) {
      const criada = await tx.menuCategory.create({
        data: { restaurantId, name: categoria.nome, sortOrder: i },
        select: { id: true },
      });
      categorias += 1;
      await tx.product.createMany({
        data: categoria.itens.map((item, j) => ({
          restaurantId: restaurantId!,
          categoryId: criada.id,
          name: item.nome,
          description: item.descricao || null,
          priceCents: item.preco,
          sortOrder: j,
        })),
      });
      produtos += categoria.itens.length;
    }

    return { restaurantId, categorias, produtos, nasceu: !restaurante };
  });

  console.log(`\n${resultado.nasceu ? "Restaurante criado" : "Restaurante já existia"}: ${resultado.restaurantId}`);
  console.log(`${resultado.categorias} categorias e ${resultado.produtos} produtos gravados.`);
  console.log(`\nO link só abre para quem está logado enquanto o restaurante for rascunho.`);
  console.log(`Para publicar, use o admin: Restaurantes > ${dados.restaurante.nome} > situação.\n`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exit(1);
  })
  .finally(() => void db.$disconnect());
