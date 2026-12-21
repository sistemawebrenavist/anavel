import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { getClientNetworkInfo } from '../utils/networkUtils';

export interface ApiKeyRequest extends Request {
  apiKeyRecord?: any;
  company?: any;
}

// Rate limit por minuto em memória por chave de API
const keyRateBuckets = new Map<string, { count: number; windowStart: number }>();

export async function apiKeyMiddleware(req: ApiKeyRequest, res: Response, next: NextFunction) {
  const rawKey =
    (req.headers['x-api-key'] as string) ||
    (req.query.token as string) ||
    (req.query.api_key as string);

  if (!rawKey || !String(rawKey).trim()) {
    return res.status(401).json({
      success: false,
      code: 'API_KEY_REQUIRED',
      message: 'Chave de API não informada. Envie no header x-api-key.',
    });
  }

  const key = String(rawKey).trim();
  const record = await prisma.apiKey.findUnique({
    where: { key },
    include: { company: true },
  });

  if (!record || !record.isActive || !record.company?.isActive) {
    return res.status(401).json({
      success: false,
      code: 'API_KEY_INVALID',
      message: 'Chave de API inválida ou conta desativada.',
    });
  }

  const { ip } = getClientNetworkInfo(req);

  // Whitelist de IPs (quando configurada na chave)
  if (record.allowedIps && record.allowedIps.length > 0 && !record.allowedIps.includes(ip)) {
    return res.status(403).json({
      success: false,
      code: 'IP_NOT_ALLOWED',
      message: `Endereço IP (${ip}) não autorizado para esta chave de API.`,
    });
  }

  // Rate limit por minuto
  const limit = record.rateLimitMin || record.company.rateLimitPerMinute || 60;
  const now = Date.now();
  const bucket = keyRateBuckets.get(record.id);
  if (!bucket || now - bucket.windowStart >= 60_000) {
    keyRateBuckets.set(record.id, { count: 1, windowStart: now });
  } else {
    bucket.count += 1;
    if (bucket.count > limit) {
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Limite de ${limit} requisições por minuto excedido. Aguarde alguns segundos.`,
      });
    }
  }

  req.apiKeyRecord = record;
  req.company = record.company;
  return next();
}
