import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '../.env');

if (fs.existsSync(envPath) && !process.argv.includes('--force')) {
  console.log(`[setup-env] ${envPath} já existe. Use --force para sobrescrever.`);
  process.exit(0);
}

const jwtSecret = crypto.randomBytes(32).toString('hex');
const jwtSecretLaudo = crypto.randomBytes(32).toString('hex');
const encryptionKey = crypto.randomBytes(32).toString('hex');

const content = `# Gerado automaticamente via Node crypto.randomBytes(32) em ${new Date().toISOString()}
NODE_ENV=production
PORT=3004

# Banco PostgreSQL isolado na VPS
DATABASE_URL="postgresql://infosinistros_user:Infosinistros2025Secure@localhost:5432/anavel_production?schema=public"
INFOSINISTROS_DATABASE_URL=""

# Redis na VPS com prefixo isolado
REDIS_URL="redis://127.0.0.1:6379"
REDIS_PREFIX="anavel"

# Chaves criptográficas fortes (64 chars hex = 256 bits)
JWT_SECRET="${jwtSecret}"
JWT_EXPIRES_IN="7d"
JWT_SECRET_LAUDO="${jwtSecretLaudo}"
ENCRYPTION_KEY="${encryptionKey}"

# Gateway InfinityPay (mesma conta godwaytecnologia, isolada com prefixo ANV-)
INFINITYPAY_API_URL="https://api.checkout.infinitepay.io"
INFINITYPAY_HANDLE="godwaytecnologia"
INFINITYPAY_REDIRECT_URL="https://anavel.com.br/pagamento/sucesso"
INFINITYPAY_WEBHOOK_URL="https://api.anavel.com.br/api/webhooks/infinitypay"

# CORS e URLs Públicas
FRONTEND_URL="https://anavel.com.br"
ALLOWED_ORIGINS="https://anavel.com.br,https://www.anavel.com.br,http://localhost:5174"
`;

fs.writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
console.log(`[setup-env] Arquivo ${envPath} gerado com sucesso (JWT_SECRET, JWT_SECRET_LAUDO e ENCRYPTION_KEY de 256 bits).`);
