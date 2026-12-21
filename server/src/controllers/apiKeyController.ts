import { Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

export const listApiKeys = async (req: AuthenticatedRequest, res: Response) => {
  const keys = await prisma.apiKey.findMany({
    where: { companyId: req.user!.companyId },
    orderBy: { createdAt: 'desc' },
  });
  return res.json({ success: true, keys });
};

export const createApiKey = async (req: AuthenticatedRequest, res: Response) => {
  const { name, allowedIps, allowedProducts, rateLimitMin } = req.body || {};
  const generatedKey = `anv_live_${crypto.randomBytes(24).toString('hex')}`;

  const created = await prisma.apiKey.create({
    data: {
      companyId: req.user!.companyId,
      key: generatedKey,
      name: String(name || 'Chave de Integração B2B').trim(),
      allowedIps: Array.isArray(allowedIps) ? allowedIps.map((ip: string) => ip.trim()).filter(Boolean) : [],
      allowedProducts: Array.isArray(allowedProducts) && allowedProducts.length > 0 ? allowedProducts : ['ALL'],
      rateLimitMin: Math.min(600, Math.max(1, Number(rateLimitMin || 60))),
    },
  });

  return res.status(201).json({ success: true, apiKey: created });
};

export const updateApiKey = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const existing = await prisma.apiKey.findFirst({
    where: { id, companyId: req.user!.companyId },
  });
  if (!existing) return res.status(404).json({ success: false, message: 'Chave não encontrada.' });

  const { name, allowedIps, allowedProducts, rateLimitMin, isActive } = req.body || {};
  const updated = await prisma.apiKey.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(allowedIps !== undefined ? { allowedIps } : {}),
      ...(allowedProducts !== undefined ? { allowedProducts } : {}),
      ...(rateLimitMin !== undefined ? { rateLimitMin: Math.min(600, Math.max(1, Number(rateLimitMin))) } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });
  return res.json({ success: true, apiKey: updated });
};

export const deleteApiKey = async (req: AuthenticatedRequest, res: Response) => {
  const existing = await prisma.apiKey.findFirst({
    where: { id: req.params.id, companyId: req.user!.companyId },
  });
  if (!existing) return res.status(404).json({ success: false, message: 'Chave não encontrada.' });

  await prisma.apiKey.delete({ where: { id: existing.id } });
  return res.json({ success: true, message: 'Chave revogada com sucesso.' });
};
