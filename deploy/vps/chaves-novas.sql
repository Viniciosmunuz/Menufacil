-- Roda NO BANCO DO VPS, logo depois da cópia (o copiar-banco.sh já chama).
-- Nunca no banco da Neon.
--
-- O VPS usa uma TOTEM_TOKEN_KEY e um par VAPID novos: os de hoje estão só na
-- Vercel, que não mostra esse tipo de chave de novo. O que foi trancado com a
-- chave antiga não abre com a nova, então aqui isso sai do banco, e o painel
-- passa a mostrar "Desconectado" em vez de fingir que está ligado.
--
-- Depois da troca, o dono reconecta (LEIA-ME.md, item 5):
--   - Mercado Pago do delivery: painel > Entrega > Conectar.
--   - Totem: painel > Totem, colar o Access Token e a chave do webhook de novo.
--   - Avisos no celular: painel, ligar os avisos de novo em cada aparelho.

BEGIN;

-- Mercado Pago do 100% Delivery (OAuth): a conta volta a "Desconectado"
UPDATE "MercadoPagoAccount"
SET "accessToken" = NULL,
    "refreshToken" = NULL,
    "webhookSecret" = NULL,
    "tokenHint" = NULL,
    "expiresAt" = NULL,
    "lastError" = 'Reconectar: o Menu Fácil mudou de servidor.';

-- Totem: o token e a chave do webhook precisam ser colados de novo
UPDATE "TotemConfig"
SET "mpAccessToken" = NULL,
    "mpTokenHint" = NULL,
    "mpWebhookKey" = NULL;

-- Avisos no celular: as inscrições valem só para o par VAPID antigo
DELETE FROM "PushDevice";

COMMIT;
