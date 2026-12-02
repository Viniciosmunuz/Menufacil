-- CreateTable
CREATE TABLE "ErroDoSistema" (
    "id" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "pilha" TEXT,
    "rota" TEXT,
    "origem" TEXT NOT NULL,
    "vezes" INTEGER NOT NULL DEFAULT 1,
    "restaurantId" TEXT,
    "primeiraEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "avisadoEm" TIMESTAMP(3),
    "resolvido" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ErroDoSistema_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ErroDoSistema_chave_key" ON "ErroDoSistema"("chave");

-- CreateIndex
CREATE INDEX "ErroDoSistema_resolvido_ultimaEm_idx" ON "ErroDoSistema"("resolvido", "ultimaEm");

