import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ruleEngine } from '../services/ruleEngine.service';

const PUBLIC_KEYS = [
  'support_email',
  'support_whatsapp',
  'company_legal_name',
  'company_cnpj',
  'trial_days',
];

/**
 * GET /api/public/config
 * Retorna configurações institucionais públicas armazenadas em PlatformSetting + regra SUBSCRIPTION_LIFECYCLE.
 */
export const getPublicConfig = async (_req: Request, res: Response) => {
  const [rows, lifecycleRule] = await Promise.all([
    prisma.platformSetting.findMany({ where: { isPublic: true } }),
    ruleEngine.resolve('SUBSCRIPTION_LIFECYCLE'),
  ]);

  const settings: Record<string, any> = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }

  if (lifecycleRule.isEnabled && lifecycleRule.config?.trialDays) {
    settings.trial_days = Number(lifecycleRule.config.trialDays);
  }

  return res.json({ success: true, settings });
};

/**
 * GET /api/admin/settings
 */
export const listAdminSettings = async (_req: AuthenticatedRequest, res: Response) => {
  const rows = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
  const settings: Record<string, any> = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return res.json({ success: true, settings, rows });
};

/**
 * PUT /api/admin/settings
 * Salva configurações da plataforma em lote (key -> value)
 */
export const upsertAdminSettings = async (req: AuthenticatedRequest, res: Response) => {
  const entries = req.body?.settings;
  if (!entries || typeof entries !== 'object') {
    return res.status(400).json({ success: false, message: 'Envie um objeto settings válido.' });
  }

  for (const [key, value] of Object.entries(entries)) {
    const cleanKey = String(key).trim();
    if (!cleanKey) continue;
    await prisma.platformSetting.upsert({
      where: { key: cleanKey },
      update: {
        value: value as any,
        isPublic: PUBLIC_KEYS.includes(cleanKey),
      },
      create: {
        key: cleanKey,
        value: value as any,
        isPublic: PUBLIC_KEYS.includes(cleanKey),
      },
    });
  }

  return res.json({ success: true, message: 'Configurações da plataforma salvas.' });
};
