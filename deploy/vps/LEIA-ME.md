# Menu Fácil no VPS da HostGator: passo a passo

Este roteiro monta uma **cópia separada** do Menu Fácil num VPS, testa com
calma e só no fim troca o endereço do site. Até a troca, a Vercel continua
servindo tudo como hoje.

Nada aqui roda sozinho: cada etapa é feita à mão, na ordem, e as etapas
marcadas com **(com o sim do Vinícios)** esperam a decisão dele.

---

## 0. O que fica igual e o que muda

- **Domínio:** continua `menufacildelivery.com.br`, registrado no registro.br.
  Na troca, só mudam dois registros de DNS (o `@` e o `www`) para o IP do VPS.
- **Aplicativos dos restaurantes** (Print Fácil, garçom, totem): todos falam
  com `https://menufacildelivery.com.br`. Com o mesmo domínio, **ninguém
  precisa reinstalar nada**.
- **Webhooks** (uazapi, Z-API, Kapso, Mercado Pago): apontam para o mesmo
  domínio, então não precisam ser cadastrados de novo.
- **Banco:** sai da Neon gerenciada pela Vercel e vai para um PostgreSQL 18 no
  próprio VPS (mesma versão da Neon de hoje).
- **Fotos:** saem do Vercel Blob e vão para uma pasta do VPS
  (`/srv/menufacil/fotos`), entregues em `/fotos/...`.
- **Lembrete da Lia a cada minuto:** sai do cron da Vercel e vai para o cron do
  servidor (`lembretes.cron`).
- **Publicar uma versão nova:** em vez do push na Vercel, roda-se
  `publicar.sh` no servidor.

## 1. Comprar o VPS (com o sim do Vinícios)

- Plano: **VPS NVMe 4** (2 vCPU, 4 GB, 100 GB). O de 2 GB é apertado para
  montar o Next.js.
- Sistema: **Ubuntu 24.04**, **sem cPanel** (o cPanel ocupa memória e as
  portas 80/443, e não é preciso).
- Confirmar na compra que o servidor fica **no Brasil**.
- Anotar o IP do servidor. O acesso é por chave SSH (sem senha no chat).

## 2. Preparar o servidor (uma vez)

```bash
# no VPS, como root
bash preparar-servidor.sh
```

Instala Node 24, PostgreSQL 18, Nginx, Certbot e o firewall; cria o usuário
`menufacil`, as pastas `/srv/menufacil/{app,fotos,backups}` e o banco vazio.
O endereço do banco, com a senha gerada, fica em `/root/menufacil-banco.txt`
(só o root lê): ele vai direto para o `.env` e o arquivo é apagado depois.
Nunca vai para o chat.

## 3. Baixar o código e as variáveis

```bash
sudo -u menufacil git clone -b vps-hostgator https://github.com/Viniciosmunuz/menufacil /srv/menufacil/app
sudo -u menufacil cp /srv/menufacil/app/deploy/vps/env.exemplo /srv/menufacil/app/.env
sudo -u menufacil nano /srv/menufacil/app/.env   # preencher, ver variaveis.md
chmod 600 /srv/menufacil/app/.env

# serviço e Nginx (como root)
cp /srv/menufacil/app/deploy/vps/menufacil.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable menufacil
cp /srv/menufacil/app/deploy/vps/nginx-menufacil.conf /etc/nginx/sites-available/menufacil
ln -sf /etc/nginx/sites-available/menufacil /etc/nginx/sites-enabled/menufacil
rm -f /etc/nginx/sites-enabled/default && nginx -t && systemctl reload nginx
```

As chaves **não dá para puxar da Vercel**: quase todas estão marcadas como
"sensitive" lá, e a Vercel nunca mostra esse tipo de valor de novo, nem pela
linha de comando. A lista de cada uma, e de onde pegar, está em
`variaveis.md`. A `TOTEM_TOKEN_KEY` e as `VAPID_*` serão novas, porque as de
hoje não estão guardadas fora da Vercel (item 5 diz o que reconectar).

## 4. Cópia de teste (o "Menu Fácil separado")

Na cópia de teste **não pode sair nada de verdade para cliente**. Por isso,
no `.env` de teste:

- deixar **vazias** `UAZAPI_SERVER`, `UAZAPI_ADMIN_TOKEN`, `ZAPI_*`,
  `KAPSO_API_KEY`, `VAPID_*` e `WHATSAPP_PROVIDER="mock"`;
- **não** instalar o `lembretes.cron`;
- não fazer pedido no Papaléguas (o Pix sairia na conta dele); testar num
  restaurante de demonstração.

Passos:

1. No registro.br, **criar** um registro `novo` (tipo A) apontando para o IP
   do VPS. Isso não mexe no site atual.
2. Publicar a primeira vez (cria a pasta `.next`):
   `sudo -u menufacil bash deploy/vps/publicar.sh`.
3. Copiar o banco (só leitura na Neon):
   `sudo -u menufacil bash deploy/vps/copiar-banco.sh`.
4. Copiar as fotos para a pasta e trocar os endereços **na cópia**:
   `set -a; . ./.env; set +a; node deploy/vps/copiar-fotos.mjs`.
5. Nginx + HTTPS para `novo.menufacildelivery.com.br`
   (`nginx-menufacil.conf`, depois `certbot --nginx -d novo.menufacildelivery.com.br`).
6. Testar: cardápio do Papaléguas e do Gostoso com fotos, painel, pedido num
   restaurante de demonstração, impressão de teste, totem.

## 5. A troca de verdade (com o sim do Vinícios)

Plano: fazer no **feriado de Natal**, com o Papaléguas fechado. Assim dá para
trocar, conferir tudo com calma e, se algo der errado, voltar para a Vercel
antes de a loja abrir de novo. A cópia de teste (item 4) precisa estar
conferida antes do feriado.

1. Copiar o banco de novo (`copiar-banco.sh`, apaga a cópia de teste e traz o
   de agora) e as fotos (`copiar-fotos.mjs`).
2. Preencher o `.env` final (todas as chaves) e rodar `publicar.sh`.
3. No registro.br, trocar os registros `@` e `www` para o IP do VPS.
4. Assim que o domínio responder pelo VPS:
   `certbot --nginx -d menufacildelivery.com.br -d www.menufacildelivery.com.br`.
5. Instalar o cron: `crontab -u menufacil lembretes.cron`.
6. Reconectar o que usava as chaves antigas (o `copiar-banco.sh` já deixou
   desligado no banco do VPS):
   - **Mercado Pago do delivery:** painel do Papaléguas → Entrega → Conectar,
     entrar na conta do Mercado Pago do restaurante e autorizar. Sem isso o
     Pix pelo site não sai.
   - **Totem**, se estiver em uso: painel → Totem, colar de novo o Access
     Token e a chave do webhook do Mercado Pago.
   - **Avisos no celular:** em cada aparelho que recebia, abrir o painel e
     ligar os avisos de novo.
7. Conferir: site, painel, Print Fácil imprimindo, Lia respondendo no
   WhatsApp, Pix gerando num pedido de teste pequeno.

**Voltar atrás:** enquanto a Vercel estiver de pé, basta devolver os dois
registros do registro.br para o que eram. O que entrar no VPS depois da troca
(pedidos, mensagens) fica só no banco do VPS.

## 6. Depois da troca

- Backup diário do banco já fica no cron (`lembretes.cron`), em
  `/srv/menufacil/backups`, guardando 14 dias. A HostGator ainda faz um
  backup semanal do servidor inteiro.
- O instalador do totem para Windows ainda está no Vercel Blob
  (`src/lib/totem-release.ts`). Mover para uma release do GitHub antes de
  desligar o Blob.
- Só depois de uns dias tranquilos: desligar o projeto na Vercel, apagar o
  banco gerenciado pela Vercel e o Blob (com o sim do Vinícios).

## Avisos

- **Não juntar esta branch na `main` enquanto o site estiver na Vercel**: o
  `vercel.json` dela tem `ignoreCommand` para a Vercel não montar prévias desta
  branch (a prévia roda as migrações no banco de produção). Na `main`, isso
  pararia as publicações da Vercel.
- O `.env` do servidor tem todas as chaves. Ele nunca vai para o GitHub
  (`.gitignore`) nem para mensagem nenhuma.
