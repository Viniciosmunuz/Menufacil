-- A taxa de servico do salao: dez por cento, quando a casa cobra.
--
-- Duas colunas com valor padrao zero, entao quem ja opera continua sem
-- taxa nenhuma e nenhuma conta aberta muda de valor.
--
-- A do restaurante e o que a casa cobra hoje; a da comanda e o retrato
-- disso na hora em que a mesa abriu, para que mudar a taxa no meio do
-- expediente nao mexa em quem ja esta sentado -- e para que tirar os dez
-- por cento de uma mesa seja so zerar a dela.
ALTER TABLE "Restaurant" ADD COLUMN "servicoPercent" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Comanda" ADD COLUMN "servicoPercent" INTEGER NOT NULL DEFAULT 0;
