import { Request, Response } from 'express';
import { ProductExecutionMode, QuerySource, QueryStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { ApiKeyRequest } from '../middlewares/apiKeyMiddleware';
import { validateProductInput } from '../utils/validators';
import { getClientNetworkInfo } from '../utils/networkUtils';
import { ruleEngine } from '../services/ruleEngine.service';
import { billingService, resolveCompanyProductPrice } from '../services/billing.service';
import { sharedDatabaseService } from '../services/sharedDatabase.service';
import { singleFlightService } from '../services/singleFlight.service';
import { integrationExecutor } from '../services/integrationExecutor.service';
import {
  applyLgpdMasking,
  ProductDisplayConfig,
  projectDisplayFields,
  sanitizeWhitelabel,
} from '../services/normalizer.service';
import {
  generatePericialHash,
  signReportVerificationToken,
  verifyReportToken,
} from '../services/reportToken.service';
import { logger } from '../utils/logger';

async function resolveProductByIdentifier(identifier: string) {
  const clean = String(identifier || '').trim();
  const lower = clean.toLowerCase();
  const upper = clean.toUpperCase();

  return prisma.product.findFirst({
    where: {
      isActive: true,
      OR: [
        { id: clean },
        { code: { equals: upper, mode: 'insensitive' } },
        { slug: { equals: lower, mode: 'insensitive' } },
        { slugAliases: { has: lower } },
      ],
    },
    include: {
      category: true,
      integrations: {
        where: { isActive: true },
        orderBy: { priority: 'asc' },
        include: { provider: true },
      },
    },
  });
}

function buildSharedOriginBanner(city?: string | null, state?: string | null, date?: Date | null): string {
  const location = city && state ? `${city}/${state}` : city || state || 'nossa rede nacional';
  let elapsed = 'recentemente';
  if (date) {
    const diffMs = Math.max(0, Date.now() - new Date(date).getTime());
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) elapsed = 'hoje';
    else if (diffDays === 1) elapsed = 'há 1 dia';
    else if (diffDays < 30) elapsed = `há ${diffDays} dias`;
    else {
      const months = Math.floor(diffDays / 30);
      elapsed = months === 1 ? 'há 1 mês' : `há ${months} meses`;
    }
  }
  return `Atenção! Esta consulta não será tarifada, pois outro associado de ${location} realizou essa mesma consulta ${elapsed} e já pagou por ela.`;
}

/**
 * Núcleo unificado de execução (Web Portal + API B2B)
 * Garante sigilo absoluto de fontes (100% Whitelabel) para associados e consumidores B2B.
 */
async function executeUnifiedQuery(params: {
  companyId: string;
  userId?: string;
  apiKeyId?: string;
  isSuperAdmin?: boolean;
  source: QuerySource;
  productIdentifier: string;
  rawInput: string;
  requestedMode: 'AUTO' | 'ONLINE' | 'OFFLINE_INTERNAL';
  ipAddress: string;
  userAgent: string;
}) {
  const startedAt = Date.now();
  const product = await resolveProductByIdentifier(params.productIdentifier);
  if (!product) {
    return {
      status: 404,
      body: { success: false, code: 'PRODUCT_NOT_FOUND', message: 'Produto não encontrado ou inativo.' },
    };
  }

  const validation = validateProductInput(product.inputType, params.rawInput);
  if (!validation.valid) {
    return {
      status: 400,
      body: { success: false, code: 'INVALID_INPUT', message: validation.error },
    };
  }
  const cleanQuery = validation.cleaned;

  // 1. Checar elegibilidade financeira e permissões
  const eligibility = await billingService.checkEligibility({
    companyId: params.companyId,
    product,
    requestedMode: params.requestedMode,
    isSuperAdmin: params.isSuperAdmin,
  });

  if (!eligibility.allowed) {
    return {
      status: eligibility.code === 'PRODUCT_NOT_ALLOWED' ? 403 : 402,
      body: { success: false, code: eligibility.code, message: eligibility.message },
    };
  }

  // 2. Resolver regras aplicáveis em cascata (COMPANY > PRODUCT > GLOBAL)
  const rules = await ruleEngine.resolveMany(
    [
      'SHARED_DATABASE_CACHE',
      'SINGLE_FLIGHT_DEDUP',
      'PROVIDER_FAILURE_POLICY',
      'DATA_NORMALIZATION',
      'WHITELABEL_SANITIZATION',
      'LGPD_MASKING',
      'REPORT_VERIFICATION',
    ],
    { productId: product.id, companyId: params.companyId }
  );

  const sharedRule = rules.SHARED_DATABASE_CACHE;
  const sfRule = rules.SINGLE_FLIGHT_DEDUP;
  const failureRule = rules.PROVIDER_FAILURE_POLICY;
  const normRule = rules.DATA_NORMALIZATION;
  const whitelabelRule = rules.WHITELABEL_SANITIZATION;
  const lgpdRule = rules.LGPD_MASKING;
  const reportRule = rules.REPORT_VERIFICATION;

  const allowSharedLookup =
    params.requestedMode !== 'ONLINE' &&
    (product.executionMode === ProductExecutionMode.OFFLINE_INTERNAL ||
      product.executionMode === ProductExecutionMode.HYBRID) &&
    (sharedRule.isEnabled || product.executionMode === ProductExecutionMode.OFFLINE_INTERNAL);

  let reusedFromSharedDb = false;
  let sharedOriginCity: string | null = null;
  let sharedOriginState: string | null = null;
  let sharedOriginDate: Date | null = null;
  let rawPayload: any = null;
  let usedIntegrationId: string | null = null;
  let usedFieldMapping: Record<string, string> | null = null;
  let providerCost = 0;
  let compositeModules: Array<{
    moduleKey: string;
    moduleName: string;
    moduleOrder: number;
    status: 'FOUND' | 'NOTHING_FOUND' | 'UNAVAILABLE';
    data: any;
    reusedFromSharedDb: boolean;
  }> | null = null;

  const distinctModuleKeys = new Set(product.integrations.map((i) => i.moduleKey || 'default'));
  const isCompositeProduct =
    distinctModuleKeys.size > 1 ||
    product.integrations.some((i) => i.sourceKind === 'INTERNAL_DB' || i.sourceKind === 'REUSE_MODULE');

  // 3. Tentar Banco de Dados Compartilhado Híbrido
  if (allowSharedLookup) {
    const sharedHit = await sharedDatabaseService.lookup({
      productId: product.id,
      productCode: product.code,
      identifier: cleanQuery,
      inputType: product.inputType,
      ttlDays: Number(sharedRule.config?.ttlDays || 0),
      matchPlateVariations: sharedRule.config?.matchPlateVariations !== false,
      fallbackToInfosinistros: Boolean(
        sharedRule.config?.fallbackToExternalDb || sharedRule.config?.fallbackToInfosinistros
      ),
    });

    if (sharedHit.found) {
      reusedFromSharedDb = true;
      rawPayload = sharedHit.payload;
      sharedOriginCity = sharedHit.originCity || null;
      sharedOriginState = sharedHit.originState || null;
      sharedOriginDate = sharedHit.consultedAt || null;
      providerCost = 0;
    } else if (
      params.requestedMode === 'OFFLINE_INTERNAL' ||
      product.executionMode === ProductExecutionMode.OFFLINE_INTERNAL
    ) {
      return {
        status: 404,
        body: {
          success: false,
          code: 'NOT_FOUND_IN_SHARED_DB',
          message: 'Nenhum registro localizado na base interna compartilhada para o parâmetro informado.',
        },
      };
    }
  }

  // 4. Se não veio do acervo compartilhado, executar cadeia (simples ou composta por módulos) com Single-Flight
  if (!reusedFromSharedDb) {
    try {
      const company = await prisma.company.findUnique({
        where: { id: params.companyId },
        select: { cidade: true, estado: true },
      });

      if (isCompositeProduct) {
        const compositeResult = await integrationExecutor.executeCompositeModules(product.integrations, cleanQuery, {
          failOnSuccessFalse: failureRule.isEnabled ? failureRule.config?.failOnSuccessFalse !== false : true,
          internalLookup: async (moduleKey) => {
            const hit = await sharedDatabaseService.lookup({
              productId: product.id,
              productCode: `${product.code}:${moduleKey}`,
              identifier: cleanQuery,
              inputType: product.inputType,
              ttlDays: Number(sharedRule.config?.ttlDays || 0),
              matchPlateVariations: sharedRule.config?.matchPlateVariations !== false,
              fallbackToInfosinistros: false,
            });
            return { found: hit.found, payload: hit.payload };
          },
          internalSave: async (moduleKey, payload, stepCost) => {
            await sharedDatabaseService.save({
              productId: product.id,
              productCode: `${product.code}:${moduleKey}`,
              identifier: cleanQuery,
              inputType: product.inputType,
              payload,
              originCompanyId: params.companyId,
              originCity: company?.cidade || null,
              originState: company?.estado || null,
              providerCost: stepCost,
              ttlDays: Number(sharedRule.config?.ttlDays || 0),
              matchPlateVariations: sharedRule.config?.matchPlateVariations !== false,
            });
          },
        });

        providerCost = compositeResult.totalProviderCost;
        rawPayload = compositeResult.mergedData;
        usedIntegrationId = compositeResult.usedIntegration?.id || null;
        // Sanitiza whitelabel cada módulo sem expor nomes de provedores nem custos
        compositeModules = compositeResult.modules.map((m) => ({
          moduleKey: m.moduleKey,
          moduleName: m.moduleName,
          moduleOrder: m.moduleOrder,
          status: m.status,
          data: m.data ? sanitizeWhitelabel(m.data, { stripNulls: true }) : null,
          reusedFromSharedDb: m.reusedFromSharedDb,
        }));
      } else {
        const execFn = () =>
          integrationExecutor.executeChain(product.integrations, cleanQuery, {
            failOnSuccessFalse: failureRule.isEnabled ? failureRule.config?.failOnSuccessFalse !== false : true,
          });

        let execResult;
        if (sfRule.isEnabled) {
          const sf = await singleFlightService.run(`${product.code}:${cleanQuery}`, execFn, {
            prefix: sfRule.config?.redisPrefix || process.env.REDIS_PREFIX || 'anavel',
            dedupWindowSec: Number(sfRule.config?.dedupWindowSec ?? 10),
            lockTtlMs: Number(sfRule.config?.lockTtlMs ?? 30000),
          });
          execResult = sf.data;
          providerCost = sf.deduplicated ? 0 : execResult.providerCost;
        } else {
          execResult = await execFn();
          providerCost = execResult.providerCost;
        }

        rawPayload = execResult.extractedData;
        usedIntegrationId = execResult.usedIntegration.id;
        usedFieldMapping = (execResult.usedIntegration.fieldMapping as Record<string, string>) || null;

        // Salvar no acervo compartilhado se habilitado
        const noCacheOnError = failureRule.isEnabled ? failureRule.config?.noCacheOnError !== false : true;
        if (rawPayload && (!noCacheOnError || rawPayload.success !== false)) {
          await sharedDatabaseService
            .save({
              productId: product.id,
              productCode: product.code,
              identifier: cleanQuery,
              inputType: product.inputType,
              payload: rawPayload,
              originCompanyId: params.companyId,
              originCity: company?.cidade || null,
              originState: company?.estado || null,
              providerCost,
              ttlDays: Number(sharedRule.config?.ttlDays || 0),
              matchPlateVariations: sharedRule.config?.matchPlateVariations !== false,
            })
            .catch((e) => logger.warn(`[SHARED DB SAVE] Falha não bloqueante: ${e.message}`));
        }
      }
    } catch (err: any) {
      const durationMs = Date.now() - startedAt;
      await prisma.query.create({
        data: {
          companyId: params.companyId,
          userId: params.userId || null,
          productId: product.id,
          productCode: product.code,
          identifier: cleanQuery,
          source: params.source,
          executionMode: ProductExecutionMode.ONLINE,
          status: QueryStatus.ERROR,
          providerCost: 0,
          cost: 0,
          processingTimeMs: durationMs,
          ipAddress: params.ipAddress,
          requestData: { query: cleanQuery, mode: params.requestedMode },
          errorData: { code: 'PROVIDER_UNAVAILABLE', attempts: err.attempts || [] },
        },
      });

      return {
        status: err.statusCode || 503,
        body: {
          success: false,
          code: 'SERVICE_UNAVAILABLE',
          message:
            'Serviço temporariamente indisponível. Nenhuma cobrança foi efetuada; tente novamente em instantes.',
        },
      };
    }
  }

  // 5. Sanitização Whitelabel (INVARIANTE — nunca vaza nomes/URLs/tokens de fontes para clientes)
  let sanitized = sanitizeWhitelabel(rawPayload, {
    blockedTerms: Array.isArray(whitelabelRule.config?.blockedTerms) ? whitelabelRule.config.blockedTerms : [],
    blockedKeys: Array.isArray(whitelabelRule.config?.blockedKeys) ? whitelabelRule.config.blockedKeys : [],
    stripNulls: normRule.isEnabled ? normRule.config?.stripNulls !== false : true,
  });

  if (lgpdRule.isEnabled) {
    sanitized = applyLgpdMasking(sanitized, {
      maskNames: Boolean(lgpdRule.config?.maskNames),
      maskDocuments: Boolean(lgpdRule.config?.maskDocuments),
      targetFields: Array.isArray(lgpdRule.config?.targetFields) ? lgpdRule.config.targetFields : [],
    });
  }

  // 6. Projeção dos parâmetros escolhidos no Seletor Visual de Campos do produto
  const projected = projectDisplayFields(
    sanitized,
    (product.displayConfig as ProductDisplayConfig) || null,
    usedFieldMapping,
    params.source === QuerySource.API ? 'API' : 'WEB'
  );

  // 7. Cálculo final da tarifa cobrada do associado
  let billedAmount = eligibility.effectivePrice;
  if (reusedFromSharedDb) {
    const waiveCharge = sharedRule.isEnabled ? sharedRule.config?.waiveChargeOnReuse !== false : true;
    billedAmount = waiveCharge ? 0 : Number(product.sharedReusePrice || 0);
  }
  if (params.isSuperAdmin) {
    billedAmount = 0;
  }

  const pericialHash = generatePericialHash(product.code, cleanQuery);
  const processingTimeMs = Date.now() - startedAt;

  const queryRecord = await prisma.query.create({
    data: {
      companyId: params.companyId,
      userId: params.userId || null,
      productId: product.id,
      productCode: product.code,
      integrationId: usedIntegrationId,
      identifier: cleanQuery,
      source: params.source,
      executionMode: reusedFromSharedDb ? ProductExecutionMode.OFFLINE_INTERNAL : ProductExecutionMode.ONLINE,
      status: QueryStatus.COMPLETED,
      providerCost,
      cost: billedAmount,
      reusedFromSharedDb,
      sharedOriginCity,
      sharedOriginState,
      sharedOriginDate,
      pericialHash,
      processingTimeMs,
      ipAddress: params.ipAddress,
      requestData: { query: cleanQuery, mode: params.requestedMode },
      resultData: projected,
      rawAuditData: sanitized,
    },
  });

  if (billedAmount > 0) {
    await billingService.chargeQuery({
      companyId: params.companyId,
      queryId: queryRecord.id,
      productCode: product.code,
      amount: billedAmount,
    });
  }

  // Registro de auditoria B2B
  if (params.apiKeyId) {
    await Promise.all([
      prisma.apiKey.update({
        where: { id: params.apiKeyId },
        data: { totalCalls: { increment: 1 }, lastUsedAt: new Date() },
      }),
      prisma.apiLog.create({
        data: {
          apiKeyId: params.apiKeyId,
          companyId: params.companyId,
          productCode: product.code,
          endpoint: `/v1/consulta/${product.slug}`,
          method: 'POST',
          statusCode: 200,
          responseTimeMs: processingTimeMs,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          providerCost,
          creditsUsed: billedAmount,
        },
      }),
    ]);
  }

  const showBanner =
    reusedFromSharedDb && billedAmount === 0 && (sharedRule.config?.showOriginBanner !== false);
  const verificationToken =
    reportRule.isEnabled !== false
      ? signReportVerificationToken(queryRecord.id, pericialHash, Number(reportRule.config?.tokenValidityHours || 168))
      : null;

  // Retorno 100% Whitelabel: ZERO menção a provedor, URL, integrationId ou providerCost
  return {
    status: 200,
    body: {
      success: true,
      queryId: queryRecord.id,
      pericialHash,
      verificationToken,
      product: {
        id: product.id,
        code: product.code,
        slug: product.slug,
        name: product.name,
        category: product.category?.name || null,
        inputType: product.inputType,
      },
      identifier: cleanQuery,
      executionMode: queryRecord.executionMode,
      reusedFromSharedDb,
      ...(compositeModules ? { modules: compositeModules } : {}),
      sharedBanner: showBanner
        ? buildSharedOriginBanner(sharedOriginCity, sharedOriginState, sharedOriginDate)
        : null,
      sharedOrigin: reusedFromSharedDb
        ? { city: sharedOriginCity, state: sharedOriginState, consultedAt: sharedOriginDate }
        : null,
      billedAmount,
      processingTimeMs,
      consultedAt: queryRecord.createdAt,
      sections: projected.sections,
      data: projected.flat,
    },
  };
}

/**
 * POST /api/consultas/:codigo (Portal Web Autenticado)
 */
export const executarConsultaWeb = async (req: AuthenticatedRequest, res: Response) => {
  const { codigo } = req.params;
  const rawInput =
    req.body?.query ||
    req.body?.parametro ||
    req.body?.placa ||
    req.body?.documento ||
    req.body?.cpf ||
    req.body?.cnpj ||
    req.body?.chassi ||
    req.body?.renavam ||
    req.body?.rg ||
    req.body?.nome ||
    '';
  const mode = (req.body?.mode || 'AUTO').toUpperCase() as 'AUTO' | 'ONLINE' | 'OFFLINE_INTERNAL';
  const netInfo = getClientNetworkInfo(req);

  const outcome = await executeUnifiedQuery({
    companyId: req.user!.companyId,
    userId: req.user!.id,
    isSuperAdmin: req.user!.isSuperAdmin,
    source: QuerySource.WEB,
    productIdentifier: codigo,
    rawInput: String(rawInput),
    requestedMode: mode,
    ipAddress: netInfo.ip,
    userAgent: netInfo.userAgent,
  });

  return res.status(outcome.status).json(outcome.body);
};

/**
 * GET/POST /v1/consulta/:codigo (API B2B Externa — 100% Dinâmica & Whitelabel)
 */
export const executarConsultaApiB2B = async (req: ApiKeyRequest, res: Response) => {
  const { codigo } = req.params;
  const rawInput =
    req.body?.query ||
    req.body?.parametro ||
    req.body?.placa ||
    req.body?.documento ||
    req.query?.query ||
    req.query?.placa ||
    req.query?.documento ||
    '';
  const mode = String(req.body?.mode || req.query?.mode || 'AUTO').toUpperCase() as
    | 'AUTO'
    | 'ONLINE'
    | 'OFFLINE_INTERNAL';
  const netInfo = getClientNetworkInfo(req);

  // Checar governança de produto na chave de API
  const keyAllowed: string[] = req.apiKeyRecord?.allowedProducts || ['ALL'];
  if (!keyAllowed.includes('ALL')) {
    const prod = await resolveProductByIdentifier(codigo);
    if (
      prod &&
      !keyAllowed.includes(prod.id) &&
      !keyAllowed.some((p) => p.toUpperCase() === prod.code.toUpperCase())
    ) {
      return res.status(403).json({
        success: false,
        code: 'KEY_PRODUCT_NOT_ALLOWED',
        message: 'Esta chave de API não possui permissão para o produto solicitado.',
      });
    }
  }

  const outcome = await executeUnifiedQuery({
    companyId: req.company.id,
    apiKeyId: req.apiKeyRecord.id,
    source: QuerySource.API,
    productIdentifier: codigo,
    rawInput: String(rawInput),
    requestedMode: mode,
    ipAddress: netInfo.ip,
    userAgent: netInfo.userAgent,
  });

  return res.status(outcome.status).json(outcome.body);
};

/**
 * GET /api/consultas/vitrine (Público, 100% Whitelabel — alimenta a seção Consultas & Preços da Landing Page sem arrays estáticos)
 */
export const listarVitrinePublica = async (_req: Request, res: Response) => {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      code: true,
      slug: true,
      name: true,
      description: true,
      features: true,
      inputType: true,
      executionMode: true,
      salePrice: true,
      category: { select: { name: true, slug: true } },
    },
  });

  return res.json({
    success: true,
    products: products.map((p) => ({
      ...p,
      salePrice: Number(p.salePrice),
    })),
  });
};

/**
 * GET /api/consultas/catalogo (Catálogo dinâmico para o Associado — sem fontes nem custos internos)
 */
export const listarCatalogoAssociado = async (req: AuthenticatedRequest, res: Response) => {
  const company = await prisma.company.findUnique({ where: { id: req.user!.companyId } });
  const allowedProducts = company?.allowedProducts || ['ALL'];

  const [categories, products] = await Promise.all([
    prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { category: true },
    }),
  ]);

  const mapped = products
    .filter((p) => {
      if (req.user?.isSuperAdmin || allowedProducts.includes('ALL')) return true;
      return (
        allowedProducts.includes(p.id) ||
        allowedProducts.some((a) => a.toUpperCase() === p.code.toUpperCase())
      );
    })
    .map((p) => ({
      id: p.id,
      code: p.code,
      slug: p.slug,
      name: p.name,
      description: p.description,
      features: p.features,
      inputType: p.inputType,
      executionMode: p.executionMode,
      price: company ? resolveCompanyProductPrice(company, p) : Number(p.salePrice),
      sharedReusePrice: Number(p.sharedReusePrice),
      category: p.category
        ? { id: p.category.id, name: p.category.name, slug: p.category.slug, icon: p.category.icon, color: p.category.color }
        : null,
    }));

  return res.json({ success: true, categories, products: mapped });
};

/**
 * GET /api/consultas/historico (Histórico + Resumo do Associado — sem dados de fonte)
 */
export const listarHistoricoAssociado = async (req: AuthenticatedRequest, res: Response) => {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
  const search = String(req.query.search || '').trim();

  const where: any = { companyId: req.user!.companyId };
  if (search) {
    where.OR = [
      { identifier: { contains: search, mode: 'insensitive' } },
      { productCode: { contains: search, mode: 'insensitive' } },
      { pericialHash: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [total, items, statsAgg, reusedCount] = await Promise.all([
    prisma.query.count({ where }),
    prisma.query.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        productCode: true,
        identifier: true,
        source: true,
        executionMode: true,
        status: true,
        cost: true,
        reusedFromSharedDb: true,
        sharedOriginCity: true,
        sharedOriginState: true,
        sharedOriginDate: true,
        pericialHash: true,
        processingTimeMs: true,
        createdAt: true,
        product: { select: { name: true, slug: true, inputType: true } },
      },
    }),
    prisma.query.aggregate({
      where: { companyId: req.user!.companyId, status: QueryStatus.COMPLETED },
      _count: { id: true },
      _sum: { cost: true },
    }),
    prisma.query.count({
      where: { companyId: req.user!.companyId, status: QueryStatus.COMPLETED, reusedFromSharedDb: true },
    }),
  ]);

  return res.json({
    success: true,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    summary: {
      totalQueries: statsAgg._count.id,
      totalSpent: Number(statsAgg._sum.cost || 0),
      reusedFreeQueries: reusedCount,
    },
    items: items.map((i) => ({ ...i, cost: Number(i.cost) })),
  });
};

/**
 * GET /api/consultas/:id (Detalhes de um laudo específico do Associado — Whitelabel)
 */
export const obterDetalhesConsulta = async (req: AuthenticatedRequest, res: Response) => {
  const query = await prisma.query.findFirst({
    where: {
      id: req.params.id,
      ...(req.user!.isSuperAdmin ? {} : { companyId: req.user!.companyId }),
    },
    include: { product: { select: { id: true, code: true, slug: true, name: true, inputType: true } } },
  });

  if (!query) {
    return res.status(404).json({ success: false, message: 'Consulta não encontrada.' });
  }

  return res.json({
    success: true,
    query: {
      id: query.id,
      product: query.product,
      productCode: query.productCode,
      identifier: query.identifier,
      source: query.source,
      executionMode: query.executionMode,
      status: query.status,
      billedAmount: Number(query.cost),
      reusedFromSharedDb: query.reusedFromSharedDb,
      sharedBanner:
        query.reusedFromSharedDb && Number(query.cost) === 0
          ? buildSharedOriginBanner(query.sharedOriginCity, query.sharedOriginState, query.sharedOriginDate)
          : null,
      pericialHash: query.pericialHash,
      processingTimeMs: query.processingTimeMs,
      consultedAt: query.createdAt,
      resultData: query.resultData,
    },
  });
};

/**
 * GET /api/laudos/verificar/:token (Verificação pública de autenticidade do laudo via QR Code)
 */
export const verificarAutenticidadeLaudo = async (req: Request, res: Response) => {
  try {
    const decoded = verifyReportToken(req.params.token);
    const query = await prisma.query.findUnique({
      where: { id: decoded.queryId },
      select: {
        id: true,
        productCode: true,
        identifier: true,
        pericialHash: true,
        status: true,
        createdAt: true,
        product: { select: { name: true } },
      },
    });

    if (!query || query.pericialHash !== decoded.pericialHash) {
      return res.status(404).json({ success: false, valid: false, message: 'Laudo não localizado ou hash divergente.' });
    }

    return res.json({
      success: true,
      valid: true,
      laudo: {
        pericialHash: query.pericialHash,
        produto: query.product?.name || query.productCode,
        identificador: query.identifier,
        emitidoEm: query.createdAt,
        status: query.status,
      },
    });
  } catch {
    return res.status(400).json({ success: false, valid: false, message: 'Token de verificação inválido ou expirado.' });
  }
};
