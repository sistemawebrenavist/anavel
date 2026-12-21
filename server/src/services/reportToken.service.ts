import crypto from 'crypto';
import jwt from 'jsonwebtoken';

function getReportSecret(): string {
  const secret = process.env.JWT_SECRET_LAUDO || process.env.JWT_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET_LAUDO obrigatório em produção.');
  }
  return secret || 'anavel_dev_report_secret';
}

export function generatePericialHash(productCode: string, identifier: string): string {
  const digest = crypto
    .createHash('sha256')
    .update(`ANAVEL:${productCode}:${identifier}:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ANV-${productCode.toUpperCase()}-${digest}-${datePart}`;
}

export function signReportVerificationToken(queryId: string, pericialHash: string, validityHours = 168): string {
  return jwt.sign(
    { queryId, pericialHash, issuer: 'ANAVEL' },
    getReportSecret(),
    { algorithm: 'HS256', expiresIn: `${Math.max(1, validityHours)}h` }
  );
}

export function verifyReportToken(token: string): { queryId: string; pericialHash: string } {
  const decoded = jwt.verify(token, getReportSecret()) as any;
  return {
    queryId: decoded.queryId,
    pericialHash: decoded.pericialHash,
  };
}
