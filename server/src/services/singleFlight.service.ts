import net from 'net';
import crypto from 'crypto';
import { logger } from '../utils/logger';

const localInFlight = new Map<string, Promise<any>>();
const localShortCache = new Map<string, { value: string; expiresAt: number }>();

function parseRedisUrl(): { host: string; port: number } {
  const urlStr = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  try {
    const parsed = new URL(urlStr);
    return {
      host: parsed.hostname || '127.0.0.1',
      port: parsed.port ? parseInt(parsed.port, 10) : 6379,
    };
  } catch {
    return { host: '127.0.0.1', port: 6379 };
  }
}

function encodeResp(args: string[]): Buffer {
  const chunks: Buffer[] = [Buffer.from(`*${args.length}\r\n`, 'utf8')];
  for (const arg of args) {
    const buf = Buffer.from(String(arg), 'utf8');
    chunks.push(Buffer.from(`$${buf.length}\r\n`, 'utf8'), buf, Buffer.from('\r\n', 'utf8'));
  }
  return Buffer.concat(chunks);
}

function tryParseResp(buf: Buffer): { done: boolean; value?: string | number | null; error?: string } {
  if (buf.length < 3) return { done: false };
  const prefix = String.fromCharCode(buf[0]);
  const crlfIdx = buf.indexOf('\r\n');
  if (crlfIdx === -1) return { done: false };
  const header = buf.slice(1, crlfIdx).toString('utf8');

  if (prefix === '+') return { done: true, value: header };
  if (prefix === '-') return { done: true, error: header };
  if (prefix === ':') return { done: true, value: parseInt(header, 10) };
  if (prefix === '$') {
    const len = parseInt(header, 10);
    if (len === -1) return { done: true, value: null };
    const totalNeeded = crlfIdx + 2 + len + 2;
    if (buf.length < totalNeeded) return { done: false };
    return { done: true, value: buf.slice(crlfIdx + 2, crlfIdx + 2 + len).toString('utf8') };
  }
  return { done: true, value: null };
}

function execRedis(args: string[], timeoutMs = 1200): Promise<string | number | null> {
  const { host, port } = parseRedisUrl();
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    let buffer = Buffer.alloc(0);

    const done = (err: Error | null, val?: string | number | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(val ?? null);
    };

    socket.setTimeout(timeoutMs);
    socket.on('timeout', () => done(new Error('Redis timeout')));
    socket.on('error', (err) => done(err));
    socket.on('connect', () => socket.write(encodeResp(args)));
    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const parsed = tryParseResp(buffer);
      if (parsed.done) {
        if (parsed.error) done(new Error(parsed.error));
        else done(null, parsed.value);
      }
    });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export class SingleFlightService {
  /**
   * Executa uma função com deduplicação curta + single-flight distribuído (Redis prefixo anavel: ou RAM local).
   */
  public async run<T>(
    key: string,
    fn: () => Promise<T>,
    options?: { prefix?: string; dedupWindowSec?: number; lockTtlMs?: number }
  ): Promise<{ data: T; deduplicated: boolean }> {
    const prefix = options?.prefix || process.env.REDIS_PREFIX || 'anavel';
    const dedupSec = options?.dedupWindowSec ?? 10;
    const lockTtlMs = options?.lockTtlMs ?? 30000;
    const fullKey = `${prefix}:sf:${key}`;
    const lockKey = `${prefix}:lock:${key}`;

    // 1. Checa cache curto Redis
    let redisAvailable = false;
    try {
      const hit = await execRedis(['GET', fullKey]);
      redisAvailable = true;
      if (typeof hit === 'string' && hit) {
        return { data: JSON.parse(hit) as T, deduplicated: true };
      }
    } catch {
      redisAvailable = false;
    }

    if (redisAvailable) {
      const owner = `${process.pid}_${crypto.randomBytes(4).toString('hex')}`;
      try {
        const acquired = await execRedis(['SET', lockKey, owner, 'NX', 'PX', String(lockTtlMs)]);
        if (acquired !== 'OK') {
          const start = Date.now();
          while (Date.now() - start < Math.min(lockTtlMs, 20000)) {
            await sleep(150);
            const polled = await execRedis(['GET', fullKey]);
            if (typeof polled === 'string' && polled) {
              return { data: JSON.parse(polled) as T, deduplicated: true };
            }
            const lockStillAlive = await execRedis(['GET', lockKey]);
            if (!lockStillAlive) break;
          }
        }

        const fresh = await fn();
        if (dedupSec > 0 && fresh) {
          await execRedis(['SET', fullKey, JSON.stringify(fresh), 'EX', String(dedupSec)]).catch(() => {});
        }
        return { data: fresh, deduplicated: false };
      } finally {
        await execRedis(['DEL', lockKey]).catch(() => {});
      }
    }

    // 2. Fallback em RAM local
    const memHit = localShortCache.get(fullKey);
    if (memHit && memHit.expiresAt > Date.now()) {
      return { data: JSON.parse(memHit.value) as T, deduplicated: true };
    }

    const inFlight = localInFlight.get(fullKey);
    if (inFlight) {
      logger.info(`[SINGLE-FLIGHT] Reaproveitando requisição simultânea para ${fullKey}`);
      const data = await inFlight;
      return { data, deduplicated: true };
    }

    const promise = fn();
    localInFlight.set(fullKey, promise);
    try {
      const fresh = await promise;
      if (dedupSec > 0 && fresh) {
        localShortCache.set(fullKey, {
          value: JSON.stringify(fresh),
          expiresAt: Date.now() + dedupSec * 1000,
        });
      }
      return { data: fresh, deduplicated: false };
    } finally {
      localInFlight.delete(fullKey);
    }
  }

  public clearLocalForTests(): void {
    localInFlight.clear();
    localShortCache.clear();
  }
}

export const singleFlightService = new SingleFlightService();
