// Gera os SEIS arquivos de som do aviso de pedido novo.
//
// Som de aviso tem de ser curto, reconhecível de longe e suportável cem
// vezes por noite. Três nascem aqui (carrilhão, marimba, digital) e três
// vêm prontos de `sons-originais/` (sino, campainha, alerta) -- mas todos
// passam pelo mesmo acabamento e saem em `public/`, para ninguém ficar
// mais baixo que o vizinho.
//
// Os originais ficam intocados na pasta ao lado de propósito: assim dá
// para rodar isto quantas vezes for preciso sem ir degradando o arquivo
// a cada passada.
//
// Rodar: node scripts/gerar-sons.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TAXA = 44100;

/** envelope de sino: ataque quase instantâneo e cauda que some sozinha */
const decai = (t, meiaVida) => Math.exp(-t / meiaVida);

/** sobe em 4 ms para o alto-falante não estalar no começo da nota */
const semEstalo = (t) => Math.min(1, t / 0.004);

/**
 * Uma nota feita de parciais.
 *
 * `parciais` são pares [multiplicador da frequência, peso]. Sino de
 * verdade não é harmônico: é isso que separa um sino de um apito.
 */
function nota({ freq, duracao, meiaVida, parciais, inicio = 0 }) {
  const amostras = Math.round(duracao * TAXA);
  const saida = new Float64Array(amostras);
  for (let i = 0; i < amostras; i++) {
    const t = i / TAXA;
    let v = 0;
    for (const [mult, peso] of parciais) {
      // os parciais agudos somem antes dos graves, como no metal
      v += peso * Math.sin(2 * Math.PI * freq * mult * t) * decai(t, meiaVida / Math.sqrt(mult));
    }
    saida[i] = v * semEstalo(t);
  }
  return { inicio, saida };
}

/** junta as notas numa trilha só, cada uma no seu instante */
function misturar(notas) {
  const fim = Math.max(...notas.map((n) => Math.round(n.inicio * TAXA) + n.saida.length));
  const trilha = new Float64Array(fim);
  for (const n of notas) {
    const deslocamento = Math.round(n.inicio * TAXA);
    for (let i = 0; i < n.saida.length; i++) trilha[deslocamento + i] += n.saida[i];
  }
  return trilha;
}

/** deixa todos com o mesmo volume de pico */
function normalizar(trilha, pico = 0.985) {
  let maior = 0;
  for (const v of trilha) maior = Math.max(maior, Math.abs(v));
  if (maior === 0) return trilha;
  const fator = pico / maior;
  for (let i = 0; i < trilha.length; i++) trilha[i] *= fator;
  return trilha;
}

/**
 * O quanto o som ENCHE, que não é o quanto ele pica.
 *
 * Normalizar só o pico não deixa nada mais alto: um sino tem um estalo
 * curtíssimo no começo e uma cauda fraquinha, então o pico já está no
 * teto enquanto o corpo do som continua baixo. Quem ouve julga pelo
 * corpo, não pelo estalo -- é por isso que o sino sumia no barulho da
 * cozinha mesmo com o volume do computador no máximo.
 *
 * A conta é feita só no trecho de 300 ms mais forte, e não no arquivo
 * inteiro. Medir tudo foi o erro da primeira tentativa: a cauda quase
 * muda de um sino de dois segundos puxava a média para baixo, e eu
 * acabei afinando contra um número que não tinha nada a ver com o que
 * se ouve.
 */
const JANELA = Math.round(0.3 * TAXA);

function corpo(trilha) {
  const largura = Math.min(JANELA, trilha.length);
  let soma = 0;
  for (let i = 0; i < largura; i++) soma += trilha[i] * trilha[i];
  let maior = soma;
  for (let i = largura; i < trilha.length; i++) {
    soma += trilha[i] * trilha[i] - trilha[i - largura] * trilha[i - largura];
    if (soma > maior) maior = soma;
  }
  return Math.sqrt(maior / largura);
}

/** o empurrão máximo: daqui para cima o sino começa a virar chiado */
const EMPURRAO_MAX = 5;

/** onde os seis vão se encontrar, medido pelo `corpo` */
const ALVO = 0.55;

/**
 * Sobe o corpo do som sem estourar, e põe os seis no mesmo nível.
 *
 * A conta amassa o que passa do teto em vez de cortar reto (é o que a
 * tangente hiperbólica faz): o estalo do começo cede um pouco, o corpo
 * do som sobe muito, e não fica aquele chiado de onda cortada. Sobre um
 * sino, isso se ouve como "mais cheio", não como distorção -- desde que
 * o empurrão não passe do teto acima.
 *
 * Cada som precisa de um empurrão diferente para chegar no mesmo lugar
 * (o "digital" nasce magro, a "campainha" nasce gorda), então ele é
 * procurado por tentativa. Nivelar é o ponto: trocar de som no painel
 * não pode mudar o susto.
 *
 * Pedido dele em 30/11/2026: "deixe o mais alto possível". O limite não
 * é o teto do arquivo; é onde o sino ainda soa como sino.
 */
function encorpar(trilha) {
  const base = normalizar(Float64Array.from(trilha), 1);
  let saida = normalizar(Float64Array.from(base), 0.985);
  let usado = 0;
  for (let empurrao = 0.5; empurrao <= EMPURRAO_MAX; empurrao += 0.1) {
    const teto = Math.tanh(empurrao);
    saida = normalizar(Float64Array.from(base, (v) => Math.tanh(empurrao * v) / teto), 0.985);
    usado = empurrao;
    if (corpo(saida) >= ALVO) break;
  }
  return { saida, usado };
}

/** lê um .wav mono de 16 bits e devolve a trilha em -1..1 */
function lerWav(caminho) {
  const bruto = readFileSync(caminho);
  // o bloco "data" não está sempre no mesmo lugar: procurar é mais seguro
  const inicio = bruto.indexOf("data", 12, "ascii") + 8;
  const amostras = bruto.readUInt32LE(inicio - 4) / 2;
  const trilha = new Float64Array(amostras);
  for (let i = 0; i < amostras; i++) trilha[i] = bruto.readInt16LE(inicio + i * 2) / 32768;
  return trilha;
}

function wav(trilha) {
  const dados = Buffer.alloc(trilha.length * 2);
  for (let i = 0; i < trilha.length; i++) {
    const v = Math.max(-1, Math.min(1, trilha[i]));
    dados.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const cabecalho = Buffer.alloc(44);
  cabecalho.write("RIFF", 0);
  cabecalho.writeUInt32LE(36 + dados.length, 4);
  cabecalho.write("WAVE", 8);
  cabecalho.write("fmt ", 12);
  cabecalho.writeUInt32LE(16, 16);
  cabecalho.writeUInt16LE(1, 20); // PCM
  cabecalho.writeUInt16LE(1, 22); // mono
  cabecalho.writeUInt32LE(TAXA, 24);
  cabecalho.writeUInt32LE(TAXA * 2, 28);
  cabecalho.writeUInt16LE(2, 32);
  cabecalho.writeUInt16LE(16, 34);
  cabecalho.write("data", 36);
  cabecalho.writeUInt32LE(dados.length, 40);
  return Buffer.concat([cabecalho, dados]);
}

// parciais de sino: a quinta e a oitava com peso, e um agudo inarmônico
// que dá o brilho dos primeiros instantes
const SINO = [
  [1, 1],
  [2, 0.55],
  [2.76, 0.32],
  [5.4, 0.16],
  [8.1, 0.07],
];

// madeira: fundamental forte e a quarta oitava, que é o "toc" da baqueta
const MADEIRA = [
  [1, 1],
  [4, 0.42],
  [9.2, 0.12],
];

const SONS = {
  // três notas descendo, como o carrilhão de uma porta de loja
  "som-carrilhao.wav": misturar([
    nota({ freq: 1318.5, duracao: 1.6, meiaVida: 0.55, parciais: SINO, inicio: 0 }),
    nota({ freq: 1046.5, duracao: 1.6, meiaVida: 0.6, parciais: SINO, inicio: 0.17 }),
    nota({ freq: 784.0, duracao: 2.0, meiaVida: 0.85, parciais: SINO, inicio: 0.34 }),
  ]),

  // duas notas de madeira, quentes e curtas: avisa sem assustar
  "som-marimba.wav": misturar([
    nota({ freq: 880.0, duracao: 0.75, meiaVida: 0.2, parciais: MADEIRA, inicio: 0 }),
    nota({ freq: 1174.7, duracao: 0.95, meiaVida: 0.26, parciais: MADEIRA, inicio: 0.13 }),
  ]),

  // dois bipes limpos, para quem prefere o som de aparelho ao de sino
  "som-digital.wav": misturar([
    nota({ freq: 1244.5, duracao: 0.13, meiaVida: 0.055, parciais: [[1, 1], [2, 0.22]], inicio: 0 }),
    nota({ freq: 1661.2, duracao: 0.22, meiaVida: 0.075, parciais: [[1, 1], [2, 0.22]], inicio: 0.16 }),
  ]),
};

// os três que já existiam entram pelo mesmo acabamento
const origem = join(import.meta.dirname, "sons-originais");
for (const nome of ["som-sino.wav", "som-campainha.wav", "som-alerta.wav"]) {
  SONS[nome] = lerWav(join(origem, nome));
}

const destino = join(import.meta.dirname, "..", "public");
for (const [nome, cru] of Object.entries(SONS)) {
  const antes = corpo(normalizar(Float64Array.from(cru), 0.985));
  const { saida, usado } = encorpar(cru);
  const arquivo = wav(saida);
  writeFileSync(join(destino, nome), arquivo);
  console.log(
    `${nome.padEnd(20)} ${(saida.length / TAXA).toFixed(2)}s  corpo ${antes.toFixed(3)} -> ${corpo(saida).toFixed(3)}` +
      `  (empurrão ${usado.toFixed(1)})  ${(arquivo.length / 1024).toFixed(0)} KB`,
  );
}
