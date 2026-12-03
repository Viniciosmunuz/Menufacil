-- Os avisos de pedido tambem sao texto pronto.
--
-- Ficaram de fora da migracao anterior porque o texto varia com o pedido e
-- eu nao tinha achado ancora segura. Tinha: os tres -- "confirmado!", "saiu
-- para entrega!" e "esta pronto!" -- comecam pela mesma forma,
-- Pedido *#N* em *NOME*:, e o do Pix sempre diz "Recebemos o Pix do pedido".
--
-- Sem isto, quem pede pelo site recebe tres mensagens sem nunca falar com a
-- Lia, passa do minimo de tres da faixa da tela de Pedidos, e entra la como
-- se fosse atendimento.
--
-- Migracao propria, e nao uma linha a mais na anterior: aquela ja rodou em
-- producao, e mexer no arquivo depois de aplicado quebra o checksum e
-- derruba o deploy seguinte.
UPDATE "IaMensagem" SET "automatica" = true
WHERE "papel" = 'IA'
  AND "automatica" = false
  AND (
    "texto" LIKE 'Pedido *#%* em *%*: %'
    OR "texto" LIKE '%Recebemos o Pix do pedido *#%'
  );
