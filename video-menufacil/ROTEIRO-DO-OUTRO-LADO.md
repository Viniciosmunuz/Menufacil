# Do outro lado — roteiro

Vertical, ~50 s, voz do Daniel (a mesma da série). Telas reais do
Papaléguas, fundo claro.

## A história, e por que ela é outra

As peças que já existem contam o sistema do lado de quem vende: o painel
recebendo, a comanda saindo, a Lia atendendo. Esta conta **o único lado
que o dono do restaurante nunca vê**: o do celular de quem pede.

Ele conhece o próprio cardápio de cor e nunca foi cliente dele. Não sabe
se é fácil achar o prato, se o preço confunde, se dá medo de confirmar.
E é ali que o pedido se ganha ou se perde.

O fecho não é "zero comissão" nem preço: é **o cliente pedir de novo**.
Nenhuma peça da série terminou aí.

---

## 1. Para colar no ElevenLabs

Cole de uma vez. As linhas em branco são as pausas, e delas saem os
cortes — não as tire.

```
Você conhece o seu cardápio de cor. Mas nunca foi cliente dele.

Do outro lado, quem pede não baixa aplicativo nenhum. Toca no seu link, e o cardápio abre com foto e com o preço de hoje.

O que acabou não aparece. Ele não pede o que você não tem, e ninguém precisa ligar depois para avisar.

A observação ele escreve do jeito dele. Sem cebola, bem passado, caprichado no molho. Isso chega escrito na sua cozinha, e não no meio de uma conversa.

O endereço ele digita uma vez só. Na próxima vez que pedir, já está lá.

E a conta fecha na frente dele: o prato, a entrega do bairro dele, o total. Sem susto quando a moto chegar.

Depois de confirmar, ele acompanha pelo mesmo link. Em preparo. Saiu para entrega. Entregue. Sem precisar perguntar se já saiu.

Nada disso é sobre tecnologia. É sobre ele pedir de novo na semana que vem.

Menu Fácil. menu fácil delivery, ponto com, ponto b r.
```

**~150 palavras.** Em ritmo calmo dá perto de 50 segundos.

---

## 2. Os blocos e o que aparece em cada um

| Bloco | Cena | Peça que já existe |
| --- | --- | --- |
| 1 | O celular na mão, tela apagada, e o cardápio acendendo | `celular-pro.tsx` + `01-cardapio-topo.png` |
| 2 | O link sendo tocado; o cardápio abrindo | `02-cardapio-secoes.png` |
| 3 | Um item marcado como esgotado, apagado na lista | tela nova (ver §4) |
| 4 | O produto aberto, a observação sendo digitada | `04-produto.png` |
| 5 | O endereço preenchido sozinho na segunda vez | `07-checkout-endereco.png` |
| 6 | O carrinho com a taxa do bairro e o total | `05-carrinho.png` |
| 7 | Os três passos acendendo um a um | `painel-tela.tsx` (adaptar p/ cliente) |
| 8 | A mão pousando o celular; o prato chegando | `public/fotos` |
| 9 | A marca, o site | `marca.ts` |

O bloco 8 é a virada: a câmera sai da tela e volta para a pessoa. Até ali
tudo foi interface; o fim não é interface nenhuma.

---

## 3. Som

Mesma regra da demonstração: narração por cima, sons baixos.

- o toque curto de cada passo do pedido;
- **nada de impressora** — esta peça não entra na cozinha;
- duas notas no fecho, iguais às das outras.

Sem trilha de fundo.

---

## 4. O que falta capturar

Uma captura só: **o cardápio com um item esgotado**, apagado na lista. É
o bloco 3, e é o argumento que nenhuma peça usou ainda. Dá para fazer no
Papaléguas marcando um produto como indisponível por um minuto, fora do
horário de movimento.

---

## 5. Legenda do post

> Você conhece o seu cardápio de cor. Mas nunca foi cliente dele.
>
> Seu cliente não baixa aplicativo. Toca no link, vê a foto e o preço de
> hoje, escreve a observação do jeito dele e acompanha o pedido até a
> porta.
>
> O que acabou não aparece. O endereço ele digita uma vez só. A conta
> fecha antes da moto sair.
>
> Não é sobre tecnologia. É sobre ele pedir de novo na semana que vem.
>
> 📲 menufacildelivery.com.br
> 💬 (92) 99913-0838
>
> #menufacil #cardapiodigital #delivery #restaurante
> #presidentefigueiredo #sistemapararestaurante
