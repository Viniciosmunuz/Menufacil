-- O valor combinado com cada restaurante, quando não é o preço de tabela
-- do plano. Nulo = cobra o preço do plano, como era até aqui.
ALTER TABLE "Restaurant" ADD COLUMN "mensalidadeCents" INTEGER;
