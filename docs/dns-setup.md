# Guia de Apontamento DNS & Provisionamento Isolado — `anavel.com.br`

## 1. Registros DNS para Configurar no Provedor do Domínio (`anavel.com.br`)

| Tipo | Nome / Host | Valor / Destino | Proxy (se Cloudflare) | Finalidade |
| :--- | :--- | :--- | :--- | :--- |
| **A** | `api` (`api.anavel.com.br`) | `209.50.245.165` | **DNS Only (cinza)** durante emissão SSL; depois pode ativar proxy (Full Strict) | Backend API ANAVEL (Docker `anavel-api` na porta `3003` via OpenResty) |
| **A** | `@` (`anavel.com.br`) | `76.76.21.21` *(se Vercel)* **ou** `209.50.245.165` *(se hospedar o front na VPS)* | DNS Only (para emissão SSL Vercel) | Frontend Portal ANAVEL |
| **CNAME** | `www` (`www.anavel.com.br`) | `cname.vercel-dns.com` *(se Vercel)* **ou** `anavel.com.br` *(se VPS)* | DNS Only | Redirecionamento `www` |

> **Nota Vercel**: Ao adicionar `anavel.com.br` no painel da Vercel, confirme se a Vercel pede um IP A específico da sua conta (padrão `76.76.21.21` ou o IP dedicado mostrado no painel Domains) e configure `VITE_API_URL=https://api.anavel.com.br` nas variáveis de ambiente da Vercel.

---

## 2. Provisionamento Inicial Isolado na VPS (`209.50.245.165`)

```bash
# 1. Criar banco PostgreSQL isolado (sem tocar no renacred_production)
sudo -u postgres psql -c "CREATE DATABASE anavel_production OWNER infosinistros_user;"

# 2. Clonar repositório em /opt/anavel
git clone <URL_DO_REPOSITORIO_ANAVEL> /opt/anavel
cd /opt/anavel/server
cp .env.example .env
# Editar .env com DATABASE_URL, JWT_SECRET, JWT_SECRET_LAUDO, ENCRYPTION_KEY (64 chars hex)

# 3. Subir container anavel-api (porta 3003) e aplicar schema Prisma
chmod +x /opt/anavel/deploy.sh
/opt/anavel/deploy.sh

# 4. Cadastrar o SuperAdmin via SQL (wmbrito2@gmail.com)
psql -U infosinistros_user -h localhost -d anavel_production -f /opt/anavel/server/scripts/create-superadmin.sql
```

---

## 3. Verificação Pós-Apontamento

```bash
# Validar propagação DNS
nslookup api.anavel.com.br
nslookup anavel.com.br

# Validar saúde da API isolada
curl https://api.anavel.com.br/health
# Retorno esperado: {"status":"online","app":"ANAVEL API","port":3003,...}
```
