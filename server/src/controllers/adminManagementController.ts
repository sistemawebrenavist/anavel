import { Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { QueryStatus, TransactionType } from '@prisma/client';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET obrigatório em produção.');
  }
  return secret || 'anavel_dev_jwt_secret';
}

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
    prisma.company.count({ where: { users: { none: { isSuperAdmin: true } } } }),
    prisma.company.count({ where: { isActive: true, users: { none: { isSuperAdmin: true } } } }),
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
    where: { users: { none: { isSuperAdmin: true } } },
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
    cnpjCpf,
    razaoSocial,
    nomeFantasia,
    email,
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
      ...(cnpjCpf !== undefined ? { cnpjCpf: String(cnpjCpf).replace(/\D/g, '') } : {}),
      ...(razaoSocial !== undefined ? { razaoSocial: String(razaoSocial).trim() } : {}),
      ...(nomeFantasia !== undefined ? { nomeFantasia: nomeFantasia ? String(nomeFantasia).trim() : null } : {}),
      ...(email !== undefined ? { email: String(email).trim().toLowerCase() } : {}),
      ...(telefone !== undefined ? { telefone: telefone ? String(telefone).trim() : null } : {}),
      ...(cidade !== undefined ? { cidade: cidade ? String(cidade).trim() : null } : {}),
      ...(estado !== undefined ? { estado: estado ? String(estado).trim().toUpperCase().slice(0, 2) : null } : {}),
      ...(accountType !== undefined ? { accountType: accountType || null } : {}),
      ...(creditLimit !== undefined ? { creditLimit: Number(creditLimit) } : {}),
      ...(billingDueDate !== undefined ? { billingDueDate: billingDueDate ? Number(billingDueDate) : null } : {}),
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

// ============================================================================
// IMPERSONATE (ACESSAR COMO ASSOCIADO)
// ============================================================================

export const impersonateCompany = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      users: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!company) {
    return res.status(404).json({ success: false, message: 'Associado não encontrado.' });
  }

  const targetUser = company.users.find((u) => !u.isSuperAdmin && u.isActive) || company.users[0];
  if (!targetUser) {
    return res.status(404).json({ success: false, message: 'Esta empresa não possui usuários cadastrados.' });
  }

  const token = jwt.sign(
    { userId: targetUser.id, companyId: company.id, isSuperAdmin: false, impersonatedBy: req.user!.id },
    getJwtSecret(),
    { expiresIn: '2h' }
  );

  return res.json({
    success: true,
    token,
    user: {
      id: targetUser.id,
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role,
      isSuperAdmin: false,
      companyId: company.id,
      company: {
        id: company.id,
        razaoSocial: company.razaoSocial,
        nomeFantasia: company.nomeFantasia,
        cnpjCpf: company.cnpjCpf,
        cidade: company.cidade,
        estado: company.estado,
        accountType: company.accountType,
        creditsBalance: Number(company.creditsBalance),
        creditLimit: Number(company.creditLimit),
        billingDueDate: company.billingDueDate,
        trialExpiresAt: company.trialExpiresAt,
        isUnlimited: company.isUnlimited,
        allowedProducts: company.allowedProducts,
      },
    },
  });
};

// ============================================================================
// GESTÃO DE USUÁRIOS & SENHAS DA EMPRESA (ADMIN)
// ============================================================================

export const listCompanyUsers = async (req: AuthenticatedRequest, res: Response) => {
  const users = await prisma.user.findMany({
    where: { companyId: req.params.id },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isSuperAdmin: true,
      isActive: true,
      lastLogin: true,
      createdAt: true,
    },
  });
  return res.json({ success: true, users });
};

export const createCompanyUser = async (req: AuthenticatedRequest, res: Response) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password || String(password).length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Informe nome, e-mail válido e senha com no mínimo 6 caracteres.',
    });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const exists = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (exists) {
    return res.status(409).json({ success: false, message: 'Já existe um usuário com este e-mail.' });
  }

  const hash = await bcrypt.hash(String(password), 10);
  const user = await prisma.user.create({
    data: {
      companyId: req.params.id,
      name: String(name).trim(),
      email: cleanEmail,
      password: hash,
      role: role === 'COMPANY_USER' ? 'COMPANY_USER' : 'COMPANY_ADMIN',
      isSuperAdmin: false,
      isActive: true,
    },
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
  });

  return res.status(201).json({ success: true, user });
};

export const toggleUserStatus = async (req: AuthenticatedRequest, res: Response) => {
  const { userId } = req.params;
  const { isActive } = req.body || {};
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
  if (target.isSuperAdmin) {
    return res.status(400).json({ success: false, message: 'Não é possível desativar um SuperAdmin.' });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isActive: Boolean(isActive) },
    select: { id: true, isActive: true },
  });
  return res.json({ success: true, user: updated });
};

export const updateUserPasswordAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const { userId } = req.params;
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ success: false, message: 'A nova senha deve ter no mínimo 6 caracteres.' });
  }
  const hash = await bcrypt.hash(String(newPassword), 10);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hash },
  });
  return res.json({ success: true, message: 'Senha atualizada com sucesso.' });
};

// ============================================================================
// GESTÃO DE CHAVES DE API DA EMPRESA (ADMIN)
// ============================================================================

export const listCompanyApiKeysAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const keys = await prisma.apiKey.findMany({
    where: { companyId: req.params.id },
    orderBy: { createdAt: 'desc' },
  });
  return res.json({ success: true, keys });
};

export const createCompanyApiKeyAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const { name, rateLimitMin, allowedIps } = req.body || {};
  const keyStr = `anv_${crypto.randomBytes(24).toString('hex')}`;
  const created = await prisma.apiKey.create({
    data: {
      companyId: req.params.id,
      name: String(name || 'Chave API B2B').trim(),
      key: keyStr,
      allowedIps: Array.isArray(allowedIps) ? allowedIps : [],
      rateLimitMin: Math.min(600, Math.max(1, Number(rateLimitMin || 60))),
      isActive: true,
    },
  });
  return res.status(201).json({ success: true, apiKey: created });
};

export const deleteCompanyApiKeyAdmin = async (req: AuthenticatedRequest, res: Response) => {
  await prisma.apiKey.delete({ where: { id: req.params.keyId } });
  return res.json({ success: true, message: 'Chave revogada com sucesso.' });
};

// ============================================================================
// EXTRATO DE CONSUMO ANALÍTICO DO ASSOCIADO (ADMIN)
// ============================================================================

export const getCompanyStatementAdmin = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const limit = Math.min(300, Math.max(1, parseInt(String(req.query.limit || '100'), 10)));

  const [company, queries, transactions] = await Promise.all([
    prisma.company.findUnique({
      where: { id },
      select: { id: true, razaoSocial: true, cnpjCpf: true, accountType: true, creditsBalance: true, isUnlimited: true },
    }),
    prisma.query.findMany({
      where: { companyId: id },
      take: limit,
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
      },
    }),
    prisma.creditTransaction.findMany({
      where: { companyId: id },
      take: 50,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!company) return res.status(404).json({ success: false, message: 'Associado não encontrado.' });

  const totalQueries = queries.length;
  const reusedCount = queries.filter((q) => q.reusedFromSharedDb).length;
  const totalBilled = queries.reduce((acc, q) => acc + Number(q.cost), 0);
  const totalProviderCost = queries.reduce((acc, q) => acc + Number(q.providerCost), 0);

  return res.json({
    success: true,
    company: {
      ...company,
      creditsBalance: Number(company.creditsBalance),
    },
    summary: {
      totalQueries,
      reusedCount,
      totalBilled: Math.round(totalBilled * 100) / 100,
      totalProviderCost: Math.round(totalProviderCost * 100) / 100,
      netMargin: Math.round((totalBilled - totalProviderCost) * 100) / 100,
    },
    queries: queries.map((q) => ({
      ...q,
      cost: Number(q.cost),
      providerCost: Number(q.providerCost),
    })),
    transactions: transactions.map((t) => ({
      ...t,
      amount: Number(t.amount),
      balance: Number(t.balance),
    })),
  });
};
