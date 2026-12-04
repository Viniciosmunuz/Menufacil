-- O chamado de suporte virou conversa: o MenuFácil responde por dentro do
-- painel, e também pode puxar assunto sem o dono ter aberto nada.

-- CreateEnum
CREATE TYPE "SupportAutor" AS ENUM ('DONO', 'MENUFACIL');

-- AlterTable
ALTER TABLE "SupportTicket" ADD COLUMN     "abertoPeloSuporte" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "SupportMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "autor" "SupportAutor" NOT NULL,
    "texto" TEXT NOT NULL,
    "lidoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupportMessage_ticketId_createdAt_idx" ON "SupportMessage"("ticketId", "createdAt");

-- AddForeignKey
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
