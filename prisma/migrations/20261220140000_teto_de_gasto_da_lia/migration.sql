-- O teto de gasto da Lia: quanto ela pode gastar por dia em cada
-- restaurante (vazio = sem limite, como todo restaurante nasce) e o gasto
-- estimado de cada dia. Só acrescenta: nada existente muda.

-- AlterTable
ALTER TABLE "AtendenteIa" ADD COLUMN     "tetoDiarioCentavos" INTEGER;

-- CreateTable
CREATE TABLE "IaGastoDia" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "dia" TEXT NOT NULL,
    "microdolares" INTEGER NOT NULL DEFAULT 0,
    "respostas" INTEGER NOT NULL DEFAULT 0,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IaGastoDia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IaGastoDia_restaurantId_dia_key" ON "IaGastoDia"("restaurantId", "dia");

-- AddForeignKey
ALTER TABLE "IaGastoDia" ADD CONSTRAINT "IaGastoDia_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
