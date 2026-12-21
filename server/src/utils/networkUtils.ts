import { Request } from 'express';

export interface ClientNetworkInfo {
  ip: string;
  userAgent: string;
}

export function getClientNetworkInfo(req: Request): ClientNetworkInfo {
  const forwarded = req.headers['x-forwarded-for'];
  const cfIp = req.headers['cf-connecting-ip'];
  let ip = '';

  if (typeof cfIp === 'string' && cfIp.trim()) {
    ip = cfIp.trim();
  } else if (typeof forwarded === 'string' && forwarded.trim()) {
    ip = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ip = forwarded[0].trim();
  } else {
    ip = req.ip || req.socket?.remoteAddress || 'unknown';
  }

  ip = ip.replace(/^::ffff:/, '');
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 255);

  return { ip, userAgent };
}
