import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { logger } from './utils/logger';

dotenv.config();

import authRoutes from './routes/authRoutes';
import consultasRoutes from './routes/consultasRoutes';
import v1Routes from './routes/v1Routes';
import adminRoutes from './routes/adminRoutes';
import paymentRoutes from './routes/paymentRoutes';
import webhookRoutes from './routes/webhookRoutes';
import apiKeyRoutes from './routes/apiKeyRoutes';
import notificationRoutes from './routes/notificationRoutes';
import { getPublicConfig } from './controllers/settingsController';

const app = express();
const PORT = Number(process.env.PORT || 3004);

app.set('trust proxy', true);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression({ threshold: 1024 }));

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://anavel.com.br,https://www.anavel.com.br,http://localhost:5174')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('Origem não autorizada pela política CORS.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'X-Requested-With', 'Accept', 'Origin'],
  })
);
app.options('*', cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Healthcheck isolado ANAVEL
app.get('/health', (_req, res) => {
  res.json({
    status: 'online',
    app: 'ANAVEL API',
    timestamp: new Date().toISOString(),
    port: PORT,
  });
});

// Rotas do Portal Web
app.get('/api/public/config', getPublicConfig);
app.use('/api/auth', authRoutes);
app.use('/api/consultas', consultasRoutes);
app.use('/api/laudos', consultasRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/pagamentos', paymentRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/keys', apiKeyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

// Rotas da API B2B Dinâmica
app.use('/v1', v1Routes);
app.use('/api/v1', v1Routes);

// 404 padronizado
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Rota ${req.method} ${req.url} não encontrada.`,
  });
});

// Tratamento global de erros
app.use((err: any, req: any, res: any, _next: any) => {
  logger.error(`[EXPRESS ERROR] ${req.method} ${req.url} - ${err.message}`);
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Erro interno no servidor.' : err.message,
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    logger.info(`====================================================`);
    logger.info(`ANAVEL API rodando na porta :${PORT}`);
    logger.info(`API B2B Dinamica: http://localhost:${PORT}/v1/consulta/:slug`);
    logger.info(`Webhook InfinityPay: http://localhost:${PORT}/api/webhooks/infinitypay`);
    logger.info(`====================================================`);
  });
}

export default app;
