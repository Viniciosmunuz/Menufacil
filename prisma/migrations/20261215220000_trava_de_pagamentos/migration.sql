-- A liberacao da tela de Pagamentos vive na sessao: sair da conta apaga a
-- linha, e com ela a liberacao.
ALTER TABLE "Session" ADD COLUMN "pagamentosAte" TIMESTAMP(3);
