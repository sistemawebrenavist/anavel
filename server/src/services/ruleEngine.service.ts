import { prisma } from '../config/database';

/**
 * Chaves oficiais do Motor de Regras Configuráveis (Renacred + InfoSinistros -> ANAVEL).
 * Nenhuma regra é inserida automaticamente por seed; o Admin cria e ajusta via CRUD.
 * Quando uma regra não está cadastrada no banco, o motor aplica um comportamento seguro e neutro.
 */
export type BusinessRuleKey =
  | 'SHARED_DATABASE_CACHE'
  | 'SINGLE_FLIGHT_DEDUP'
  | 'PROVIDER_FAILURE_POLICY'
  | 'DATA_NORMALIZATION'
  | 'WHITELABEL_SANITIZATION'
  | 'ENRICHMENT_PIPELINE'
  | 'LGPD_MASKING'
  | 'BILLING_POLICY'
  | 'QUOTA_GOVERNANCE'
  | 'SUBSCRIPTION_LIFECYCLE'
  | 'REPORT_VERIFICATION'
  | 'EVENT_WEBHOOKS'
  | 'DATA_RETENTION'
  | 'EXTERNAL_SYNC';

export interface RuleSchemaDefinition {
  ruleKey: BusinessRuleKey;
  label: string;
  category: 'consultas' | 'dados' | 'financeiro' | 'operacao';
  description: string;
  fields: Array<{
    key: string;
    label: string;
    type: 'boolean' | 'number' | 'string' | 'string_array';
    placeholder?: string;
    helpText?: string;
  }>;
}

export const RULE_SCHEMAS: RuleSchemaDefinition[] = [
  {
    ruleKey: 'SHARED_DATABASE_CACHE',
    label: 'Banco de Dados Compartilhado (Reuso)',
    category: 'consultas',
    description: 'Controla consulta ao acervo compartilhado ANAVEL, validade, isenção de tarifa e fallback opcional em base externa.',
    fields: [
      { key: 'ttlDays', label: 'Validade no acervo (dias, 0 = permanente)', type: 'number', placeholder: '0' },
      { key: 'waiveChargeOnReuse', label: 'Isentar cobrança quando já existir no acervo', type: 'boolean' },
      { key: 'showOriginBanner', label: 'Exibir banner com Cidade/UF e data da consulta original', type: 'boolean' },
      { key: 'matchPlateVariations', label: 'Cruzar variações de placa (Mercosul ↔ Antiga)', type: 'boolean' },
      { key: 'fallbackToExternalDb', label: 'Consultar base externa secundária como fallback interno', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'SINGLE_FLIGHT_DEDUP',
    label: 'Deduplicação & Single-Flight',
    category: 'consultas',
    description: 'Evita chamadas duplicadas simultâneas à fonte externa usando lock Redis/RAM.',
    fields: [
      { key: 'dedupWindowSec', label: 'Janela de deduplicação curta (segundos)', type: 'number', placeholder: '10' },
      { key: 'lockTtlMs', label: 'TTL do lock distribuído (ms)', type: 'number', placeholder: '30000' },
      { key: 'redisPrefix', label: 'Prefixo de chaves Redis', type: 'string', placeholder: 'anavel' },
    ],
  },
  {
    ruleKey: 'PROVIDER_FAILURE_POLICY',
    label: 'Política de Falha de Provedor',
    category: 'consultas',
    description: 'Garante que falhas técnicas da fonte nunca gerem cobrança nem contaminem o cache.',
    fields: [
      { key: 'noChargeOnError', label: 'Não tarifar associado em caso de falha da fonte', type: 'boolean' },
      { key: 'noCacheOnError', label: 'Não salvar respostas de erro no acervo compartilhado', type: 'boolean' },
      { key: 'failOnSuccessFalse', label: 'Tratar payload com success=false como falha', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'DATA_NORMALIZATION',
    label: 'Normalização & Limpeza de Dados',
    category: 'dados',
    description: 'Remove campos nulos/vazios e códigos duplicados para manter o laudo limpo.',
    fields: [
      { key: 'stripNulls', label: 'Ocultar campos nulos, vazios ou "N/A"', type: 'boolean' },
      { key: 'deduplicateCodeDescription', label: 'Remover códigos numéricos quando houver descrição equivalente', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'WHITELABEL_SANITIZATION',
    label: 'Sanitização Whitelabel (Sigilo de Fontes)',
    category: 'dados',
    description: 'Remove termos, chaves técnicas e domínios de fornecedores terceiros dos retornos.',
    fields: [
      { key: 'blockedTerms', label: 'Termos/domínios adicionais a ocultar', type: 'string_array', placeholder: 'dominio1.com, termo2' },
      { key: 'blockedKeys', label: 'Chaves JSON técnicas a remover', type: 'string_array', placeholder: 'api_central, fornecedor, token' },
    ],
  },
  {
    ruleKey: 'ENRICHMENT_PIPELINE',
    label: 'Pipeline de Enriquecedores',
    category: 'dados',
    description: 'Ativa enriquecimentos automáticos sobre os dados retornados pela integração.',
    fields: [
      { key: 'enableFipe', label: 'Enriquecer com Tabela FIPE', type: 'boolean' },
      { key: 'enableCnpjClassification', label: 'Classificar CNPJ/CNAE (Locadora, Seguradora, Frota, Financeira)', type: 'boolean' },
      { key: 'enableDictionaries', label: 'Traduzir códigos (SUSEP, CBO/Mosaic, Órgãos Autuadores, CNH)', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'LGPD_MASKING',
    label: 'Mascaramento LGPD',
    category: 'dados',
    description: 'Ofusca parcialmente nomes e documentos de terceiros/segurados quando exigido.',
    fields: [
      { key: 'maskNames', label: 'Mascarar nomes de terceiros', type: 'boolean' },
      { key: 'maskDocuments', label: 'Mascarar CPF/CNPJ de terceiros', type: 'boolean' },
      { key: 'targetFields', label: 'Campos alvo para mascaramento', type: 'string_array', placeholder: 'segurado.nome, segurado.documento' },
    ],
  },
  {
    ruleKey: 'BILLING_POLICY',
    label: 'Política de Faturamento',
    category: 'financeiro',
    description: 'Regras de recarga mínima Pix, bloqueio por fatura vencida e modalidades.',
    fields: [
      { key: 'minCreditPurchase', label: 'Valor mínimo de recarga Pix (R$)', type: 'number', placeholder: 'Valor mínimo' },
      { key: 'presetAmounts', label: 'Atalhos sugeridos de recarga (R$, separados por vírgula)', type: 'string_array', placeholder: 'Ex: 50, 100, 250' },
      { key: 'blockOnOverdueInvoice', label: 'Bloquear consultas quando houver fatura OVERDUE', type: 'boolean' },
      { key: 'allowPostPaid', label: 'Permitir modalidade pós-paga', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'QUOTA_GOVERNANCE',
    label: 'Governança de Cotas & Alertas',
    category: 'financeiro',
    description: 'Controla alertas de consumo em 80%/100% e permissão de excedente no ciclo.',
    fields: [
      { key: 'alertAt80Percent', label: 'Gerar notificação ao atingir 80% da cota/limite', type: 'boolean' },
      { key: 'alertAt100Percent', label: 'Gerar notificação ao atingir 100% da cota/limite', type: 'boolean' },
      { key: 'allowOveruseDefault', label: 'Permitir excedente por padrão', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'SUBSCRIPTION_LIFECYCLE',
    label: 'Ciclo de Vida & Trial',
    category: 'financeiro',
    description: 'Define comportamento de contas Trial (ex: 3 dias apenas base interna) e avisos de vencimento.',
    fields: [
      { key: 'trialDays', label: 'Duração do Trial (dias)', type: 'number', placeholder: 'Dias' },
      { key: 'trialOfflineOnly', label: 'Restringir Trial apenas a consultas de Base Interna (Offline)', type: 'boolean' },
      { key: 'autoApproveCnaePrefixes', label: 'Prefixos CNAE com aprovação automática no cadastro', type: 'string_array', placeholder: 'Ex: 45111, 45129' },
      { key: 'warnBeforeExpiryDays', label: 'Avisar quantos dias antes de expirar', type: 'number', placeholder: 'Dias' },
    ],
  },
  {
    ruleKey: 'REPORT_VERIFICATION',
    label: 'Autenticidade de Laudo (Hash + QR Code)',
    category: 'operacao',
    description: 'Gera hash pericial ANV e token verificável por QR Code no PDF.',
    fields: [
      { key: 'enableQrCode', label: 'Incluir QR Code de validação no PDF', type: 'boolean' },
      { key: 'tokenValidityHours', label: 'Validade do link/token do laudo (horas)', type: 'number', placeholder: '168' },
    ],
  },
  {
    ruleKey: 'EVENT_WEBHOOKS',
    label: 'Webhooks de Eventos Operacionais',
    category: 'operacao',
    description: 'Notifica webhook externo (ex: n8n) em eventos de saldo baixo, fatura ou falha de provedor.',
    fields: [
      { key: 'webhookUrl', label: 'URL do Webhook', type: 'string', placeholder: 'https://...' },
      { key: 'notifyOnProviderError', label: 'Notificar em falha de provedor', type: 'boolean' },
      { key: 'notifyOnLowBalance', label: 'Notificar em saldo baixo', type: 'boolean' },
    ],
  },
  {
    ruleKey: 'DATA_RETENTION',
    label: 'Retenção & Expurgo de Dados',
    category: 'operacao',
    description: 'Define prazo de retenção de logs de API e limpeza de registros expirados.',
    fields: [
      { key: 'apiLogsRetentionDays', label: 'Retenção de logs de API (dias)', type: 'number', placeholder: '90' },
    ],
  },
  {
    ruleKey: 'EXTERNAL_SYNC',
    label: 'Sincronização Externa Opcional',
    category: 'operacao',
    description: 'Habilita replicação assíncrona de consultas veiculares para base externa configurada.',
    fields: [
      { key: 'syncToExternalDb', label: 'Sincronizar consultas concluídas com base externa configurada', type: 'boolean' },
    ],
  },
];

export interface ResolvedRule<T = Record<string, any>> {
  ruleKey: BusinessRuleKey;
  isEnabled: boolean;
  config: T;
  sourceScope: 'COMPANY' | 'PRODUCT' | 'GLOBAL' | 'UNCONFIGURED';
}

interface RuleRecordLike {
  ruleKey: string;
  scopeType: 'GLOBAL' | 'PRODUCT' | 'COMPANY';
  productId: string | null;
  companyId: string | null;
  isEnabled: boolean;
  config: any;
}

/**
 * Função pura de resolução em cascata (COMPANY > PRODUCT > GLOBAL) — fácil de testar unitariamente.
 */
export function resolveRuleFromList<T = Record<string, any>>(
  rules: RuleRecordLike[],
  ruleKey: BusinessRuleKey,
  context?: { productId?: string | null; companyId?: string | null }
): ResolvedRule<T> {
  const matching = rules.filter((r) => r.ruleKey === ruleKey);

  const companyRule = context?.companyId
    ? matching.find((r) => r.scopeType === 'COMPANY' && r.companyId === context.companyId)
    : undefined;
  const productRule = context?.productId
    ? matching.find((r) => r.scopeType === 'PRODUCT' && r.productId === context.productId)
    : undefined;
  const globalRule = matching.find((r) => r.scopeType === 'GLOBAL');

  // Mescla configs da base (GLOBAL) para o mais específico (PRODUCT -> COMPANY)
  const mergedConfig: Record<string, any> = {
    ...(globalRule?.config && typeof globalRule.config === 'object' ? globalRule.config : {}),
    ...(productRule?.config && typeof productRule.config === 'object' ? productRule.config : {}),
    ...(companyRule?.config && typeof companyRule.config === 'object' ? companyRule.config : {}),
  };

  if (companyRule) {
    return {
      ruleKey,
      isEnabled: companyRule.isEnabled,
      config: mergedConfig as T,
      sourceScope: 'COMPANY',
    };
  }
  if (productRule) {
    return {
      ruleKey,
      isEnabled: productRule.isEnabled,
      config: mergedConfig as T,
      sourceScope: 'PRODUCT',
    };
  }
  if (globalRule) {
    return {
      ruleKey,
      isEnabled: globalRule.isEnabled,
      config: mergedConfig as T,
      sourceScope: 'GLOBAL',
    };
  }

  return {
    ruleKey,
    isEnabled: false,
    config: {} as T,
    sourceScope: 'UNCONFIGURED',
  };
}

class RuleEngineService {
  private cache: { loadedAt: number; rules: RuleRecordLike[] } | null = null;
  private readonly CACHE_TTL_MS = 10_000;

  public invalidateCache(): void {
    this.cache = null;
  }

  private async loadRules(): Promise<RuleRecordLike[]> {
    const now = Date.now();
    if (this.cache && now - this.cache.loadedAt < this.CACHE_TTL_MS) {
      return this.cache.rules;
    }

    const rows = await prisma.businessRule.findMany({
      select: {
        ruleKey: true,
        scopeType: true,
        productId: true,
        companyId: true,
        isEnabled: true,
        config: true,
      },
    });

    this.cache = { loadedAt: now, rules: rows as RuleRecordLike[] };
    return this.cache.rules;
  }

  public async resolve<T = Record<string, any>>(
    ruleKey: BusinessRuleKey,
    context?: { productId?: string | null; companyId?: string | null }
  ): Promise<ResolvedRule<T>> {
    const rules = await this.loadRules();
    return resolveRuleFromList<T>(rules, ruleKey, context);
  }

  public async resolveMany(
    ruleKeys: BusinessRuleKey[],
    context?: { productId?: string | null; companyId?: string | null }
  ): Promise<Record<BusinessRuleKey, ResolvedRule>> {
    const rules = await this.loadRules();
    const out = {} as Record<BusinessRuleKey, ResolvedRule>;
    for (const key of ruleKeys) {
      out[key] = resolveRuleFromList(rules, key, context);
    }
    return out;
  }
}

export const ruleEngine = new RuleEngineService();
