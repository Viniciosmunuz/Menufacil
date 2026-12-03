# Narração da demonstração (delivery + Lia) — versão 2

Para a composição `Demonstracao`, vertical, telas reais do Papaléguas no
ar.

A narração **não lê a tela**. Ela apresenta o produto, diz que aquilo é
uma demonstração, e nomeia os dois caminhos que o vídeo mostra: o pedido
feito pelo sistema e o pedido feito pelo WhatsApp.

**O que mudou da versão 1:** o pedido chegando no painel tinha um bloco
só, de passagem, e o vídeo mostrava a cozinha por sete segundos. Agora
são três blocos — o pedido entrando, o que o dono faz com ele, e a
comanda saindo —, porque é a parte que responde a pergunta do dono: *"e
do meu lado, como é?"*.

---

## 1. Para colar no ElevenLabs

Cole o bloco inteiro de uma vez. As linhas em branco são as pausas, e é
delas que saem os cortes do vídeo — **não as tire**.

```
Esse é o Menu Fácil. O que você vai ver é uma demonstração com as telas do sistema no ar, e como ele responde aos dois jeitos que o seu cliente pede.

Cada restaurante tem um link só dele. O cliente abre no celular e vê o cardápio como ele está hoje: com foto, com preço, e sem o que já acabou.

Daí em diante, quem monta o pedido é ele. Escolhe, ajusta do jeito que gosta, e o restaurante recebe isso escrito.

Endereço, entrega e pagamento ficam na mesma tela. A conta fecha na frente do cliente, antes de ele confirmar.

E aqui começa a sua parte. No mesmo instante em que o cliente confirma, o pedido aparece no seu painel, com o nome dele, o endereço, o que foi pedido e o valor. Junto com um toque, para ninguém perder pedido no meio do movimento.

Você confere e aceita com um toque. Dali em diante é você quem manda o pedido andar: em preparo, saiu para entrega, entregue. E o cliente acompanha cada passo pelo mesmo link, sem precisar perguntar nada.

Na cozinha, a comanda sai impressa com o pedido inteiro, do jeito que a cozinha precisa ler. Esse é o primeiro caminho: o pedido feito pelo sistema.

Só que tem o cliente que não abre link nenhum. Ele chama no WhatsApp, como sempre fez. É aí que entra a Lia, a atendente do Menu Fácil.

Ela responde na hora, a qualquer hora. Manda o link primeiro. E se a pessoa não conseguir abrir, ela mesma anota.

Entende o que foi pedido, guarda as observações, confere se o bairro tem entrega e soma a taxa certa. Preço ela não inventa: lê do seu cardápio.

No fim, repete o pedido inteiro, fecha a conta, e só registra depois que o cliente confirma. O Pix vai ali mesmo, na conversa.

E o pedido dela cai no mesmo painel, do mesmo jeito. Quando a moto sai, é ela que avisa o cliente. Esse é o segundo caminho: o pedido pelo WhatsApp, sem ninguém do balcão parar o que está fazendo.

Dois caminhos, um sistema só. Menu Fácil.
```

---

## 2. Como gerar

- **A mesma voz da primeira gravação** (Daniel, Brazilian Conversational).
  Trocar de voz agora faria o vídeo mudar de pessoa no meio da série.
- **Velocidade normal.** É uma explicação para um dono de restaurante,
  não um lançamento.
- **Stability** alta o bastante para não inventar emoção.
- Não peça ênfase em nada: as frases já caem onde precisam.
- Grave **de uma vez só**, num arquivo. Cortar bloco a bloco faz cada
  trecho começar com um timbre diferente.

Manda o `.mp3` de volta. Eu meço onde cada bloco começa pelo silêncio do
próprio áudio, encaixo os cortes nele e renderizo — os tempos das cenas
saem da narração, nunca o contrário.

---

## 3. Os blocos, e o que aparece em cada um

São 14 agora (eram 11). Os três novos são os do meio, em negrito.

| Bloco | Cena |
| --- | --- |
| 1 | Abertura, marca |
| 2 | Cardápio no celular |
| 3 | Produto aberto, com a observação |
| 4 | Endereço e pagamento |
| **5** | **O pedido entrando no painel, com o toque** |
| **6** | **Aceitar e mover o pedido; o cliente acompanha** |
| **7** | **A comanda saindo na impressora** |
| 8 | A Lia aparece |
| 9 | Ela manda o link e anota |
| 10 | Observação, bairro e taxa |
| 11 | Resumo, confirmação e Pix |
| 12 | O pedido dela no painel; avisa que saiu |
| 13 | — (continua no 12) |
| 14 | Fecho |

O bloco 8 é a virada do vídeo: é onde um caminho termina e o outro
começa. Se precisar respirar em algum lugar, que seja antes dele.

---

## 4. O que já toca no vídeo

A narração entra **por cima** destes sons, que ficam baixos:

- o estalo de cada mensagem da conversa (enviada e recebida);
- o sino do painel quando o pedido cai — é o `sino.wav` do próprio
  sistema, o mesmo do balcão;
- duas notas no fecho.

Não há trilha de fundo, e não vai ter. O som da impressora foi tirado a
pedido dele.
