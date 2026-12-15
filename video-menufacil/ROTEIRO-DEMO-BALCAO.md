# Demonstração no balcão — narração

Composição `DemoBalcao` (1920×1080, 30 fps, 52,8 s, mudo). A filmagem é
dele, gravada de verdade: celular do cliente, impressora e painel na
mesma mesa.

## O texto, para gerar a voz

Sem marcação nenhuma, para colar direto no ElevenLabs. A pontuação é que
faz as pausas — não mexer nela.

```
Deixa eu te mostrar como um pedido entra no Menu Fácil.

O celular do cliente, a impressora do balcão e o painel do restaurante.

O cliente abre o link. Não baixa aplicativo, não cria conta.

Escolhe o que quer, do jeito dele.

O preço vai fechando enquanto ele escolhe.

No carrinho, ele confere tudo.

Põe o nome e o WhatsApp.

O endereço, e como vai pagar.

Nada disso o restaurante vai digitar depois.

E confirma.

Pronto. O pedido nasceu.

Olha a impressora: o papel já está saindo.

E no painel o pedido aparece: nome, endereço e valor.

Do toque do cliente ao papel na mão da cozinha: quatro segundos e meio.
```

119 palavras. A 150 palavras por minuto dá uns 48 s de fala, que cabe
nos 52,8 s com respiro entre as frases.

## O que foi medido na filmagem

Quadro a quadro, não no olho. **Do toque ao papel: 4,5 segundos** — o
dedo confirma aos 38,5 s da filmagem e o papel aparece aos 43,5 s. É o
número da última frase, e ele sai da medição, não de soar bem.

Os outros marcos da filmagem: 40,5 s "Pedido #1 criado"; 46,0 s o pedido
entra no painel.

## A voz, e como ela foi encaixada

Gravada no ElevenLabs (Daniel, Brazilian Conversational), 42,1 s. O
arquivo encaixado vive em `public/narracao.wav`.

A voz corrida não servia: 42,1 s de fala para 46,6 s de filme, e as
frases caíam fora das cenas. Como não há whisper nesta máquina, os
cortes saíram da **detecção de silêncio** (`silencedetect`, -38 dB,
0,22 s), e cada um dos 22 trechos foi conferido pela contagem de
palavras até fechar nas 14 frases do roteiro.

Depois cada frase foi para o segundo da cena dela, com o corte no meio
do silêncio que a separa da anterior -- assim não come respiração nem
deixa clique. As pausas entre as frases foram alargadas onde a filmagem
arrasta (o preenchimento do formulário) e deixadas curtas onde ela anda.

Três frases estão presas a um quadro e não se mexem:

| frase | cai em | porque |
|---|---|---|
| "E confirma." | 34,8 s | o dedo aperta aos 35,1 s |
| "Olha a impressora..." | 39,8 s | o papel aparece aos 40,1 s |
| "E no painel o pedido aparece..." | 43,1 s | o pedido entra aos 42,6 s |

A última frase começa sobre a filmagem e termina sobre o cartão da
marca; por isso a legenda troca de branco para cinza na virada, senão
sumiria no papel claro.

## Decisões que já foram tomadas

- **O áudio do original saiu.** Era só ruído de sala (-35 dB de média,
  sem fala). Não entrou trilha, nem som de impressora.
- **O sino é o do sistema.** `public/som-sino.wav` do Menu Fácil, que é o
  `SOM_PADRAO` de `src/lib/aviso-local.ts` -- quem já usa reconhece. Toca
  no segundo em que o pedido cai no painel, a 0,3 do volume: cheio ele
  bate em -0,1 dB, acima do pico da voz, e assustaria em vez de avisar.
  Assim fica uns 6 dB abaixo da fala.
- **Sem movimento de câmera.** Teve uma versão com aproximação nos dois
  momentos. A origem é 1280×720; fechar 1,5× levava a quase o dobro de
  ampliação e amolecia a imagem justo onde ela precisa estar nítida.
- **O cartão é 1440×810**, e não maior: a 1664 a ampliação já passava de
  30%.
- **A marcação é no papel e na linha do pedido**, não no aparelho
  inteiro. O celular do painel está deitado para trás e torto, então em
  perspectiva ele é um quadrilátero: nenhum retângulo, nem girado,
  encosta nos quatro cantos dele.
- **O fecho é só a marca.** O número foi para a fala.

## O que ficou em aberto

- **O meio arrasta.** Preencher nome, endereço e pagamento leva 11 s
  reais. Dá para passar esse trecho a 1,5× e economizar uns 4 s, mas
  acelerar vídeo real aparece.
- **É 16:9.** A filmagem é deitada e o assunto são os três aparelhos
  lado a lado. Para story, o caminho é outro enquadramento, não um corte
  deste.
