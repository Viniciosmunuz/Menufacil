-- Quando o item foi marcado como esgotado.
--
-- Nasce nula, inclusive nos itens que JA estao esgotados hoje: nao havia
-- registro dessa data em lugar nenhum, e inventa-la a partir do updatedAt
-- daria data errada, porque o updatedAt muda em qualquer edicao do produto.
-- A tela mostra o item sem data nesses casos, e o proximo item marcado ja
-- nasce com a data certa.
ALTER TABLE "Product" ADD COLUMN "esgotadoEm" TIMESTAMP(3);
