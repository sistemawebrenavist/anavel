import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET obrigatório em produção.');
  }
  return secret || 'anavel_dev_jwt_secret';
}

export const login = async (req: Request, res: Response) => {
  const { email, password, portal } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Informe e-mail e senha.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    include: { company: true },
  });

  if (!user || !user.isActive || !user.company?.isActive) {
    return res.status(401).json({ success: false, message: 'Credenciais inválidas ou conta inativa.' });
  }

  const valid = await bcrypt.compare(String(password), user.password);
  if (!valid) {
    return res.status(401).json({ success: false, message: 'Credenciais inválidas.' });
  }

  // Separação estrita entre Portal do Super Admin e Portal do Associado
  if (portal === 'ADMIN' && !user.isSuperAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Acesso restrito a administradores. Associados devem entrar em /login.',
    });
  }
  if (portal === 'ASSOCIADO' && user.isSuperAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Esta conta pertence ao painel Super Admin. Utilize o acesso administrativo em /admin/login.',
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() },
  });

  const token = jwt.sign(
    { userId: user.id, companyId: user.companyId, isSuperAdmin: user.isSuperAdmin },
    getJwtSecret(),
    { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
  );

  return res.json({
    success: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
      companyId: user.companyId,
      company: {
        id: user.company.id,
        razaoSocial: user.company.razaoSocial,
        nomeFantasia: user.company.nomeFantasia,
        cnpjCpf: user.company.cnpjCpf,
        cidade: user.company.cidade,
        estado: user.company.estado,
        accountType: user.company.accountType,
        creditsBalance: Number(user.company.creditsBalance),
        creditLimit: Number(user.company.creditLimit),
        billingDueDate: user.company.billingDueDate,
        trialExpiresAt: user.company.trialExpiresAt,
        isUnlimited: user.company.isUnlimited,
        allowedProducts: user.company.allowedProducts,
      },
    },
  });
};

export const me = async (req: AuthenticatedRequest, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { company: true },
  });
  if (!user) return res.status(404).json({ success: false, message: 'Usuário não encontrado.' });

  return res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
      companyId: user.companyId,
      company: {
        id: user.company.id,
        razaoSocial: user.company.razaoSocial,
        nomeFantasia: user.company.nomeFantasia,
        cnpjCpf: user.company.cnpjCpf,
        email: user.company.email,
        telefone: user.company.telefone,
        cidade: user.company.cidade,
        estado: user.company.estado,
        accountType: user.company.accountType,
        creditsBalance: Number(user.company.creditsBalance),
        creditLimit: Number(user.company.creditLimit),
        billingDueDate: user.company.billingDueDate,
        trialExpiresAt: user.company.trialExpiresAt,
        isUnlimited: user.company.isUnlimited,
        allowedProducts: user.company.allowedProducts,
        customPrices: user.company.customPrices,
      },
    },
  });
};

export const changePassword = async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Informe a senha atual e uma nova senha com pelo menos 8 caracteres.',
    });
  }

  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) return res.status(404).json({ success: false, message: 'Usuário não encontrado.' });

  const ok = await bcrypt.compare(String(currentPassword), user.password);
  if (!ok) {
    return res.status(400).json({ success: false, message: 'A senha atual informada está incorreta.' });
  }

  const hash = await bcrypt.hash(String(newPassword), 10);
  await prisma.user.update({ where: { id: user.id }, data: { password: hash } });

  return res.json({ success: true, message: 'Senha atualizada com sucesso.' });
};

export const updateProfile = async (req: AuthenticatedRequest, res: Response) => {
  const { name, telefone, cidade, estado } = req.body || {};
  if (name && String(name).trim().length >= 2) {
    await prisma.user.update({ where: { id: req.user!.id }, data: { name: String(name).trim() } });
  }
  await prisma.company.update({
    where: { id: req.user!.companyId },
    data: {
      ...(telefone !== undefined ? { telefone: String(telefone).trim() || null } : {}),
      ...(cidade !== undefined ? { cidade: String(cidade).trim() || null } : {}),
      ...(estado !== undefined ? { estado: String(estado).trim().toUpperCase().slice(0, 2) || null } : {}),
    },
  });

  return res.json({ success: true, message: 'Dados atualizados com sucesso.' });
};

export const registerTrial = async (req: Request, res: Response) => {
  const { name, email, password, razaoSocial, cnpjCpf, telefone, cidade, estado } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanDoc = String(cnpjCpf || '').replace(/\D/g, '');

  if (!name || !cleanEmail || !password || String(password).length < 8 || !razaoSocial || cleanDoc.length < 11) {
    return res.status(400).json({
      success: false,
      message: 'Preencha nome, razão social, CPF/CNPJ válido, e-mail e senha (mínimo 8 caracteres).',
    });
  }

  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Já existe uma conta cadastrada com este e-mail.' });
  }

  const existingCompany = await prisma.company.findUnique({ where: { cnpjCpf: cleanDoc } });
  if (existingCompany) {
    return res.status(409).json({ success: false, message: 'Já existe uma empresa cadastrada com este CPF/CNPJ.' });
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const trialExpiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  const company = await prisma.company.create({
    data: {
      cnpjCpf: cleanDoc,
      razaoSocial: String(razaoSocial).trim(),
      nomeFantasia: String(razaoSocial).trim(),
      email: cleanEmail,
      telefone: telefone ? String(telefone).trim() : null,
      cidade: cidade ? String(cidade).trim() : null,
      estado: estado ? String(estado).trim().toUpperCase().slice(0, 2) : null,
      accountType: 'TRIAL',
      trialExpiresAt,
      creditsBalance: 0,
      creditLimit: 0,
      allowedProducts: ['ALL'],
      users: {
        create: {
          name: String(name).trim(),
          email: cleanEmail,
          password: passwordHash,
          role: 'COMPANY_ADMIN',
          isSuperAdmin: false,
        },
      },
    },
    include: { users: true },
  });

  const createdUser = company.users[0];
  const token = jwt.sign(
    { userId: createdUser.id, companyId: company.id, isSuperAdmin: false },
    getJwtSecret(),
    { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any }
  );

  return res.status(201).json({
    success: true,
    token,
    message: 'Conta teste criada com sucesso! Você tem 3 dias grátis para consultar a base interna.',
    user: {
      id: createdUser.id,
      name: createdUser.name,
      email: createdUser.email,
      role: createdUser.role,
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
        creditsBalance: 0,
        creditLimit: 0,
        billingDueDate: company.billingDueDate,
        trialExpiresAt: company.trialExpiresAt,
        isUnlimited: false,
        allowedProducts: company.allowedProducts,
      },
    },
  });
};
