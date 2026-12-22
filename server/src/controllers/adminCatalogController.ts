import { Response } from 'express';
import { prisma } from '../config/database';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { buildSecretHint, encryptSecret } from '../services/crypto.service';
import { assertSafeExternalUrl } from '../services/ssrfGuard.service';
import { integrationExecutor } from '../services/integrationExecutor.service';
import { RULE_SCHEMAS, ruleEngine } from '../services/ruleEngine.service';

// ============================================================================
// CRUD DE CATEGORIAS
// ============================================================================

export const listCategories = async (_req: AuthenticatedRequest, res: Response) => {
  const categories = await prisma.productCategory.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: true } } },
  });
  return res.json({ success: true, categories });
};

export const createCategory = async (req: AuthenticatedRequest, res: Response) => {
  const { name, slug, description, icon, color, sortOrder, isActive } = req.body || {};
  if (!name || !slug) {
    return res.status(400).json({ success: false, message: 'Nome e slug da categoria são obrigatórios.' });
  }
  const category = await prisma.productCategory.create({
    data: {
      name: String(name).trim(),
      slug: String(slug).trim().toLowerCase(),
      description: description ? String(description).trim() : null,
      icon: icon || 'Layers',
      color: color || '#00338D',
      sortOrder: Number(sortOrder || 0),
      isActive: isActive !== false,
    },
  });
  return res.status(201).json({ success: true, category });
};

export const updateCategory = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { name, slug, description, icon, color, sortOrder, isActive } = req.body || {};
  const category = await prisma.productCategory.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(slug !== undefined ? { slug: String(slug).trim().toLowerCase() } : {}),
      ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(color !== undefined ? { color } : {}),
      ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
    },
  });
  return res.json({ success: true, category });
};

export const deleteCategory = async (req: AuthenticatedRequest, res: Response) => {
  await prisma.productCategory.delete({ where: { id: req.params.id } });
  return res.json({ success: true, message: 'Categoria removida com sucesso.' });
};

// ============================================================================
// CRUD DE PROVEDORES DE INTEGRAÇÃO (SEGREDO AES-256-GCM + ANTI-SSRF)
// ============================================================================

export const listProviders = async (_req: AuthenticatedRequest, res: Response) => {
  const providers = await prisma.integrationProvider.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { productIntegrations: true } } },
  });

  // Nunca retornar authSecretEncrypted em texto plano ou cifrado para o frontend
  const safe = providers.map(({ authSecretEncrypted: _hidden, ...rest }) => ({
    ...rest,
    hasSecret: Boolean(_hidden),
  }));

  return res.json({ success: true, providers: safe });
};

export const createProvider = async (req: AuthenticatedRequest, res: Response) => {
  const {
    name,
    slug,
    type,
    baseUrl,
    httpMethod,
    authType,
    authKeyName,
    authSecret,
    defaultHeaders,
    defaultParams,
    timeoutMs,
    isActive,
  } = req.body || {};

  if (!name || !slug || !baseUrl) {
    return res.status(400).json({ success: false, message: 'Nome, slug e URL base do provedor são obrigatórios.' });
  }

  try {
    if (type !== 'INTERNAL_DB') {
      await assertSafeExternalUrl(String(baseUrl).trim());
    }
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message });
  }

  const secretStr = authSecret ? String(authSecret).trim() : '';
  const provider = await prisma.integrationProvider.create({
    data: {
      name: String(name).trim(),
      slug: String(slug).trim().toLowerCase(),
      type: type === 'INTERNAL_DB' ? 'INTERNAL_DB' : 'REST_API',
      baseUrl: String(baseUrl).trim(),
      httpMethod: httpMethod === 'POST' ? 'POST' : 'GET',
      authType: authType || 'NONE',
      authKeyName: authKeyName ? String(authKeyName).trim() : null,
      authSecretEncrypted: secretStr ? encryptSecret(secretStr) : null,
      authSecretHint: buildSecretHint(secretStr),
      defaultHeaders: defaultHeaders || null,
      defaultParams: defaultParams || null,
      timeoutMs: Math.min(120000, Math.max(1000, Number(timeoutMs || 90000))),
      isActive: isActive !== false,
    },
  });

  const { authSecretEncrypted: _hidden, ...safe } = provider;
  return res.status(201).json({ success: true, provider: { ...safe, hasSecret: Boolean(_hidden) } });
};

export const updateProvider = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const {
    name,
    slug,
    type,
    baseUrl,
    httpMethod,
    authType,
    authKeyName,
    authSecret,
    defaultHeaders,
    defaultParams,
    timeoutMs,
    isActive,
  } = req.body || {};

  if (baseUrl && type !== 'INTERNAL_DB') {
    try {
      await assertSafeExternalUrl(String(baseUrl).trim());
    } catch (err: any) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }

  const data: any = {
    ...(name !== undefined ? { name: String(name).trim() } : {}),
    ...(slug !== undefined ? { slug: String(slug).trim().toLowerCase() } : {}),
    ...(type !== undefined ? { type } : {}),
    ...(baseUrl !== undefined ? { baseUrl: String(baseUrl).trim() } : {}),
    ...(httpMethod !== undefined ? { httpMethod } : {}),
    ...(authType !== undefined ? { authType } : {}),
    ...(authKeyName !== undefined ? { authKeyName: String(authKeyName).trim() } : {}),
    ...(defaultHeaders !== undefined ? { defaultHeaders } : {}),
    ...(defaultParams !== undefined ? { defaultParams } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs: Math.min(120000, Math.max(1000, Number(timeoutMs))) } : {}),
    ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
  };

  if (authSecret !== undefined && String(authSecret).trim() !== '') {
    const secretStr = String(authSecret).trim();
    data.authSecretEncrypted = encryptSecret(secretStr);
    data.authSecretHint = buildSecretHint(secretStr);
  }

  const provider = await prisma.integrationProvider.update({ where: { id }, data });
  const { authSecretEncrypted: _hidden, ...safe } = provider;
  return res.json({ success: true, provider: { ...safe, hasSecret: Boolean(_hidden) } });
};

export const deleteProvider = async (req: AuthenticatedRequest, res: Response) => {
  const count = await prisma.productIntegration.count({ where: { providerId: req.params.id } });
  if (count > 0) {
    return res.status(409).json({
      success: false,
      message: `Este provedor está vinculado a ${count} integração(ões) de produto. Desvincule antes de excluir.`,
    });
  }
  await prisma.integrationProvider.delete({ where: { id: req.params.id } });
  return res.json({ success: true, message: 'Provedor removido com sucesso.' });
};

/**
 * POST /api/admin/products/probe
 * Testa uma única integração ou toda a cadeia (Primária -> Contingências) no Wizard de Produto
 * e devolve o JSON formatado + campos detectados (Seletor Visual de Parâmetros).
 */
export const probeProductIntegration = async (req: AuthenticatedRequest, res: Response) => {
  const {
    providerId,
    endpointPath,
    queryParamName,
    extraParams,
    responseDataPath,
    successCheckPath,
    testQuery,
    integrations,
  } = req.body || {};

  if (!testQuery || !String(testQuery).trim()) {
    return res.status(400).json({
      success: false,
      message: 'Informe um dado de teste (ex: placa, CPF ou CNPJ) para carregar os campos.',
    });
  }

  // Modo Cadeia (Primária -> Contingências)
  if (Array.isArray(integrations) && integrations.length > 0) {
    const validItems = integrations.filter((i: any) => i && i.providerId);
    if (validItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Selecione ao menos um provedor antes de testar.',
      });
    }

    const providerIds = [...new Set(validItems.map((i: any) => String(i.providerId)))];
    const providersList = await prisma.integrationProvider.findMany({
      where: { id: { in: providerIds } },
    });
    const providerMap = new Map(providersList.map((p) => [p.id, p]));

    const resolvedItems = validItems
      .map((i: any, idx: number) => {
        const provider = providerMap.get(String(i.providerId));
        if (!provider) return null;
        return {
          priority: Number(i.priority ?? idx + 1),
          provider,
          endpointPath: i.endpointPath,
          queryParamName: i.queryParamName,
          extraParams: i.extraParams,
          responseDataPath: i.responseDataPath,
          successCheckPath: i.successCheckPath,
        };
      })
      .filter(Boolean) as any[];

    if (resolvedItems.length === 0) {
      return res.status(404).json({ success: false, message: 'Nenhum provedor válido encontrado.' });
    }

    try {
      const result = await integrationExecutor.probeChain(resolvedItems, String(testQuery).trim());
      return res.json({ success: true, probe: result });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        message: `Falha ao testar integração: ${err.message}`,
      });
    }
  }

  // Modo Integração Única
  if (!providerId) {
    return res.status(400).json({
      success: false,
      message: 'Selecione o provedor para testar a integração.',
    });
  }

  const provider = await prisma.integrationProvider.findUnique({ where: { id: String(providerId) } });
  if (!provider) {
    return res.status(404).json({ success: false, message: 'Provedor não encontrado.' });
  }

  try {
    const result = await integrationExecutor.probeIntegration({
      provider,
      endpointPath,
      queryParamName,
      extraParams,
      responseDataPath,
      successCheckPath,
      testQuery: String(testQuery).trim(),
    });
    return res.json({ success: true, probe: result });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      message: `Falha ao testar integração: ${err.message}`,
    });
  }
};

// ============================================================================
// CRUD DE PRODUTOS + INTEGRAÇÕES ORDENADAS + CUSTOS + DISPLAY CONFIG
// ============================================================================

export const listProductsAdmin = async (_req: AuthenticatedRequest, res: Response) => {
  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      category: true,
      integrations: {
        orderBy: [{ moduleOrder: 'asc' }, { priority: 'asc' }],
        include: {
          provider: {
            select: { id: true, name: true, slug: true, type: true, isActive: true },
          },
        },
      },
      rules: true,
      _count: { select: { queries: true, sharedRecords: true } },
    },
  });

  const formatted = products.map((p) => {
    // Agrupa por módulo para somar custo primário e pior contingência corretamente em produtos compostos
    const byModule = new Map<string, typeof p.integrations>();
    for (const i of p.integrations) {
      const mKey = i.moduleKey || 'default';
      const arr = byModule.get(mKey) || [];
      arr.push(i);
      byModule.set(mKey, arr);
    }

    let primaryCost = 0;
    let maxContingencyCost = 0;
    for (const list of byModule.values()) {
      const sorted = [...list].sort((a, b) => a.priority - b.priority);
      primaryCost += sorted[0] ? Number(sorted[0].unitCost) : 0;
      maxContingencyCost += sorted.reduce((acc, i) => Math.max(acc, Number(i.unitCost)), 0);
    }
    primaryCost = Math.round(primaryCost * 10000) / 10000;
    maxContingencyCost = Math.round(maxContingencyCost * 10000) / 10000;

    const salePrice = Number(p.salePrice);
    const margin = Math.round((salePrice - primaryCost) * 100) / 100;
    const marginPct = primaryCost > 0 ? Math.round(((salePrice - primaryCost) / primaryCost) * 1000) / 10 : 100;

    return {
      ...p,
      salePrice,
      sharedReusePrice: Number(p.sharedReusePrice),
      integrations: p.integrations.map((i) => ({ ...i, unitCost: Number(i.unitCost) })),
      pricingSummary: {
        primaryCost,
        maxContingencyCost,
        margin,
        marginPct,
      },
    };
  });

  return res.json({ success: true, products: formatted });
};

export const createProduct = async (req: AuthenticatedRequest, res: Response) => {
  const {
    categoryId,
    code,
    slug,
    slugAliases,
    name,
    description,
    features,
    inputType,
    executionMode,
    salePrice,
    sharedReusePrice,
    displayTemplate,
    displayConfig,
    isActive,
    sortOrder,
    integrations,
  } = req.body || {};

  if (!code || !slug || !name) {
    return res.status(400).json({ success: false, message: 'Código, slug e nome do produto são obrigatórios.' });
  }

  const mapIntegrationInput = (intg: any, idx: number) => ({
    providerId: (intg.sourceKind || 'EXTERNAL_API') === 'EXTERNAL_API' ? intg.providerId || null : null,
    moduleKey: String(intg.moduleKey || 'default').trim().toLowerCase(),
    moduleName: intg.moduleName ? String(intg.moduleName).trim() : null,
    moduleOrder: Number(intg.moduleOrder ?? 1),
    sourceKind: String(intg.sourceKind || 'EXTERNAL_API').toUpperCase(),
    reuseFromModuleKey: intg.reuseFromModuleKey ? String(intg.reuseFromModuleKey).trim().toLowerCase() : null,
    excludeFields: Array.isArray(intg.excludeFields)
      ? intg.excludeFields.map((f: string) => String(f).trim()).filter(Boolean)
      : [],
    priority: Number(intg.priority ?? idx + 1),
    role: intg.role || (idx === 0 ? 'PRIMARY' : 'CONTINGENCY'),
    endpointPath: intg.endpointPath || '',
    queryParamName: intg.queryParamName || 'query',
    extraParams: intg.extraParams || null,
    unitCost: (intg.sourceKind || 'EXTERNAL_API') === 'EXTERNAL_API' ? Number(intg.unitCost || 0) : 0,
    successCheckPath: intg.successCheckPath || null,
    responseDataPath: intg.responseDataPath || null,
    fieldMapping: intg.fieldMapping || null,
    isActive: intg.isActive !== false,
  });

  try {
    const product = await prisma.product.create({
      data: {
        categoryId: categoryId || null,
        code: String(code).trim().toUpperCase(),
        slug: String(slug).trim().toLowerCase(),
        slugAliases: Array.isArray(slugAliases)
          ? slugAliases.map((a: string) => a.trim().toLowerCase()).filter(Boolean)
          : [],
        name: String(name).trim(),
        description: description ? String(description).trim() : null,
        features: Array.isArray(features) ? features.map((f: string) => f.trim()).filter(Boolean) : [],
        inputType: inputType || 'PLACA',
        executionMode: executionMode || 'HYBRID',
        salePrice: Number(salePrice || 0),
        sharedReusePrice: Number(sharedReusePrice || 0),
        displayTemplate: displayTemplate || 'UNIVERSAL',
        displayConfig: displayConfig || null,
        isActive: isActive !== false,
        sortOrder: Number(sortOrder || 0),
        integrations: Array.isArray(integrations)
          ? { create: integrations.map(mapIntegrationInput) }
          : undefined,
      },
      include: { integrations: { orderBy: [{ moduleOrder: 'asc' }, { priority: 'asc' }] }, category: true },
    });

    return res.status(201).json({ success: true, product });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'código ou slug';
      return res.status(409).json({
        success: false,
        message: `Já existe um produto cadastrado com este ${fields}. Escolha um valor único.`,
      });
    }
    throw err;
  }
};

export const updateProduct = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const {
    categoryId,
    code,
    slug,
    slugAliases,
    name,
    description,
    features,
    inputType,
    executionMode,
    salePrice,
    sharedReusePrice,
    displayTemplate,
    displayConfig,
    isActive,
    sortOrder,
    integrations,
  } = req.body || {};

  try {
    const product = await prisma.$transaction(async (tx) => {
      if (Array.isArray(integrations)) {
        await tx.productIntegration.deleteMany({ where: { productId: id } });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(categoryId !== undefined ? { categoryId: categoryId || null } : {}),
          ...(code !== undefined ? { code: String(code).trim().toUpperCase() } : {}),
          ...(slug !== undefined ? { slug: String(slug).trim().toLowerCase() } : {}),
          ...(slugAliases !== undefined
            ? { slugAliases: slugAliases.map((a: string) => a.trim().toLowerCase()).filter(Boolean) }
            : {}),
          ...(name !== undefined ? { name: String(name).trim() } : {}),
          ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
          ...(features !== undefined ? { features: features.map((f: string) => f.trim()).filter(Boolean) } : {}),
          ...(inputType !== undefined ? { inputType } : {}),
          ...(executionMode !== undefined ? { executionMode } : {}),
          ...(salePrice !== undefined ? { salePrice: Number(salePrice) } : {}),
          ...(sharedReusePrice !== undefined ? { sharedReusePrice: Number(sharedReusePrice) } : {}),
          ...(displayTemplate !== undefined ? { displayTemplate } : {}),
          ...(displayConfig !== undefined ? { displayConfig } : {}),
          ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
          ...(sortOrder !== undefined ? { sortOrder: Number(sortOrder) } : {}),
          ...(Array.isArray(integrations)
            ? {
                integrations: {
                  create: integrations.map((intg: any, idx: number) => ({
                    providerId: (intg.sourceKind || 'EXTERNAL_API') === 'EXTERNAL_API' ? intg.providerId || null : null,
                    moduleKey: String(intg.moduleKey || 'default').trim().toLowerCase(),
                    moduleName: intg.moduleName ? String(intg.moduleName).trim() : null,
                    moduleOrder: Number(intg.moduleOrder ?? 1),
                    sourceKind: String(intg.sourceKind || 'EXTERNAL_API').toUpperCase(),
                    reuseFromModuleKey: intg.reuseFromModuleKey
                      ? String(intg.reuseFromModuleKey).trim().toLowerCase()
                      : null,
                    excludeFields: Array.isArray(intg.excludeFields)
                      ? intg.excludeFields.map((f: string) => String(f).trim()).filter(Boolean)
                      : [],
                    priority: Number(intg.priority ?? idx + 1),
                    role: intg.role || (idx === 0 ? 'PRIMARY' : 'CONTINGENCY'),
                    endpointPath: intg.endpointPath || '',
                    queryParamName: intg.queryParamName || 'query',
                    extraParams: intg.extraParams || null,
                    unitCost: (intg.sourceKind || 'EXTERNAL_API') === 'EXTERNAL_API' ? Number(intg.unitCost || 0) : 0,
                    successCheckPath: intg.successCheckPath || null,
                    responseDataPath: intg.responseDataPath || null,
                    fieldMapping: intg.fieldMapping || null,
                    isActive: intg.isActive !== false,
                  })),
                },
              }
            : {}),
        },
        include: { integrations: { orderBy: [{ moduleOrder: 'asc' }, { priority: 'asc' }] }, category: true },
      });
    });

    return res.json({ success: true, product });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'código ou slug';
      return res.status(409).json({
        success: false,
        message: `Já existe um produto cadastrado com este ${fields}. Escolha um valor único.`,
      });
    }
    throw err;
  }
};

export const deleteProduct = async (req: AuthenticatedRequest, res: Response) => {
  await prisma.product.delete({ where: { id: req.params.id } });
  return res.json({ success: true, message: 'Produto removido com sucesso.' });
};

/**
 * PUT /api/admin/products/pricing-batch
 * Atualiza em lote preço de venda, preço de reuso compartilhado, custo da integração primária e status ativo/inativo.
 */
export const batchUpdatePricing = async (req: AuthenticatedRequest, res: Response) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Envie ao menos um produto para atualização.' });
  }

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      if (!item?.id) continue;
      await tx.product.update({
        where: { id: String(item.id) },
        data: {
          ...(item.salePrice !== undefined ? { salePrice: Number(item.salePrice) } : {}),
          ...(item.sharedReusePrice !== undefined ? { sharedReusePrice: Number(item.sharedReusePrice) } : {}),
          ...(item.isActive !== undefined ? { isActive: Boolean(item.isActive) } : {}),
        },
      });

      if (item.primaryCost !== undefined) {
        const primary = await tx.productIntegration.findFirst({
          where: { productId: String(item.id) },
          orderBy: { priority: 'asc' },
        });
        if (primary) {
          await tx.productIntegration.update({
            where: { id: primary.id },
            data: { unitCost: Number(item.primaryCost) },
          });
        }
      }
    }
  });

  return res.json({ success: true, message: `${items.length} produto(s) atualizado(s) com sucesso.` });
};

// ============================================================================
// CRUD DO MOTOR DE REGRAS CONFIGURÁVEIS
// ============================================================================

export const listRules = async (_req: AuthenticatedRequest, res: Response) => {
  const rules = await prisma.businessRule.findMany({
    orderBy: [{ scopeType: 'asc' }, { ruleKey: 'asc' }],
    include: {
      product: { select: { id: true, code: true, name: true } },
      company: { select: { id: true, razaoSocial: true } },
    },
  });
  return res.json({ success: true, schemas: RULE_SCHEMAS, rules });
};

export const createRule = async (req: AuthenticatedRequest, res: Response) => {
  const { ruleKey, name, description, scopeType, productId, companyId, isEnabled, config } = req.body || {};
  if (!ruleKey || !name) {
    return res.status(400).json({ success: false, message: 'Chave da regra e nome são obrigatórios.' });
  }

  const rule = await prisma.businessRule.create({
    data: {
      ruleKey: String(ruleKey).trim().toUpperCase(),
      name: String(name).trim(),
      description: description ? String(description).trim() : null,
      scopeType: scopeType || 'GLOBAL',
      productId: scopeType === 'PRODUCT' ? productId || null : null,
      companyId: scopeType === 'COMPANY' ? companyId || null : null,
      isEnabled: isEnabled !== false,
      config: config || {},
    },
  });
  ruleEngine.invalidateCache();
  return res.status(201).json({ success: true, rule });
};

export const updateRule = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { name, description, scopeType, productId, companyId, isEnabled, config } = req.body || {};

  const rule = await prisma.businessRule.update({
    where: { id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(description !== undefined ? { description: description ? String(description).trim() : null } : {}),
      ...(scopeType !== undefined ? { scopeType } : {}),
      ...(productId !== undefined ? { productId: productId || null } : {}),
      ...(companyId !== undefined ? { companyId: companyId || null } : {}),
      ...(isEnabled !== undefined ? { isEnabled: Boolean(isEnabled) } : {}),
      ...(config !== undefined ? { config } : {}),
    },
  });
  ruleEngine.invalidateCache();
  return res.json({ success: true, rule });
};

export const deleteRule = async (req: AuthenticatedRequest, res: Response) => {
  await prisma.businessRule.delete({ where: { id: req.params.id } });
  ruleEngine.invalidateCache();
  return res.json({ success: true, message: 'Regra removida com sucesso.' });
};
