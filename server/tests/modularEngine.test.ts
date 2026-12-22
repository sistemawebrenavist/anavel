import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptSecret, decryptSecret, buildSecretHint } from '../src/services/crypto.service';
import { assertSafeExternalUrl, isPrivateOrReservedIp } from '../src/services/ssrfGuard.service';
import { resolveRuleFromList } from '../src/services/ruleEngine.service';
import {
  extractDetectedFields,
  projectDisplayFields,
  sanitizeWhitelabel,
} from '../src/services/normalizer.service';
import { generatePlateVariations } from '../src/utils/plateUtils';
import { integrationExecutor } from '../src/services/integrationExecutor.service';

process.env.ANAVEL_SKIP_SSRF_DNS_FOR_TESTS = 'true';

test('Crypto AES-256-GCM: criptografa, descriptografa e mascara credenciais', () => {
  const plain = 'FB-2414-FE5E-D56B-F396';
  const encrypted = encryptSecret(plain);
  assert.notEqual(encrypted, plain);
  assert.equal(decryptSecret(encrypted), plain);
  assert.equal(buildSecretHint(plain), '****F396');
});

test('SSRF Guard: bloqueia localhost, loopback, metadados cloud e IPs privados', async () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

  await assert.rejects(() => assertSafeExternalUrl('http://localhost:3002/health'), /SSRF/);
  await assert.rejects(() => assertSafeExternalUrl('http://169.254.169.254/latest/meta-data'), /SSRF/);
  await assert.rejects(() => assertSafeExternalUrl('file:///etc/passwd'), /HTTP e HTTPS/);

  const okUrl = await assertSafeExternalUrl('https://api.fetchbrasil.pro');
  assert.equal(okUrl.hostname, 'api.fetchbrasil.pro');
});

test('Rule Engine: resolve heranca em cascata COMPANY > PRODUCT > GLOBAL', () => {
  const rules: any[] = [
    {
      ruleKey: 'SHARED_DATABASE_CACHE',
      scopeType: 'GLOBAL',
      productId: null,
      companyId: null,
      isEnabled: true,
      config: { ttlDays: 30, waiveChargeOnReuse: true },
    },
    {
      ruleKey: 'SHARED_DATABASE_CACHE',
      scopeType: 'PRODUCT',
      productId: 'prod-1',
      companyId: null,
      isEnabled: true,
      config: { ttlDays: 90 },
    },
    {
      ruleKey: 'SHARED_DATABASE_CACHE',
      scopeType: 'COMPANY',
      productId: null,
      companyId: 'comp-vip',
      isEnabled: false,
      config: { waiveChargeOnReuse: false },
    },
  ];

  const r1 = resolveRuleFromList(rules, 'SHARED_DATABASE_CACHE', { productId: 'prod-1', companyId: 'comp-normal' });
  assert.equal(r1.sourceScope, 'PRODUCT');
  assert.equal(r1.config.ttlDays, 90);
  assert.equal(r1.config.waiveChargeOnReuse, true);

  const r2 = resolveRuleFromList(rules, 'SHARED_DATABASE_CACHE', { productId: 'prod-1', companyId: 'comp-vip' });
  assert.equal(r2.sourceScope, 'COMPANY');
  assert.equal(r2.isEnabled, false);
  assert.equal(r2.config.waiveChargeOnReuse, false);
});

test('Whitelabel + Seletor Visual de Parametros: remove marcas terceiras e projeta apenas campos escolhidos', () => {
  const raw = {
    api_central: { success: true, token: 'FB-1111-2222-3333-4444' },
    fornecedor: 'FetchBrasil',
    veiculo: {
      placa: 'AZZ2H58',
      marca: 'TOYOTA',
      obs: 'Consultado em https://api.fetchbrasil.pro',
      campoVazio: null,
    },
  };

  const sanitized = sanitizeWhitelabel(raw, { stripNulls: true });
  assert.equal(sanitized.api_central, undefined);
  assert.equal(sanitized.fornecedor, undefined);
  assert.equal(sanitized.veiculo.campoVazio, undefined);
  assert.equal(sanitized.veiculo.obs.includes('fetchbrasil'), false);

  const detected = extractDetectedFields(sanitized);
  assert.ok(detected.some((f) => f.path === 'veiculo.placa'));

  const projected = projectDisplayFields(sanitized, {
    hideNulls: true,
    selectedFields: [
      { key: 'placa', sourcePath: 'veiculo.placa', label: 'Placa do Veículo', section: 'Identificação', order: 0 },
    ],
  });
  assert.deepEqual(Object.keys(projected.flat), ['placa']);
  assert.equal(projected.flat.placa, 'AZZ2H58');
  assert.equal(projected.sections[0].name, 'Identificação');
});

test('Placas Brasileiras: gera variacao Mercosul <-> Antiga', () => {
  const v1 = generatePlateVariations('AZZ2H58');
  assert.ok(v1.includes('AZZ2H58'));
  assert.ok(v1.includes('AZZ2758'));

  const v2 = generatePlateVariations('AZZ2758');
  assert.ok(v2.includes('AZZ2H58'));
});

test('Integration Executor: aciona contingencia quando primaria falha e atribui custo correto', async () => {
  const integrations: any[] = [
    {
      id: 'int-1',
      providerId: 'prov-1',
      priority: 1,
      role: 'PRIMARY',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: {},
      unitCost: 0.10,
      isActive: true,
      provider: {
        id: 'prov-1',
        baseUrl: 'https://api.exemplo-primaria.com',
        httpMethod: 'GET',
        authType: 'NONE',
        isActive: true,
        timeoutMs: 5000,
      },
    },
    {
      id: 'int-2',
      providerId: 'prov-2',
      priority: 2,
      role: 'CONTINGENCY',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: {},
      unitCost: 0.25,
      isActive: true,
      provider: {
        id: 'prov-2',
        baseUrl: 'https://api.exemplo-contingencia.com',
        httpMethod: 'GET',
        authType: 'NONE',
        isActive: true,
        timeoutMs: 5000,
      },
    },
  ];

  const result = await integrationExecutor.executeChain(integrations, 'AZZ2H58', {
    fetcher: async (cfg) => {
      if (cfg.url.includes('primaria')) {
        return { status: 200, data: { api_central: { success: false } } };
      }
      return { status: 200, data: { placa: 'AZZ2H58', status: 'OK' } };
    },
  });

  assert.equal(result.usedIntegration.id, 'int-2');
  assert.equal(result.providerCost, 0.25);
  assert.equal(result.attempts.length, 2);
  assert.equal(result.attempts[0].success, false);
  assert.equal(result.attempts[1].success, true);
});

test('Produto Composto: executa modulos sequencialmente, reaproveita Base Estadual excluindo numero_motor e distingue Nada Consta vs Indisponivel', async () => {
  const integrations: any[] = [
    // Módulo 1: Base Estadual (executado 1 única vez)
    {
      id: 'mod-est-1',
      moduleKey: 'base_estadual',
      moduleName: 'Base Estadual',
      moduleOrder: 1,
      sourceKind: 'EXTERNAL_API',
      priority: 1,
      providerId: 'prov-est',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: { api: 'estadual' },
      unitCost: 1.5,
      isActive: true,
      provider: { id: 'prov-est', baseUrl: 'https://api.estadual.example.com', httpMethod: 'GET', authType: 'NONE', isActive: true, timeoutMs: 5000 },
    },
    // Módulo 2: BIN Fábrica -> falha na API externa e cai no REUSE_MODULE excluindo numero_motor
    {
      id: 'mod-bin-1',
      moduleKey: 'bin_fabrica',
      moduleName: 'Dados Originais de Fábrica (BIN)',
      moduleOrder: 2,
      sourceKind: 'EXTERNAL_API',
      priority: 1,
      providerId: 'prov-bin',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: { api: 'placa_senatran' },
      unitCost: 0.1,
      isActive: true,
      provider: { id: 'prov-bin', baseUrl: 'https://api.bin.example.com', httpMethod: 'GET', authType: 'NONE', isActive: true, timeoutMs: 5000 },
    },
    {
      id: 'mod-bin-2',
      moduleKey: 'bin_fabrica',
      moduleName: 'Dados Originais de Fábrica (BIN)',
      moduleOrder: 2,
      sourceKind: 'REUSE_MODULE',
      reuseFromModuleKey: 'base_estadual',
      excludeFields: ['numero_motor', 'motor'],
      priority: 2,
      providerId: null,
      unitCost: 0,
      isActive: true,
      provider: null,
    },
    // Módulo 3: Roubo/Furto -> retorna Nada Consta na Etapa 1 (interrompe fallback!)
    {
      id: 'mod-rf-1',
      moduleKey: 'roubo_furto',
      moduleName: 'Histórico de Roubo e Furto (P10)',
      moduleOrder: 3,
      sourceKind: 'EXTERNAL_API',
      priority: 1,
      providerId: 'prov-rf',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: { api: 'ocorrencias_senatran' },
      unitCost: 0.1,
      isActive: true,
      provider: { id: 'prov-rf', baseUrl: 'https://api.rf.example.com', httpMethod: 'GET', authType: 'NONE', isActive: true, timeoutMs: 5000 },
    },
    {
      id: 'mod-rf-2',
      moduleKey: 'roubo_furto',
      moduleName: 'Histórico de Roubo e Furto (P10)',
      moduleOrder: 3,
      sourceKind: 'EXTERNAL_API',
      priority: 2,
      providerId: 'prov-rf-fallback',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: { api: 'fallback_caro' },
      unitCost: 1.2,
      isActive: true,
      provider: { id: 'prov-rf-fallback', baseUrl: 'https://api.rf-fallback.example.com', httpMethod: 'GET', authType: 'NONE', isActive: true, timeoutMs: 5000 },
    },
    // Módulo 4: Leilão -> todas as fontes falham -> UNAVAILABLE (nunca Nada Consta)
    {
      id: 'mod-lei-1',
      moduleKey: 'leilao',
      moduleName: 'Histórico de Leilão',
      moduleOrder: 4,
      sourceKind: 'EXTERNAL_API',
      priority: 1,
      providerId: 'prov-lei',
      endpointPath: '',
      queryParamName: 'query',
      extraParams: {},
      unitCost: 2.99,
      isActive: true,
      provider: { id: 'prov-lei', baseUrl: 'https://api.leilao.example.com', httpMethod: 'GET', authType: 'NONE', isActive: true, timeoutMs: 5000 },
    },
  ];

  const calledUrls: string[] = [];
  const res = await integrationExecutor.executeCompositeModules(integrations, 'ABC1D23', {
    fetcher: async (cfg) => {
      calledUrls.push(cfg.url);
      if (cfg.url.includes('estadual')) {
        return { status: 200, data: { marca: 'HONDA', chassi: '9BWZZZ', numero_motor: 'MOTOR123' } };
      }
      if (cfg.url.includes('bin')) {
        return { status: 503, data: { success: false } };
      }
      if (cfg.url.includes('api.rf.example.com')) {
        return { status: 200, data: { nada_consta: true, ocorrencias: [] } };
      }
      return { status: 503, data: { success: false } };
    },
  });

  // Base Estadual executada 1 única vez
  assert.equal(calledUrls.filter((u) => u.includes('estadual')).length, 1);
  // Fallback caro de roubo/furto NÃO foi chamado porque Nada Consta interrompeu a sequência!
  assert.equal(calledUrls.some((u) => u.includes('rf-fallback')), false);

  const modBin = res.modules.find((m) => m.moduleKey === 'bin_fabrica')!;
  assert.equal(modBin.status, 'FOUND');
  assert.equal(modBin.usedSourceKind, 'REUSE_MODULE');
  assert.equal(modBin.data.marca, 'HONDA');
  assert.equal(modBin.data.chassi, '9BWZZZ');
  assert.equal(modBin.data.numero_motor, undefined); // Regra obrigatória: numero_motor excluído!

  const modRf = res.modules.find((m) => m.moduleKey === 'roubo_furto')!;
  assert.equal(modRf.status, 'NOTHING_FOUND');

  const modLei = res.modules.find((m) => m.moduleKey === 'leilao')!;
  assert.equal(modLei.status, 'UNAVAILABLE');

  // Custo total = Estadual (1.50) + RF etapa 1 (0.10) = 1.60 (BIN e Leilão falharam/reaproveitaram = 0)
  assert.equal(res.totalProviderCost, 1.6);
});

test('Normalizer Arrays: projeta todos os itens de um array quando campos .0. sao selecionados', () => {
  const payload = {
    total: 4,
    data: [
      { placa: 'AXM5505', ano: 2019, segredo: 'ocultar' },
      { placa: 'EYM2J06', ano: 2021, segredo: 'ocultar' },
      { placa: 'FKC7I09', ano: 2022, segredo: 'ocultar' },
      { placa: 'FPP5102', ano: 2020, segredo: 'ocultar' },
    ],
  };

  const projected = projectDisplayFields(payload, {
    hideNulls: true,
    selectedFields: [
      { key: 'total', sourcePath: 'total', label: 'Total', section: 'Dados Gerais', order: 0 },
      { key: 'data_0_placa', sourcePath: 'data.0.placa', label: 'Placa', section: 'Veículos', order: 1 },
      { key: 'data_0_ano', sourcePath: 'data.0.ano', label: 'Ano', section: 'Veículos', order: 2 },
    ],
  });

  assert.equal(Array.isArray(projected.flat.data), true);
  assert.equal(projected.flat.data.length, 4);
  assert.equal(projected.flat.data[3].Placa, 'FPP5102');
  assert.equal(projected.flat.data[3].segredo, undefined);
});
