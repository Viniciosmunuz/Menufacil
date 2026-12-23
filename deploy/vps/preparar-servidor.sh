#!/usr/bin/env bash
# Prepara um VPS Ubuntu 24.04 novo para o Menu Fácil. Rodar uma vez, como root.
# Ver LEIA-ME.md. Não mexe em nada fora deste servidor.
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Rode como root." >&2; exit 1; fi

apt-get update
apt-get install -y curl ca-certificates gnupg git nginx certbot python3-certbot-nginx ufw openssl

# Node 24 (o mesmo da Vercel hoje)
if ! node --version 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

# PostgreSQL 18 (a mesma versão da Neon de hoje: o pg_dump de um banco 18
# precisa de um servidor 18 para voltar sem erro)
if ! command -v /usr/lib/postgresql/18/bin/postgres >/dev/null 2>&1; then
  apt-get install -y postgresql-common
  /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
  apt-get install -y postgresql-18
fi

# usuário e pastas
id menufacil >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/menufacil --shell /bin/bash menufacil
mkdir -p /srv/menufacil/fotos /srv/menufacil/backups
chown -R menufacil:menufacil /srv/menufacil

# banco vazio, com senha gerada aqui; a senha fica num arquivo só do root
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='menufacil'" | grep -q 1; then
  SENHA="$(openssl rand -hex 24)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE menufacil LOGIN PASSWORD '${SENHA}'"
  sudo -u postgres createdb -O menufacil menufacil
  umask 077
  printf 'postgresql://menufacil:%s@127.0.0.1:5432/menufacil?sslmode=disable\n' "$SENHA" > /root/menufacil-banco.txt
  echo "Endereço do banco guardado em /root/menufacil-banco.txt (copie para o .env e apague o arquivo)."
fi

# o usuário menufacil pode reiniciar só o próprio serviço (publicar.sh)
cat > /etc/sudoers.d/menufacil <<'SUDO'
menufacil ALL=(root) NOPASSWD: /usr/bin/systemctl restart menufacil, /usr/bin/systemctl stop menufacil, /usr/bin/systemctl start menufacil
SUDO
chmod 440 /etc/sudoers.d/menufacil

# 2 GB de swap: o build do Next passa de 2 GB de memória em alguns momentos
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# firewall: só SSH e site
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "Pronto. Próximo passo: LEIA-ME.md, item 3."
