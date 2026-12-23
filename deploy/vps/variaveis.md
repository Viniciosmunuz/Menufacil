# Variáveis do Menu Fácil no VPS: de onde vem cada uma

Na Vercel, quase todas as chaves do projeto estão como **sensitive**. A Vercel
nunca mostra esse tipo de valor de novo (nem no painel, nem no `vercel env
pull`, que devolve vazio). Então cada uma vem de um destes lugares:

- **Guardada por você** (bloco de notas, gerenciador de senhas, `.env` antigo
  no computador): é só copiar direto para o `.env` do servidor.
- **No painel do serviço**: alguns mostram a chave de novo; outros só deixam
  criar uma nova (aí a antiga pode ser apagada depois da troca).
- **Nova, gerada no servidor**.

Nenhum valor vai para o chat, para o GitHub ou para arquivo do projeto: só
para `/srv/menufacil/app/.env` no servidor.

## Chaves novas (decidido em 23/12/2026: as de hoje não estão guardadas)

| Variável | Como gerar no servidor | O que muda |
|---|---|---|
| `TOTEM_TOKEN_KEY` | `openssl rand -base64 32` | Ela tranca, no banco, o token do Mercado Pago de cada restaurante e os segredos do totem. Com uma nova, o `chaves-novas.sql` limpa o que foi trancado com a antiga, e o Papaléguas reconecta o Mercado Pago. |
| `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` | `npx web-push generate-vapid-keys` (dentro de /srv/menufacil/app) | Os avisos de pedido novo no celular são ligados de novo no painel. |

Gerar uma vez só, já na cópia de teste, e manter as mesmas na troca de
verdade.

## Do painel de cada serviço

| Variável | Onde |
|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys (criar nova; a antiga não aparece de novo) |
| `ANTHROPIC_ADMIN_KEY` | console.anthropic.com → Admin Keys (criar nova) |
| `GROQ_API_KEY` | console.groq.com → API Keys (criar nova) |
| `UAZAPI_ADMIN_TOKEN` | painel da uazapi (token de administração) |
| `UAZAPI_SERVER` | não é segredo: `https://menufacil.uazapi.com` |
| `ZAPI_SECRET_KEY`, `ZAPI_CHANNEL_ID` | painel da Z-API |
| `KAPSO_API_KEY` | painel da Kapso |
| `ORS_API_KEY` | openrouteservice.org → Dashboard |
| `MP_CLIENT_ID`, `MP_CLIENT_SECRET` | mercadopago.com.br/developers → Suas integrações → app do Menu Fácil → Credenciais de produção |

## Da própria Vercel (não são sensitive, aparecem no painel)

`APP_URL`, `IA_MODELO`. No painel do projeto → Settings → Environment
Variables, o valor delas aparece ao clicar.

## Configuração (sem segredo)

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_TIME_ZONE` | `America/Manaus` |
| `ADMIN_NAME`, `ADMIN_EMAIL` | os mesmos de hoje (a conta de admin já está no banco copiado) |
| `SEED_DEMO` | o mesmo de hoje; na dúvida `false` (os restaurantes de demonstração que já estão no banco continuam lá) |
| `WHATSAPP_PROVIDER` | o mesmo de hoje |
| `STORAGE_DRIVER` | `disco` |
| `UPLOADS_DIR` | `/srv/menufacil/fotos` |

## Novas, do servidor

| Variável | Como |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | o banco local que o `preparar-servidor.sh` cria, com `?sslmode=disable` no fim |
| `CRON_SECRET` | `openssl rand -hex 32` (o `lembretes.cron` lê do `.env`) |

## Não precisa mais

`BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID`, `BLOB_WEBHOOK_PUBLIC_KEY` e todas as
`DATABASE_PG*` / `DATABASE_POSTGRES_*` da integração Neon.

Exceção: para o `copiar-fotos.mjs` não precisa de token (as fotos do Blob são
públicas), e para o `copiar-banco.sh` só precisa do endereço **direto** da
Neon de hoje (`NEON_ORIGEM`), usado uma vez e apagado do `.env` depois.
