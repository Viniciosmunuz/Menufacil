-- O nome que o banco do cliente mostra quando o Pix é o do Mercado Pago.
--
-- O "pixHolderName" ao lado é o da chave manual, que no Papaléguas é
-- outra pessoa: com o 100% Delivery ligado, quem recebe é a conta do
-- Mercado Pago, e esse nome não estava guardado em canto nenhum.
--
-- Nasce vazio e se preenche sozinho no primeiro Pix gerado depois
-- disto, lido do próprio QR. Enquanto estiver vazio, a IA continua
-- fazendo o que fazia: chamar alguém do restaurante.
ALTER TABLE "Restaurant" ADD COLUMN "mpHolderName" TEXT;
