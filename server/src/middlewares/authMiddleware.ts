import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/database';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
    isSuperAdmin: boolean;
    companyId: string;
    company?: any;
  };
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET obrigatório em produção.');
  }
  return secret || 'anavel_dev_jwt_secret';
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Sessão expirada ou token não informado.' });
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: { company: true },
    });

    if (!user || !user.isActive || !user.company?.isActive) {
      return res.status(401).json({ success: false, message: 'Usuário ou conta inativa.' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isSuperAdmin: user.isSuperAdmin,
      companyId: user.companyId,
      company: user.company,
    };
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token de autenticação inválido ou expirado.' });
  }
}

export function superAdminMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user?.isSuperAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Acesso restrito à administração da plataforma.',
    });
  }
  return next();
}
