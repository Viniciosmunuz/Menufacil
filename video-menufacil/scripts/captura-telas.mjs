// Tira as fotos das telas de verdade que entram nos vídeos.
//
// Não há puppeteer aqui, mas o Remotion já traz um Chrome -- o mesmo que
// ele usa para renderizar. Este script abre esse Chrome num aparelho de
// 1170x2532 (iPhone 13/14, o que o `Aparelho` dos vídeos imita), manda a
// página carregar e pede a foto da altura inteira.
//
// Headless serve para foto, não para comportamento: relógio e
// atualização automática não rodam direito aqui. Para a foto, basta.
//
//   node scripts/captura-telas.mjs
import { openBrowser } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

/** o aparelho que as telas imitam */
const LARGURA = 390;
const DPR = 3;

/** o que fotografar: arquivo <- endereço, e até onde descer */
const TELAS = [
  { arquivo: "cardapio-longo.png", url: "https://menufacildelivery.com.br/restaurante/papaleguas", altura: 1500 },
];

const destino = path.join(process.cwd(), "public", "telas");

const navegador = await openBrowser("chrome", { logLevel: "error" });

for (const tela of TELAS) {
  const pagina = await navegador.newPage({ logLevel: "error", indent: false });
  await pagina.setViewport({ width: LARGURA, height: tela.altura, deviceScaleFactor: DPR });
  await pagina.goto({ url: tela.url, timeout: 60000 });
  // dar tempo para fonte, imagem e o que entra depois do primeiro quadro
  await new Promise((r) => setTimeout(r, 6000));
  const cliente = pagina._client();
  const resposta = await cliente.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    // escala 1: o deviceScaleFactor já multiplica, e os dois juntos dariam 9x
    clip: { x: 0, y: 0, width: LARGURA, height: tela.altura, scale: 1 },
  });
  // o cliente do Remotion devolve a resposta embrulhada num { value }
  const data = resposta.data ?? resposta.value?.data ?? resposta.value;
  fs.writeFileSync(path.join(destino, tela.arquivo), Buffer.from(data, "base64"));
  console.log(tela.arquivo, "ok");
  await pagina.close();
}

await navegador.close({ silent: true });
