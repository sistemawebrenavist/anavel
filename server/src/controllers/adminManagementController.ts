import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { QueryStatus, TransactionType } from '@prisma/client';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

/**
 * GET /api/admin/dashboard
 * Métricas gerenciais exclusivas do SuperAdmin (Receita, Custo Real de Fontes, Margem e Economia do Banco Compartilhado)
 */
export const getAdminDashboard = async (_req: AuthenticatedRequest, res: Response) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalCompanies,
    activeCompanies,
    totalProducts,
    totalProviders,
    totalSharedRecords,
    queriesToday,
    queriesMonth,
    queriesAgg,
    reusedCount,
    recentQueries,
  ] = await Promise.all([
    prisma.company.count(),
    prisma.company.count({ where: { isActive: true } }),
    prisma.product.count(),
    prisma.integrationProvider.count(),
    prisma.sharedQueryRecord.count(),
    prisma.query.count({ where: { status: QueryStatus.COMPLETED, createdAt: { gte: startOfToday } } }),
    prisma.query.count({ where: { status: QueryStatus.COMPLETED, createdAt: { gte: startOfMonth } } }),
    prisma.query.aggregate({
      where: { status: QueryStatus.COMPLETED, createdAt: { gte: last30Days } },
      _count: { id: true },
      _sum: { cost: true, providerCost: true },
    }),
    prisma.query.count({
      where: { status: QueryStatus.COMPLETED, reusedFromSharedDb: true, createdAt: { gte: last30Days } },
    }),
    prisma.query.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        productCode: true,
        identifier: true,
        source: true,
        status: true,
        cost: true,
        providerCost: true,
        reusedFromSharedDb: true,
        processingTimeMs: true,
        createdAt: true,
        product: { select: { name: true } },
        company: { select: { razaoSocial: true, cnpjCpf: true, accountType: true, cidade: true, estado: true } },
      },
    }),
  ]);

  const grossRevenue = Number(queriesAgg._sum.cost || 0);
  const totalProviderCost = Number(queriesAgg._sum.providerCost || 0);
  const netMargin = Math.round((grossRevenue - totalProviderCost) * 100) / 100;
  const totalQueries30d = queriesAgg._count.id;
  const reuseRatePct = totalQueries30d > 0 ? Math.round((reusedCount / totalQueries30d) * 1000) / 10 : 0;

  return res.json({
    success: true,
    metrics: {
      totalCompanies,
      activeCompanies,
      totalProducts,
      totalProviders,
      totalSharedRecords,
      queriesToday,
      queriesMonth,
      totalQueries30d,
      reusedQueries30d: reusedCount,
      reuseRatePct,
      grossRevenue30d: grossRevenue,
      providerCost30d: totalProviderCost,
      netMargin30d: netMargin,
    },
    recentQueries: recentQueries.map((q) => ({
      ...q,
      cost: Number(q.cost),
      providerCost: Number(q.providerCost),
    })),
  });
};

// ============================================================================
// CRUD DE ASSOCIADOS (EMPRESAS) + CRÉDITO + TARIFAS CUSTOMIZADAS
// ============================================================================

export const listCompanies = async (_req: AuthenticatedRequest, res: Response) => {
  const companies = await prisma.company.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      users: { select: { id: true, name: true, email: true, role: true, isSuperAdmin: true, isActive: true } },
      _count: { select: { queries: true, apiKeys: true, invoices: true } },
    },
  });

  return res.json({
    success: true,
    companies: companies.map((c) => ({
      ...c,
      creditsBalance: Number(c.creditsBalance),
      creditLimit: Number(c.creditLimit),
    })),
  });
};

export const createCompanyWithAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const {
    cnpjCpf,
    razaoSocial,
    nomeFantasia,
    email,
    telefone,
    cidade,
    estado,
    accountType,
    creditsBalance,
    creditLimit,
    billingDueDate,
    trialDays,
    isUnlimited,
    monthlyRequestLimit,
    allowedProducts,
    customPrices,
    adminName,
    adminEmail,
    adminPassword,
  } = req.body || {};

  if (!cnpjCpf || !razaoSocial || !email || !adminPassword) {
    return res.status(400).json({
      success: false,
      message: 'CNPJ/CPF, Razão Social, E-mail e Senha do usuário inicial são obrigatórios.',
    });
  }

  const passwordHash = await bcrypt.hash(String(adminPassword), 10);
  const trialExpiresAt =
    accountType === 'TRIAL'
      ? new Date(Date.now() + Math.max(1, Number(trialDays || 3)) * 24 * 60 * 60 * 1000)
      : null;

  const created = await prisma.company.create({
    data: {
      cnpjCpf: String(cnpjCpf).replace(/\D/g, ''),
      razaoSocial: String(razaoSocial).trim(),
      nomeFantasia: nomeFantasia ? String(nomeFantasia).trim() : null,
      email: String(email).trim().toLowerCase(),
      telefone: telefone ? String(telefone).trim() : null,
      cidade: cidade ? String(cidade).trim() : null,
      estado: estado ? String(estado).trim().toUpperCase().slice(0, 2) : null,
      accountType: accountType || null,
      creditsBalance: Number(creditsBalance || 0),
      creditLimit: Number(creditLimit || 0),
      billingDueDate: billingDueDate ? Number(billingDueDate) : null,
      trialExpiresAt,
      isUnlimited: Boolean(isUnlimited),
      monthlyRequestLimit: Number(monthlyRequestLimit || 0),
      allowedProducts: Array.isArray(allowedProducts) && allowedProducts.length > 0 ? allowedProducts : ['ALL'],
      customPrices: customPrices || null,
      users: {
        create: {
          name: String(adminName || razaoSocial).trim(),
          email: String(adminEmail || email).trim().toLowerCase(),
          password: passwordHash,
          role: 'COMPANY_ADMIN',
          isSuperAdmin: false,
        },
      },
    },
    include: { users: { select: { id: true, name: true, email: true, role: true } } },
  });

  return res.status(201).json({ success: true, company: created });
};

export const updateCompany = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const {
    razaoSocial,
    nomeFantasia,
    telefone,
    cidade,
    estado,
    accountType,
    creditLimit,
    billingDueDate,
    trialExpiresAt,
    isUnlimited,
    monthlyRequestLimit,
    allowOveruse,
    rateLimitPerMinute,
    isActive,
    allowedProducts,
    customPrices,
  } = req.body || {};

  const company = await prisma.company.update({
    where: { id },
    data: {
      ...(razaoSocial !== undefined ? { razaoSocial: String(razaoSocial).trim() } : {}),
      ...(nomeFantasia !== undefined ? { nomeFantasia: nomeFantasia ? String(nomeFantasia).trim() : null } : {}),
      ...(telefone !== undefined ? { telefone: telefone ? String(telefone).trim() : null } : {}),
      ...(cidade !== undefined ? { cidade: cidade ? String(cidade).trim() : null } : {}),
      ...(estado !== undefined ? { estado: estado ? String(estado).trim().toUpperCase().slice(0, 2) : null } : {}),
      ...(accountType !== undefined ? { accountType } : {}),
      ...(creditLimit !== undefined ? { creditLimit: Number(creditLimit) } : {}),
      ...(billingDueDate !== undefined ? { billingDueDate: Number(billingDueDate) } : {}),
      ...(trialExpiresAt !== undefined ? { trialExpiresAt: trialExpiresAt ? new Date(trialExpiresAt) : null } : {}),
      ...(isUnlimited !== undefined ? { isUnlimited: Boolean(isUnlimited) } : {}),
      ...(monthlyRequestLimit !== undefined ? { monthlyRequestLimit: Number(monthlyRequestLimit) } : {}),
      ...(allowOveruse !== undefined ? { allowOveruse: Boolean(allowOveruse) } : {}),
      ...(rateLimitPerMinute !== undefined ? { rateLimitPerMinute: Number(rateLimitPerMinute) } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      ...(allowedProducts !== undefined ? { allowedProducts } : {}),
      ...(customPrices !== undefined ? { customPrices } : {}),
    },
  });

  return res.json({ success: true, company });
};

export const adjustCompanyCredits = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { amount, description } = req.body || {};
  const value = Number(amount);
  if (isNaN(value) || value === 0) {
    return res.status(400).json({ success: false, message: 'Informe um valor válido diferente de zero.' });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const company = await tx.company.update({
      where: { id },
      data: { creditsBalance: { increment: value } },
    });
    await tx.creditTransaction.create({
      data: {
        companyId: id,
        type: TransactionType.MANUAL_ADJUSTMENT,
        amount: value,
        balance: company.creditsBalance,
        description: String(description || 'Ajuste manual administrativo').trim(),
      },
    });
    return company;
  });

  return res.json({
    success: true,
    creditsBalance: Number(updated.creditsBalance),
  });
};

export const deleteCompany = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const company = await prisma.company.findUnique({ where: { id } });
  if (!company) return res.status(404).json({ success: false, message: 'Associado não encontrado.' });
  if (company.isUnlimited) {
    return res.status(400).json({ success: false, message: 'A conta Matriz não pode ser excluída.' });
  }
  await prisma.company.delete({ where: { id } });
  return res.json({ success: true, message: 'Associado excluído com sucesso.' });
};

export const listApiLogsAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const limit = Math.min(200, Math.max(1, parseInt(String(req.query.limit || '50'), 10)));
  const logs = await prisma.apiLog.findMany({
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      apiKey: { select: { name: true } },
    },
  });

  return res.json({
    success: true,
    logs: logs.map((l) => ({
      ...l,
      providerCost: Number(l.providerCost),
      creditsUsed: Number(l.creditsUsed),
    })),
  });
};
