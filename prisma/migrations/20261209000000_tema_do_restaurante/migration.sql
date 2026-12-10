-- A paleta do painel e do cardapio, escolhida pelo dono em Configuracoes.
-- Coluna com valor padrao: todo restaurante que ja existe continua no tema
-- da marca MenuFacil, sem nenhuma mudanca de tela.
ALTER TABLE "Restaurant" ADD COLUMN "tema" TEXT NOT NULL DEFAULT 'padrao';
