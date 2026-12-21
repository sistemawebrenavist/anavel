import pg from 'pg';
import { prisma } from '../config/database';
import { generatePlateVariations, normalizePlate } from '../utils/plateUtils';
import { logger } from '../utils/logger';

export interface SharedLookupResult {
  found: boolean;
  payload?: any;
  originCity?: string | null;
  originState?: string | null;
  consultedAt?: Date;
  source?: 'ANAVEL_SHARED_DB' | 'INFOSINISTROS_FALLBACK';
}

let optionalInfoPool: pg.Pool | null = null;

function getOptionalInfoPool(): pg.Pool | null {
  const connStr = process.env.INFOSINISTROS_DATABASE_URL;
  if (!connStr || !connStr.trim()) return null;
  if (!optionalInfoPool) {
    optionalInfoPool = new pg.Pool({
      connectionString: connStr,
      max: 4,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 4000,
    });
    optionalInfoPool.on('error', (err) => {
      logger.error(`[SHARED DB] Erro no pool opcional InfoSinistros: ${err.message}`);
    });
  }
  return optionalInfoPool;
}

export function buildSearchKeys(identifier: string, inputType: string, matchPlateVariations: boolean): {
  primaryKey: string;
  alternateKeys: string[];
} {
  if (inputType === 'PLACA') {
    const primaryKey = normalizePlate(identifier);
    const variations = matchPlateVariations ? generatePlateVariations(primaryKey) : [primaryKey];
    return {
      primaryKey,
      alternateKeys: variations.filter((v) => v !== primaryKey),
    };
  }
  const clean = String(identifier || '').trim().toUpperCase();
  return { primaryKey: clean, alternateKeys: [] };
}

export class SharedDatabaseService {
  /**
   * Busca no acervo compartilhado ANAVEL (e opcionalmente no pool InfoSinistros se regra habilitar).
   */
  public async lookup(params: {
    productId: string;
    productCode: string;
    identifier: string;
    inputType: string;
    ttlDays?: number;
    matchPlateVariations?: boolean;
    fallbackToInfosinistros?: boolean;
  }): Promise<SharedLookupResult> {
    const { primaryKey, alternateKeys } = buildSearchKeys(
      params.identifier,
      params.inputType,
      params.matchPlateVariations !== false
    );
    const allKeys = [primaryKey, ...alternateKeys];
    const now = new Date();

    // 1. Busca no acervo próprio ANAVEL
    const record = await prisma.sharedQueryRecord.findFirst({
      where: {
        productId: params.productId,
        OR: [
          { normalizedKey: { in: allKeys } },
          { alternateKeys: { hasSome: allKeys } },
        ],
      },
      orderBy: { consultedAt: 'desc' },
    });

    if (record) {
      // Verifica expiração do registro ou TTL da regra
      if (record.expiresAt && record.expiresAt < now) {
        return { found: false };
      }
      if (params.ttlDays && params.ttlDays > 0) {
        const cutoff = new Date(now.getTime() - params.ttlDays * 24 * 60 * 60 * 1000);
        if (record.consultedAt < cutoff) {
          return { found: false };
        }
      }

      return {
        found: true,
        payload: record.payload,
        originCity: record.originCity,
        originState: record.originState,
        consultedAt: record.consultedAt,
        source: 'ANAVEL_SHARED_DB',
      };
    }

    // 2. Fallback opcional na base externa InfoSinistros (somente se habilitado na regra + env configurado)
    if (params.fallbackToInfosinistros && params.inputType === 'PLACA') {
      const pool = getOptionalInfoPool();
      if (pool) {
        try {
          const result = await pool.query(
            `SELECT placa, chassi, renavam, marca, modelo, ano_fabricacao, ano_modelo, cor, uf, municipio
             FROM veiculos
             WHERE UPPER(placa) = ANY($1::text[])
             LIMIT 1`,
            [allKeys]
          );
          if (result.rows && result.rows.length > 0) {
            return {
              found: true,
              payload: result.rows[0],
              originCity: result.rows[0].municipio || null,
              originState: result.rows[0].uf || null,
              consultedAt: new Date(),
              source: 'INFOSINISTROS_FALLBACK',
            };
          }
        } catch (err: any) {
          logger.warn(`[SHARED DB] Fallback InfoSinistros indisponível: ${err.message}`);
        }
      }
    }

    return { found: false };
  }

  /**
   * Grava/atualiza o resultado bem-sucedido no acervo compartilhado ANAVEL.
   */
  public async save(params: {
    productId: string;
    productCode: string;
    identifier: string;
    inputType: string;
    payload: any;
    originCompanyId?: string | null;
    originCity?: string | null;
    originState?: string | null;
    providerCost: number;
    ttlDays?: number;
    matchPlateVariations?: boolean;
  }): Promise<void> {
    const { primaryKey, alternateKeys } = buildSearchKeys(
      params.identifier,
      params.inputType,
      params.matchPlateVariations !== false
    );

    const expiresAt =
      params.ttlDays && params.ttlDays > 0
        ? new Date(Date.now() + params.ttlDays * 24 * 60 * 60 * 1000)
        : null;

    await prisma.sharedQueryRecord.upsert({
      where: {
        productId_normalizedKey: {
          productId: params.productId,
          normalizedKey: primaryKey,
        },
      },
      update: {
        alternateKeys,
        payload: params.payload,
        originCompanyId: params.originCompanyId || null,
        originCity: params.originCity || null,
        originState: params.originState || null,
        providerCost: params.providerCost,
        consultedAt: new Date(),
        expiresAt,
      },
      create: {
        productId: params.productId,
        productCode: params.productCode,
        normalizedKey: primaryKey,
        alternateKeys,
        payload: params.payload,
        originCompanyId: params.originCompanyId || null,
        originCity: params.originCity || null,
        originState: params.originState || null,
        providerCost: params.providerCost,
        consultedAt: new Date(),
        expiresAt,
      },
    });
  }
}

export const sharedDatabaseService = new SharedDatabaseService();
