#!/usr/bin/env bash
# Publica a versão da branch no VPS: o que a Vercel fazia a cada push.
# Rodar como o usuário menufacil:  sudo -u menufacil bash deploy/vps/publicar.sh
set -euo pipefail
cd /srv/menufacil/app

git pull --ff-only

# o .env vale para o build (NEXT_PUBLIC_*) e para migração e seed
set -a; . ./.env; set +a

npm ci
# o mesmo que o "vercel-build" do package.json
npx prisma migrate deploy
npx prisma db seed
npx next build

sudo /usr/bin/systemctl restart menufacil
sleep 3
curl -fsS -o /dev/null -w "site respondeu %{http_code}\n" http://127.0.0.1:${PORT:-3000}/
