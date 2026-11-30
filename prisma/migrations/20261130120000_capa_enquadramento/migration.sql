-- O enquadramento da foto de capa, escolhido pelo dono.
--
-- Os padrões são o que o código já fazia: foto inteira, centralizada.
-- Então nenhuma capa muda de aparência no dia em que isto entra.
ALTER TABLE "Restaurant" ADD COLUMN "capaEscala" INTEGER NOT NULL DEFAULT 100;
ALTER TABLE "Restaurant" ADD COLUMN "capaFocoX" INTEGER NOT NULL DEFAULT 50;
ALTER TABLE "Restaurant" ADD COLUMN "capaFocoY" INTEGER NOT NULL DEFAULT 50;
