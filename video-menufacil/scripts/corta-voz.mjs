// Corta a narração de uma peça em uma faixa por frase.
//
// Rodar de dentro de video-menufacil, com o mp3 ja decodificado em WAV:
//   npx remotion ffmpeg -i public/narracao-perdido.mp3 -ar 44100 -ac 1 //     -c:a pcm_s16le narracao.wav
//   node scripts/corta-voz.mjs narracao.wav public/voz-perdido
//
// A pasta de saída é que diz quais são os cortes: o nome dela é a chave
// da tabela CORTES abaixo.
//
// O ffmpeg que vem com o Remotion é enxuto: não traz afade nem loudnorm.
// Como o trabalho aqui é pouco (recortar, dar um fade de alguns
// milissegundos e igualar o volume), ele sai em Node, sobre o WAV já
// decodificado -- e sem depender de nada instalado na máquina.
import fs from "node:fs";

const TAXA = 44100;
const ENTRADA = process.argv[2];
const SAIDA = process.argv[3];

/** [começo, fim] de cada frase, em segundos, medidos pelos silêncios */
const CORTES = {
  "voz-perdido": [
    [0.0, 2.78], [3.08, 5.4], [5.69, 10.26], [10.59, 13.61], [14.11, 17.05],
    [17.37, 21.13], [21.44, 24.3], [24.68, 27.15], [27.57, 31.65], [32.06, 36.05],
  ],
  // o story: oito frases, e duas delas trazem uma pausa por dentro, no
  // ponto final do meio. Por isso os silêncios medidos são nove, e não
  // sete: duas frases vão inteiras, pausa junto.
  "voz-historia": [
    [0.0, 2.52], [2.62, 6.17], [6.26, 9.24], [9.3, 11.98],
    [12.03, 16.08], [16.2, 19.16], [19.23, 22.03], [22.14, 23.88],
  ],
};

const FRASE = CORTES[SAIDA.split(/[\\/]/).filter(Boolean).pop()];
if (!FRASE) throw new Error("não sei cortar para " + SAIDA);

const bruto = fs.readFileSync(ENTRADA);
// o cabeçalho WAV deste arquivo é o padrão de 44 bytes; as amostras são
// 16 bits com sinal
const dados = bruto.subarray(44);
const total = Math.floor(dados.length / 2);
const amostra = (i) => dados.readInt16LE(i * 2) / 32768;

/** grava um WAV mono de 16 bits */
const grava = (nome, v) => {
  const b = Buffer.alloc(44 + v.length * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + v.length * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(TAXA, 24);
  b.writeUInt32LE(TAXA * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(v.length * 2, 40);
  for (let i = 0; i < v.length; i++) {
    const x = Math.max(-1, Math.min(1, v[i]));
    b.writeInt16LE(Math.round(x * 32767), 44 + i * 2);
  }
  fs.writeFileSync(nome, b);
};

// o alvo é o mesmo das outras peças: -14 LUFS. Sem a medida de loudness
// de verdade, uso o RMS do arquivo inteiro como referência e aplico o
// mesmo ganho a todas as faixas -- assim nenhuma frase fica mais alta
// que a outra, que é o que importa aqui.
let soma = 0;
for (let i = 0; i < total; i++) soma += amostra(i) ** 2;
const rms = Math.sqrt(soma / total);
const ganho = Math.min(4, 10 ** ((-20 - 20 * Math.log10(rms)) / 20));

const FADE = Math.round(0.012 * TAXA);
const relatorio = [];

FRASE.forEach(([a, b], k) => {
  const i0 = Math.round(a * TAXA);
  const i1 = Math.min(total, Math.round(b * TAXA));
  const n = i1 - i0;
  const v = new Float32Array(n);
  let pico = 0;
  for (let i = 0; i < n; i++) {
    let x = amostra(i0 + i) * ganho;
    // o fade existe para o corte não estalar
    if (i < FADE) x *= i / FADE;
    if (i > n - FADE) x *= (n - i) / FADE;
    v[i] = x;
    pico = Math.max(pico, Math.abs(x));
  }
  // teto de -1.5 dBTP, como nas outras peças
  const teto = 10 ** (-1.5 / 20);
  if (pico > teto) for (let i = 0; i < n; i++) v[i] *= teto / pico;
  grava(`${SAIDA}/${k + 1}.wav`, v);
  relatorio.push(`${k + 1}.wav  ${(n / TAXA).toFixed(2)}s  pico ${(20 * Math.log10(Math.min(pico, teto))).toFixed(1)} dB`);
});

console.log(`ganho aplicado: ${(20 * Math.log10(ganho)).toFixed(1)} dB`);
console.log(relatorio.join("\n"));
