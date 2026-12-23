#!/usr/bin/env bash
# Copia o banco da Neon (só leitura lá) para o PostgreSQL do VPS.
# APAGA o que houver no banco do VPS e põe a cópia de agora no lugar.
# Rodar como o usuário menufacil, de dentro de /srv/menufacil/app.
set -euo pipefail
cd /srv/menufacil/app
set -a; . ./.env; set +a

if [ -z "${NEON_ORIGEM:-}" ]; then echo "Falta NEON_ORIGEM no .env (endereço direto da Neon)." >&2; exit 1; fi

ARQUIVO="/srv/menufacil/backups/neon-$(date +%Y%m%d-%H%M).dump"
echo "Baixando a cópia da Neon para $ARQUIVO ..."
/usr/lib/postgresql/18/bin/pg_dump --format=custom --no-owner --no-privileges --file="$ARQUIVO" "$NEON_ORIGEM"

echo "Parando o site no VPS (se estiver de pé) para trocar o banco ..."
sudo /usr/bin/systemctl stop menufacil || true

/usr/lib/postgresql/18/bin/pg_restore --clean --if-exists --no-owner --no-privileges \
  --exit-on-error --dbname="$DATABASE_URL_UNPOOLED" "$ARQUIVO"

# chaves novas no VPS: o que foi trancado com a chave antiga sai do banco
/usr/lib/postgresql/18/bin/psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -q -f deploy/vps/chaves-novas.sql

/usr/lib/postgresql/18/bin/psql "$DATABASE_URL_UNPOOLED" -tAc \
  'SELECT count(*) || '"' restaurantes, '"' || (SELECT count(*) FROM "Order") || '"' pedidos'"' FROM "Restaurant"'

sudo /usr/bin/systemctl start menufacil || true
echo "Banco copiado. Agora: node deploy/vps/copiar-fotos.mjs"
