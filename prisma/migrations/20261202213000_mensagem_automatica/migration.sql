-- AlterTable
ALTER TABLE "IaMensagem" ADD COLUMN     "automatica" BOOLEAN NOT NULL DEFAULT false;

-- O historico que ja existe nasce todo como "nao automatica", e a gaveta de
-- conversas do painel continuaria cheia de quem so mandou "oi" por mais 30
-- dias, que e ate onde ela olha. Entao as conhecidas sao marcadas aqui, uma
-- vez so.
--
-- O texto da saudacao carrega o nome e o link do restaurante, que mudam de
-- casa para casa; a linha do meio dela nao carrega nada, e por isso e ela a
-- ancora. Os outros tres sao constantes no codigo e vao inteiros.
--
-- Os avisos de pedido ("saiu para entrega") ficam de fora: o texto varia com
-- o pedido e nao ha ancora segura. Esses somem sozinhos quando sairem da
-- janela de 30 dias.
UPDATE "IaMensagem" SET "automatica" = true
WHERE "papel" = 'IA'
  AND (
    "texto" LIKE '%Aqui é a Lia, assistente virtual do restaurante.%'
    OR "texto" LIKE 'Oi! Ainda não consigo ouvir áudio%'
    OR "texto" LIKE 'Recebi o comprovante!%'
    OR "texto" LIKE 'Recebi! Assim que o Pix cair%'
    OR "texto" LIKE 'Vou chamar alguém do restaurante para continuar com você%'
  );
