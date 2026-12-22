import axios from 'axios';
import https from 'https';
import { IntegrationProvider, ProductIntegration } from '@prisma/client';
import { decryptSecret } from './crypto.service';
import { assertSafeExternalUrl } from './ssrfGuard.service';
import { extractDetectedFields, getByPath, sanitizeWhitelabel } from './normalizer.service';
import { logger } from '../utils/logger';

export interface IntegrationWithProvider extends ProductIntegration {
  provider: IntegrationProvider;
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
          providerId: integration.providerId,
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
          providerId: integration.providerId,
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
}

export const integrationExecutor = new IntegrationExecutorService();
