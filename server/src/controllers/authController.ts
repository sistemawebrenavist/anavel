import { Request, Response } from 'express';
import axios from 'axios';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { isValidCnpj } from '../utils/validators';
import { ruleEngine } from '../services/ruleEngine.service';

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

function matchesCnaePrefixes(codes: string[], prefixes: string[]): boolean {
  if (!prefixes || prefixes.length === 0) return false;
  return codes.some((raw) => {
    const clean = String(raw || '').replace(/\D/g, '');
    return prefixes.some((prefix) => clean.startsWith(String(prefix).replace(/\D/g, '')));
  });
}

/**
 * GET /api/auth/cnpj/:cnpj
 * Consulta pública de CNPJ para pré-preenchimento do cadastro grátis (ReceitaWS -> fallback BrasilAPI)
 */
export const lookupCnpjPublic = async (req: Request, res: Response) => {
  const cnpj = String(req.params.cnpj || '').replace(/\D/g, '');
  if (!isValidCnpj(cnpj)) {
    return res.status(400).json({ success: false, message: 'CNPJ inválido. Verifique os 14 dígitos.' });
  }

  let data: any = null;
  let source: 'receitaws' | 'brasilapi' = 'receitaws';

  try {
    const r = await axios.get(`https://www.receitaws.com.br/v1/cnpj/${cnpj}`, { timeout: 9000 });
    if (r.data && r.data.status !== 'ERROR' && (r.data.nome || r.data.razao_social)) {
      data = r.data;
    }
  } catch {
    // Fallback BrasilAPI abaixo
  }

  if (!data) {
    try {
      source = 'brasilapi';
      const r = await axios.get(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { timeout: 9000 });
      if (r.data && r.data.razao_social) {
        data = r.data;
      }
    } catch {
      // Ambos indisponíveis
    }
  }

  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Não foi possível localizar os dados deste CNPJ no momento. Tente novamente em instantes.',
    });
  }

  const razaoSocial = String(data.nome || data.razao_social || '').trim();
  const nomeFantasia = String(data.fantasia || data.nome_fantasia || razaoSocial).trim();
  const primaryCnaeCode = String(
    data.atividade_principal?.[0]?.code || data.cnae_fiscal || ''
  ).replace(/\D/g, '');
  const primaryCnaeText = String(
    data.atividade_principal?.[0]?.text || data.cnae_fiscal_descricao || ''
  ).trim();

  const secondaryCodes: string[] = Array.isArray(data.atividades_secundarias)
    ? data.atividades_secundarias.map((a: any) => String(a.code || a.codigo || ''))
    : Array.isArray(data.cnaes_secundarios)
    ? data.cnaes_secundarios.map((a: any) => String(a.codigo || ''))
    : [];

  const lifecycleRule = await ruleEngine.resolve('SUBSCRIPTION_LIFECYCLE');
  const configuredPrefixes: string[] = Array.isArray(lifecycleRule.config?.autoApproveCnaePrefixes)
    ? lifecycleRule.config.autoApproveCnaePrefixes
    : [];
  const elegivelAutoAprovacao =
    configuredPrefixes.length > 0
      ? matchesCnaePrefixes([primaryCnaeCode, ...secondaryCodes], configuredPrefixes)
      : false;
  const cidade = String(data.municipio || '').trim();
  const estado = String(data.uf || '').trim().toUpperCase().slice(0, 2);
  const telefone = String(data.telefone || data.ddd_telefone_1 || '').trim();
  const situacao = String(data.situacao || data.descricao_situacao_cadastral || 'ATIVA').trim();

  return res.json({
    success: true,
    source,
    data: {
      cnpj,
      razaoSocial,
      nomeFantasia,
      cnae: primaryCnaeCode,
      cnaeDescricao: primaryCnaeText,
      cidade,
      estado,
      telefone,
      situacao,
      elegivelAutoAprovacao,
    },
  });
};

export const registerTrial = async (req: Request, res: Response) => {
  const {
    name,
    email,
    password,
    razaoSocial,
    nomeFantasia,
    cnpjCpf,
    telefone,
    cidade,
    estado,
    elegivelAutoAprovacao,
  } = req.body || {};

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanDoc = String(cnpjCpf || '').replace(/\D/g, '');
  const autoApproved = elegivelAutoAprovacao !== false;

  if (!cleanEmail || !razaoSocial || cleanDoc.length < 11) {
    return res.status(400).json({
      success: false,
      message: 'Preencha CNPJ válido, razão social e e-mail corporativo.',
    });
  }

  if (autoApproved && (!password || String(password).length < 6)) {
    return res.status(400).json({
      success: false,
      message: 'Crie uma senha com pelo menos 6 caracteres.',
    });
  }

  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    return res.status(409).json({ success: false, message: 'Já existe uma conta cadastrada com este e-mail.' });
  }

  const existingCompany = await prisma.company.findUnique({ where: { cnpjCpf: cleanDoc } });
  if (existingCompany) {
    return res.status(409).json({ success: false, message: 'Já existe uma empresa cadastrada com este CNPJ.' });
  }

  const lifecycleRule = await ruleEngine.resolve('SUBSCRIPTION_LIFECYCLE');
  const trialDays =
    lifecycleRule.isEnabled && Number(lifecycleRule.config?.trialDays) > 0
      ? Number(lifecycleRule.config.trialDays)
      : 3;

  const rawPass = autoApproved ? String(password) : `ANV_PENDING_${Date.now()}_${Math.random()}`;
  const passwordHash = await bcrypt.hash(rawPass, 10);
  const trialExpiresAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);

  const company = await prisma.company.create({
    data: {
      cnpjCpf: cleanDoc,
      razaoSocial: String(razaoSocial).trim(),
      nomeFantasia: String(nomeFantasia || razaoSocial).trim(),
      email: cleanEmail,
      telefone: telefone ? String(telefone).trim() : null,
      cidade: cidade ? String(cidade).trim() : null,
      estado: estado ? String(estado).trim().toUpperCase().slice(0, 2) : null,
      accountType: 'TRIAL',
      trialExpiresAt,
      creditsBalance: 0,
      creditLimit: 0,
      isActive: autoApproved,
      allowedProducts: ['ALL'],
      users: {
        create: {
          name: String(name || String(razaoSocial).split(' ')[0]).trim(),
          email: cleanEmail,
          password: passwordHash,
          role: 'COMPANY_ADMIN',
          isSuperAdmin: false,
          isActive: autoApproved,
        },
      },
    },
    include: { users: true },
  });

  return res.status(201).json({
    success: true,
    aprovadoAutomaticamente: autoApproved,
    message: autoApproved
      ? 'Conta criada e ativada com sucesso! Você tem 3 dias grátis para consultar a base interna.'
      : 'Solicitação recebida! Nossa equipe validará seu CNPJ em até 24 horas.',
    companyId: company.id,
  });
};
