-- CreateTable
CREATE TABLE "Assinatura" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nota" TEXT,
    "valorCents" INTEGER NOT NULL,
    "cicloDias" INTEGER NOT NULL DEFAULT 30,
    "venceEm" TIMESTAMP(3) NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Assinatura_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assinatura_ativa_venceEm_idx" ON "Assinatura"("ativa", "venceEm");

-- As contas que a plataforma já paga hoje, para a tela não nascer
-- vazia. Vão aqui, e não no seed, porque o seed não roda em produção --
-- o `vercel-build` só aplica migrations. Ids fixos e ON CONFLICT: se a
-- migration for reaplicada em outro banco, não duplica.
INSERT INTO "Assinatura" ("id", "nome", "nota", "valorCents", "cicloDias", "venceEm", "ativa", "atualizadaEm")
VALUES
    ('assinatura_vercel', 'Vercel', 'Plano Pro: onde o MenuFácil roda. Cobrado em dólar, convertido no cartão.', 2000, 30, '2026-12-19 12:00:00', true, CURRENT_TIMESTAMP),
    ('assinatura_uazapi', 'uazapi', 'Servidor de WhatsApp da Lia (menufacil.uazapi.com), plano Por Dispositivo: 2 aparelhos.', 3800, 30, '2026-12-12 12:00:00', true, CURRENT_TIMESTAMP),
    ('assinatura_dominio', 'Domínio menufacildelivery.com.br', 'Registro.br, anual. Registrado em 24/09/2026. É o endereço que o APP_URL anuncia.', 4000, 365, '2027-09-24 12:00:00', true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
