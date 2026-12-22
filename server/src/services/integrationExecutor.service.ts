import axios from 'axios';
import https from 'https';
import { IntegrationProvider, ProductIntegration } from '@prisma/client';
import { decryptSecret } from './crypto.service';
import { assertSafeExternalUrl } from './ssrfGuard.service';
import { extractDetectedFields, getByPath, sanitizeWhitelabel } from './normalizer.service';
import { logger } from '../utils/logger';

export interface IntegrationWithProvider extends ProductIntegration {
  provider: IntegrationProvider | null;
}

export interface CompositeModuleResult {
  moduleKey: string;
  moduleName: string;
  moduleOrder: number;
  status: 'FOUND' | 'NOTHING_FOUND' | 'UNAVAILABLE';
  data: any;
  providerCost: number;
  usedIntegrationId: string | null;
  usedSourceKind: string;
  reusedFromSharedDb: boolean;
}

export interface CompositeExecutionResult {
  modules: CompositeModuleResult[];
  mergedData: Record<string, any>;
  totalProviderCost: number;
  usedIntegration: IntegrationWithProvider | null;
  attempts: ExecutionAttempt[];
}

export interface ExecutionAttempt {
  integrationId: string;
  providerId: string;
  priority: number;
  success: boolean;
  durationMs: number;
  error?: string;
}

export interface ExecutionResult {
  rawData: any;
  extractedData: any;
  usedIntegration: IntegrationWithProvider;
  providerCost: number;
  attempts: ExecutionAttempt[];
}

export type HttpFetcher = (config: {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  params: Record<string, any>;
  data?: any;
  timeout: number;
}) => Promise<{ status: number; data: any }>;

const externalHttpsAgent = new https.Agent({
  keepAlive: false,
  family: 4, // Força IPv4 para compatibilidade com WAF/Cloudflare das APIs externas
});

const defaultHttpFetcher: HttpFetcher = async (cfg) => {
  const res = await axios.request({
    url: cfg.url,
    method: cfg.method,
    httpsAgent: externalHttpsAgent,
    headers: {
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      ...cfg.headers,
    },
    params: cfg.method === 'GET' ? cfg.params : undefined,
    data: cfg.method === 'POST' ? cfg.data : undefined,
    timeout: cfg.timeout,
    validateStatus: () => true,
  });
  return { status: res.status, data: res.data };
};

export function buildProviderRequest(
  provider: Pick<
    IntegrationProvider,
    'baseUrl' | 'httpMethod' | 'authType' | 'authKeyName' | 'authSecretEncrypted' | 'defaultHeaders' | 'defaultParams' | 'timeoutMs'
  >,
  integration: Pick<ProductIntegration, 'endpointPath' | 'queryParamName' | 'extraParams'>,
  queryValue: string,
  plainSecretOverride?: string
): {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  params: Record<string, any>;
  data?: any;
  timeout: number;
} {
  const base = provider.baseUrl.replace(/\/+$/, '');
  const ep = (integration.endpointPath || '').trim();
  const url = ep
    ? ep.startsWith('http://') || ep.startsWith('https://')
      ? ep
      : `${base}/${ep.replace(/^\/+/, '')}`
    : `${base}/`;

  const secret =
    plainSecretOverride !== undefined
      ? plainSecretOverride
      : provider.authSecretEncrypted
      ? decryptSecret(provider.authSecretEncrypted)
      : '';

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((provider.defaultHeaders as Record<string, string>) || {}),
  };

  const normalizedQuery = String(queryValue ?? '').trim().toUpperCase();

  const mergedParams: Record<string, any> = {
    ...((provider.defaultParams as Record<string, any>) || {}),
    ...((integration.extraParams as Record<string, any>) || {}),
    [integration.queryParamName || 'query']: normalizedQuery,
  };

  if (secret) {
    if (provider.authType === 'QUERY_PARAM') {
      mergedParams[provider.authKeyName || 'token'] = secret;
    } else if (provider.authType === 'HEADER') {
      headers[provider.authKeyName || 'x-api-key'] = secret;
    } else if (provider.authType === 'BEARER') {
      headers.Authorization = `Bearer ${secret}`;
    }
  }

  const method = provider.httpMethod === 'POST' ? 'POST' : 'GET';
  return {
    url,
    method,
    headers,
    params: method === 'GET' ? mergedParams : {},
    data: method === 'POST' ? mergedParams : undefined,
    timeout: provider.timeoutMs || 90000,
  };
}

function isPayloadFailure(data: any, successCheckPath?: string | null, failOnSuccessFalse = true): boolean {
  if (data === null || data === undefined) return true;
  if (typeof data !== 'object') return false;

  if (successCheckPath && successCheckPath.trim()) {
    const val = getByPath(data, successCheckPath.trim());
    if (val === false || val === 'false' || val === 0) return true;
  }

  if (failOnSuccessFalse) {
    if (data.api_central?.success === false) return true;
    if (data.success === false || data.sucesso === false) return true;
  }

  return false;
}

export function omitExcludedFields(input: any, excludeFields: string[]): any {
  if (!excludeFields || excludeFields.length === 0 || input === null || input === undefined) {
    return input;
  }
  const normalized = new Set(excludeFields.map((f) => f.trim().toLowerCase()).filter(Boolean));
  if (normalized.size === 0) return input;

  const walk = (node: any): any => {
    if (Array.isArray(node)) return node.map(walk);
    if (node !== null && typeof node === 'object') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(node)) {
        if (normalized.has(k.toLowerCase())) continue;
        out[k] = walk(v);
      }
      return out;
    }
    return node;
  };
  return walk(input);
}

function isEmptyResultPayload(data: any): boolean {
  if (data === null || data === undefined) return true;
  if (Array.isArray(data)) return data.length === 0;
  if (typeof data !== 'object') return String(data).trim() === '';
  if (data.nada_consta === true || data.nadaConsta === true || data.sem_registros === true) return true;
  const meaningfulKeys = Object.keys(data).filter(
    (k) => !['success', 'sucesso', 'status', 'api_central', 'timestamp', 'message', 'mensagem'].includes(k)
  );
  if (meaningfulKeys.length === 0) return true;
  return meaningfulKeys.every((k) => {
    const v = data[k];
    if (v === null || v === undefined || v === '') return true;
    if (Array.isArray(v)) return v.length === 0;
    return false;
  });
}

export class IntegrationExecutorService {
  /**
   * Executa a cadeia ordenada de integrações (Primária -> Contingências 2..N).
   * Se todas falharem, lança erro padronizado com isProviderUnavailable=true (zero cobrança).
   */
  public async executeChain(
    integrations: IntegrationWithProvider[],
    queryValue: string,
    options?: { failOnSuccessFalse?: boolean; fetcher?: HttpFetcher }
  ): Promise<ExecutionResult> {
    const ordered = [...integrations]
      .filter((i) => i.isActive && i.provider?.isActive)
      .sort((a, b) => a.priority - b.priority);

    if (ordered.length === 0) {
      const err: any = new Error('Serviço temporariamente indisponível. Nenhuma integração ativa configurada.');
      err.isProviderUnavailable = true;
      err.statusCode = 503;
      throw err;
    }

    const fetcher = options?.fetcher || defaultHttpFetcher;
    const failOnSuccessFalse = options?.failOnSuccessFalse !== false;
    const attempts: ExecutionAttempt[] = [];

    for (const integration of ordered) {
      if (!integration.provider) continue;
      const started = Date.now();
      try {
        const reqCfg = buildProviderRequest(integration.provider, integration, queryValue);
        await assertSafeExternalUrl(reqCfg.url);

        const res = await fetcher(reqCfg);
        const durationMs = Date.now() - started;

        if (res.status < 200 || res.status >= 300) {
          throw new Error(`HTTP ${res.status}`);
        }

        if (isPayloadFailure(res.data, integration.successCheckPath, failOnSuccessFalse)) {
          throw new Error('Retorno sinalizou falha na origem');
        }

        const extractedData = integration.responseDataPath
          ? getByPath(res.data, integration.responseDataPath)
          : res.data;

        attempts.push({
          integrationId: integration.id,
          providerId: integration.providerId || '',
          priority: integration.priority,
          success: true,
          durationMs,
        });

        return {
          rawData: res.data,
          extractedData,
          usedIntegration: integration,
          providerCost: Number(integration.unitCost || 0),
          attempts,
        };
      } catch (err: any) {
        const durationMs = Date.now() - started;
        logger.warn(
          `[INTEGRATION EXECUTOR] Prioridade ${integration.priority} falhou (${durationMs}ms): ${err.message}`
        );
        attempts.push({
          integrationId: integration.id,
          providerId: integration.providerId || '',
          priority: integration.priority,
          success: false,
          durationMs,
          error: err.message,
        });
      }
    }

    // Erro 100% whitelabel para o cliente (sem nomes de fontes nem URLs)
    const finalErr: any = new Error(
      'Serviço temporariamente indisponível. Nenhuma cobrança foi efetuada; tente novamente em instantes.'
    );
    finalErr.isProviderUnavailable = true;
    finalErr.statusCode = 503;
    finalErr.attempts = attempts;
    throw finalErr;
  }

  /**
   * Probe para o Wizard de Produto (Admin): testa a fonte real e extrai automaticamente
   * a árvore de campos para o Seletor Visual de Parâmetros.
   */
  public async probeIntegration(params: {
    provider: IntegrationProvider;
    endpointPath?: string;
    queryParamName?: string;
    extraParams?: Record<string, any>;
    responseDataPath?: string;
    successCheckPath?: string;
    testQuery: string;
  }) {
    const started = Date.now();
    const reqCfg = buildProviderRequest(
      params.provider,
      {
        endpointPath: params.endpointPath || '',
        queryParamName: params.queryParamName || 'query',
        extraParams: params.extraParams || {},
      },
      params.testQuery
    );

    await assertSafeExternalUrl(reqCfg.url);

    // Monta URL mascarada para diagnóstico seguro no log e no painel do SuperAdmin
    const maskedParams = new URLSearchParams();
    for (const [k, v] of Object.entries(reqCfg.params || {})) {
      const isAuthKey =
        (params.provider.authKeyName && k.toLowerCase() === params.provider.authKeyName.toLowerCase()) ||
        ['token', 'apikey', 'api_key', 'key', 'chave', 'access_token'].includes(k.toLowerCase());
      maskedParams.set(k, isAuthKey ? '***' : String(v ?? ''));
    }
    const qs = maskedParams.toString();
    const requestedUrlMasked = qs ? `${reqCfg.url}${reqCfg.url.includes('?') ? '&' : '?'}${qs}` : reqCfg.url;

    const res = await defaultHttpFetcher(reqCfg);
    const durationMs = Date.now() - started;

    const extracted = params.responseDataPath ? getByPath(res.data, params.responseDataPath) : res.data;
    const isJsonObject = extracted !== null && typeof extracted === 'object';
    const sanitizedPreview = isJsonObject ? sanitizeWhitelabel(extracted, { stripNulls: false }) : null;
    const rawPreview = res.data !== null && typeof res.data === 'object' ? sanitizeWhitelabel(res.data, { stripNulls: false }) : null;
    const detectedFields = sanitizedPreview ? extractDetectedFields(sanitizedPreview) : [];
    const rawTextPreview = !isJsonObject && res.data ? String(res.data).slice(0, 400) : null;
    const probeSuccess =
      res.status >= 200 && res.status < 300 && !isPayloadFailure(res.data, params.successCheckPath, true);
    const apiErrorMessage =
      (res.data && typeof res.data === 'object'
        ? res.data.api_central?.message ||
          res.data.message ||
          res.data.mensagem ||
          (typeof res.data.error === 'string' ? res.data.error : null)
        : null) || null;

    if (probeSuccess) {
      logger.info(
        `[PROBE] provider=${params.provider.slug} method=${reqCfg.method} status=${res.status} durationMs=${durationMs} fields=${detectedFields.length} url=${requestedUrlMasked}`
      );
    } else {
      logger.warn(
        `[PROBE] provider=${params.provider.slug} method=${reqCfg.method} status=${res.status} durationMs=${durationMs} error=${apiErrorMessage || 'non-2xx'} url=${requestedUrlMasked}`
      );
    }

    return {
      httpStatus: res.status,
      durationMs,
      success: probeSuccess,
      requestedMethod: reqCfg.method,
      requestedUrlMasked,
      apiErrorMessage,
      detectedFields,
      samplePreview: sanitizedPreview,
      rawPreview,
      rawTextPreview,
    };
  }

  /**
   * Testa uma cadeia ordenada de integrações (Primária -> Contingências) no Wizard de Produto.
   * Retorna o primeiro sucesso (2xx + payload válido) ou o último erro junto com o resumo das tentativas.
   */
  public async probeChain(
    items: Array<{
      priority: number;
      provider: IntegrationProvider;
      endpointPath?: string;
      queryParamName?: string;
      extraParams?: Record<string, any>;
      responseDataPath?: string;
      successCheckPath?: string;
    }>,
    testQuery: string
  ) {
    const attemptsSummary: Array<{
      priority: number;
      providerName: string;
      httpStatus: number;
      durationMs: number;
      success: boolean;
      error?: string | null;
    }> = [];

    let lastResult: any = null;

    for (const item of items) {
      try {
        const res = await this.probeIntegration({
          provider: item.provider,
          endpointPath: item.endpointPath,
          queryParamName: item.queryParamName,
          extraParams: item.extraParams,
          responseDataPath: item.responseDataPath,
          successCheckPath: item.successCheckPath,
          testQuery,
        });
        attemptsSummary.push({
          priority: item.priority,
          providerName: item.provider.name,
          httpStatus: res.httpStatus,
          durationMs: res.durationMs,
          success: res.success,
          error: res.success ? null : res.apiErrorMessage || `HTTP ${res.httpStatus}`,
        });
        lastResult = { ...res, usedPriority: item.priority, usedProviderName: item.provider.name };
        if (res.success) {
          return { ...lastResult, attemptsSummary };
        }
      } catch (err: any) {
        attemptsSummary.push({
          priority: item.priority,
          providerName: item.provider.name,
          httpStatus: 0,
          durationMs: 0,
          success: false,
          error: err.message,
        });
      }
    }

    if (lastResult) {
      return { ...lastResult, attemptsSummary };
    }

    throw new Error(attemptsSummary[attemptsSummary.length - 1]?.error || 'Falha ao testar integrações.');
  }

  /**
   * Executa um Produto Composto dividido em Módulos (ex: Base Estadual, BIN, Roubo/Furto, Leilão, Débitos).
   * Regras garantidas:
   * - Execução estritamente sequencial dentro de cada módulo (nunca dispara fallbacks simultaneamente).
   * - Interrompe o módulo na primeira fonte com sucesso (inclusive Nada Consta).
   * - Suporta INTERNAL_DB (Base Interna ANAVEL), EXTERNAL_API e REUSE_MODULE (reaproveita outro módulo com excludeFields).
   * - Diferencia FOUND | NOTHING_FOUND | UNAVAILABLE (nunca exibe falha como Nada Consta).
   */
  public async executeCompositeModules(
    integrations: IntegrationWithProvider[],
    queryValue: string,
    options?: {
      failOnSuccessFalse?: boolean;
      fetcher?: HttpFetcher;
      internalLookup?: (moduleKey: string) => Promise<{ found: boolean; payload?: any }>;
      internalSave?: (moduleKey: string, payload: any, cost: number) => Promise<void>;
    }
  ): Promise<CompositeExecutionResult> {
    const active = integrations.filter((i) => i.isActive);
    const groupsMap = new Map<string, { moduleKey: string; moduleName: string; moduleOrder: number; steps: IntegrationWithProvider[] }>();

    for (const item of active) {
      const mKey = (item.moduleKey || 'default').trim();
      const existing = groupsMap.get(mKey);
      if (existing) {
        existing.steps.push(item);
      } else {
        groupsMap.set(mKey, {
          moduleKey: mKey,
          moduleName: item.moduleName || mKey,
          moduleOrder: Number(item.moduleOrder ?? 1),
          steps: [item],
        });
      }
    }

    const orderedGroups = [...groupsMap.values()].sort((a, b) => a.moduleOrder - b.moduleOrder);
    const fetcher = options?.fetcher || defaultHttpFetcher;
    const failOnSuccessFalse = options?.failOnSuccessFalse !== false;

    const moduleResultsByKey = new Map<string, CompositeModuleResult>();
    const modules: CompositeModuleResult[] = [];
    const mergedData: Record<string, any> = {};
    const attempts: ExecutionAttempt[] = [];
    let totalProviderCost = 0;
    let firstUsedIntegration: IntegrationWithProvider | null = null;

    for (const group of orderedGroups) {
      const orderedSteps = [...group.steps].sort((a, b) => a.priority - b.priority);
      let resolved: CompositeModuleResult | null = null;

      for (const step of orderedSteps) {
        const kind = (step.sourceKind || 'EXTERNAL_API').toUpperCase();
        const started = Date.now();

        if (kind === 'INTERNAL_DB') {
          if (options?.internalLookup) {
            try {
              const hit = await options.internalLookup(group.moduleKey);
              const durationMs = Date.now() - started;
              if (hit?.found && hit.payload !== undefined) {
                attempts.push({
                  integrationId: step.id,
                  providerId: 'INTERNAL_DB',
                  priority: step.priority,
                  success: true,
                  durationMs,
                });
                resolved = {
                  moduleKey: group.moduleKey,
                  moduleName: group.moduleName,
                  moduleOrder: group.moduleOrder,
                  status: isEmptyResultPayload(hit.payload) ? 'NOTHING_FOUND' : 'FOUND',
                  data: hit.payload,
                  providerCost: 0,
                  usedIntegrationId: step.id,
                  usedSourceKind: 'INTERNAL_DB',
                  reusedFromSharedDb: true,
                };
                break;
              }
              attempts.push({
                integrationId: step.id,
                providerId: 'INTERNAL_DB',
                priority: step.priority,
                success: false,
                durationMs,
                error: 'Sem registro válido na base interna',
              });
            } catch (err: any) {
              attempts.push({
                integrationId: step.id,
                providerId: 'INTERNAL_DB',
                priority: step.priority,
                success: false,
                durationMs: Date.now() - started,
                error: err.message,
              });
            }
          }
          continue;
        }

        if (kind === 'REUSE_MODULE') {
          const refKey = (step.reuseFromModuleKey || '').trim();
          const sourceMod = refKey ? moduleResultsByKey.get(refKey) : undefined;
          const durationMs = Date.now() - started;
          if (sourceMod && sourceMod.status !== 'UNAVAILABLE' && sourceMod.data !== null && sourceMod.data !== undefined) {
            const filtered = omitExcludedFields(sourceMod.data, step.excludeFields || []);
            attempts.push({
              integrationId: step.id,
              providerId: `REUSE_MODULE:${refKey}`,
              priority: step.priority,
              success: true,
              durationMs,
            });
            resolved = {
              moduleKey: group.moduleKey,
              moduleName: group.moduleName,
              moduleOrder: group.moduleOrder,
              status: isEmptyResultPayload(filtered) ? 'NOTHING_FOUND' : 'FOUND',
              data: filtered,
              providerCost: 0,
              usedIntegrationId: step.id,
              usedSourceKind: 'REUSE_MODULE',
              reusedFromSharedDb: false,
            };
            break;
          }
          attempts.push({
            integrationId: step.id,
            providerId: `REUSE_MODULE:${refKey || 'none'}`,
            priority: step.priority,
            success: false,
            durationMs,
            error: `Módulo de origem "${refKey}" indisponível para reaproveitamento`,
          });
          continue;
        }

        // EXTERNAL_API
        if (!step.provider || !step.provider.isActive) continue;
        try {
          const reqCfg = buildProviderRequest(step.provider, step, queryValue);
          await assertSafeExternalUrl(reqCfg.url);
          const res = await fetcher(reqCfg);
          const durationMs = Date.now() - started;

          if (res.status < 200 || res.status >= 300) {
            throw new Error(`HTTP ${res.status}`);
          }
          if (isPayloadFailure(res.data, step.successCheckPath, failOnSuccessFalse)) {
            throw new Error('Retorno sinalizou falha na origem');
          }

          const extracted = step.responseDataPath ? getByPath(res.data, step.responseDataPath) : res.data;
          const stepCost = Number(step.unitCost || 0);
          totalProviderCost += stepCost;
          if (!firstUsedIntegration) firstUsedIntegration = step;

          attempts.push({
            integrationId: step.id,
            providerId: step.providerId || '',
            priority: step.priority,
            success: true,
            durationMs,
          });

          if (options?.internalSave && extracted !== null && extracted !== undefined) {
            await options.internalSave(group.moduleKey, extracted, stepCost).catch(() => {});
          }

          resolved = {
            moduleKey: group.moduleKey,
            moduleName: group.moduleName,
            moduleOrder: group.moduleOrder,
            status: isEmptyResultPayload(extracted) ? 'NOTHING_FOUND' : 'FOUND',
            data: extracted,
            providerCost: stepCost,
            usedIntegrationId: step.id,
            usedSourceKind: 'EXTERNAL_API',
            reusedFromSharedDb: false,
          };
          break;
        } catch (err: any) {
          attempts.push({
            integrationId: step.id,
            providerId: step.providerId || '',
            priority: step.priority,
            success: false,
            durationMs: Date.now() - started,
            error: err.message,
          });
        }
      }

      if (!resolved) {
        resolved = {
          moduleKey: group.moduleKey,
          moduleName: group.moduleName,
          moduleOrder: group.moduleOrder,
          status: 'UNAVAILABLE',
          data: null,
          providerCost: 0,
          usedIntegrationId: null,
          usedSourceKind: 'NONE',
          reusedFromSharedDb: false,
        };
      }

      moduleResultsByKey.set(group.moduleKey, resolved);
      modules.push(resolved);
      if (resolved.data !== null && resolved.data !== undefined) {
        mergedData[group.moduleKey] = resolved.data;
      }
    }

    return {
      modules,
      mergedData,
      totalProviderCost: Math.round(totalProviderCost * 10000) / 10000,
      usedIntegration: firstUsedIntegration,
      attempts,
    };
  }
}

export const integrationExecutor = new IntegrationExecutorService();
