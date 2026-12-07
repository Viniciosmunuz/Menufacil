# Pedido perdido no WhatsApp — roteiro

Reel vertical de **38,5 segundos**, 1080×1920, com locução.
Composição `PedidoPerdido` (`src/PedidoPerdido.tsx`).

Render:

```
npx remotion render PedidoPerdido out/pedido-perdido.mp4
```

---

## O que a peça diz

O pedido chega partido em três mensagens no WhatsApp, e quem junta é o
dono — com a cozinha cheia. No Menu Fácil quem monta o pedido é o
cliente, e ele chega inteiro, pago, num lugar só.

**O ângulo é só este.** As outras peças já usaram "o sistema parte por
parte" (vídeo e carrossel 1), "a conta da comissão do app" (carrossel 2)
e "o WhatsApp não foi feito pra vender" (carrossel 3). Nenhuma repete a
outra.

---

## A locução

Dez frases. Mesma voz do `Comercial` e da `Chamada` (ElevenLabs).
**Uma faixa por frase**, em `public/voz-perdido/1.wav` … `10.wav`, em
−14 LUFS — assim o respiro fica entre as frases e a cena anda no passo
dela sem esticar a voz.

`TEM_VOZ` liga e desliga a locução no arquivo da composição.

| # | em | dura | frase |
|---|------|------|------|
| 1 | 0,4 s | 2,78 s | O pedido chega assim: no meio da conversa. |
| 2 | 3,6 s | 2,32 s | Um pedaço aqui, outro lá embaixo. |
| 3 | 6,8 s | 4,57 s | O item numa mensagem. A observação em outra. O endereço em outra. |
| 4 | 11,9 s | 3,02 s | E é você quem junta tudo, com a cozinha cheia. |
| 5 | 15,6 s | 2,94 s | No Menu Fácil, quem monta o pedido é o cliente. |
| 6 | 19,0 s | 3,76 s | Ele escolhe o prato, escreve a observação e põe o endereço. |
| 7 | 23,0 s | 2,86 s | E paga no Pix ali mesmo, sem sair do cardápio. |
| 8 | 26,6 s | 2,47 s | O pedido chega inteiro, num lugar só. |
| 9 | 29,4 s | 4,08 s | Item, observação, endereço e a taxa do bairro já somada. |
| 10 | 34,0 s | 3,99 s | Quer ver funcionando? menufacildelivery ponto com ponto br. |

Os tempos acima são os da locução de verdade (voz Daniel, 07/12/2026),
medidos faixa por faixa. O arquivo inteiro fica em
`public/narracao-perdido.mp3`; os cortes saem dele com
`scripts/corta-voz.mjs`.

---

## As cenas

**1 · A conversa enchendo — 0 a 6,4 s**
A caixa de entrada do dono. O cliente chega branco à esquerda, a loja
responde verde à direita. Oito mensagens em seis segundos: "boa noite,
tão entregando?", "manda o cardápio?", e o pedido vindo em pedaços.

**2 · As três mensagens — 6,4 a 15,2 s**
O resto da conversa apaga. Três bolhas acendem em laranja, **uma por
vez**, cada uma na palavra da locução: **o item**, **a observação**, **o
endereço**.

**3 · O pedido sendo feito — 15,2 a 26,2 s**
Telas de verdade do sistema, na ordem em que o cliente as vê:
o cardápio rolando · o prato aberto (Contra filé, R$ 34,00) com o campo
**"Alguma observação?"** aceso · toque em *Adicionar* · o carrinho ·
toque em *Finalizar pedido* · o endereço com o **ponto de referência**
aceso · toque no *Pix* · o QR virando **Pagamento confirmado**.

Os dois realces repetem os rótulos da conversa de propósito: é o que
liga as duas metades do vídeo.

**4 · A comanda — 26,2 a 33,6 s**
O pedido inteiro no painel, já **Pago · Pix**. As linhas acendem na
ordem em que a locução as lista: item, observação, endereço, total.

**5 · O fecho — 33,6 a 38,5 s**
A marca, "Quer ver uma demonstração?" e `menufacildelivery.com.br`.

---

## O texto na tela

Com locução, **o texto grande não repete a fala**. Só aparecem:

- o gancho, do começo até a virada do cardápio:
  > Quando o pedido / fica perdido / **no meio da conversa…**
- os rótulos dos realces (*o item*, *a observação*, *o endereço*);
- o fecho.

Fonte: Bricolage Grotesque pesada, uma só, destaque pela cor. A Nunito
fica dentro das telas do sistema, que é onde ela mora.

---

## O som

Sem música — ela entra no Instagram. O que o arquivo traz:

- o estalo de cada mensagem (enviada / recebida), bem baixo;
- o toque em cada botão do cardápio;
- um acorde curto quando o Pix confirma.

Nada de som de transição: ele já mandou tirar uma vez.

---

## Decisões que não mudam sem motivo

- **A tela é a do dono.** Nos vídeos da Lia quem segura o telefone é o
  cliente, e o verde fica com ele. Aqui é o contrário: o vídeo mostra ao
  dono a própria caixa de entrada.
- **O pedido é o das capturas**: contra filé de R$ 34,00, rua das Flores
  128, perto da praça, taxa de R$ 3,00, total R$ 37,00. Trocar o prato
  exige capturas novas das quatro telas — senão o vídeo conta dois
  pedidos diferentes.
- **A tela do Pix é desenhada**, não capturada: a de verdade traz um
  código que paga uma conta de verdade.
- **Os 250 px de baixo são do Instagram.** Legenda, botões e barra de
  progresso ficam por cima do vídeo; nada nosso entra nessa faixa.
- **Nenhum número é medido.** Nome, telefone e rua são cena. Só a taxa
  de R$ 3,00 é real: é a que o Papaléguas cobra nos bairros dele.

---

## A legenda do post

> Quando o pedido fica espalhado no WhatsApp, aumenta a chance de
> esquecer um item, o endereço ou a observação.
>
> No Menu Fácil o cliente monta o pedido no cardápio, escreve a
> observação, põe o endereço com ponto de referência e paga no Pix ali
> mesmo. O pedido chega no seu painel inteiro, somado e pago.
>
> Quer ver uma demonstração? menufacildelivery.com.br

**Sem abrir com dia e hora.** Nada de "sábado à noite" nem parecidos,
nem na legenda nem na locução.
