import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Braces,
  CheckSquare,
  Edit2,
  FlaskConical,
  Layers,
  ListChecks,
  Loader2,
  Package,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';
import { parseApiExample } from '../../utils/apiExampleParser';
import { ApiIntegrationGuideModal } from '../../components/admin/ApiIntegrationGuideModal';
import { JsonTreeSelector, SelectedFieldItem } from '../../components/admin/JsonTreeSelector';

interface ExtraParamRow {
  key: string;
  value: string;
}

type SourceKind = 'EXTERNAL_API' | 'INTERNAL_DB' | 'REUSE_MODULE';

interface IntegrationDraft {
  moduleKey: string;
  moduleName: string;
  moduleOrder: number;
  sourceKind: SourceKind;
  reuseFromModuleKey: string;
  excludeFieldsText: string;
  providerId: string;
  priority: number;
  role: 'PRIMARY' | 'CONTINGENCY' | 'ENRICHMENT';
  endpointPath: string;
  queryParamName: string;
  extraParamsRows: ExtraParamRow[];
  unitCost: number;
  successCheckPath: string;
  responseDataPath: string;
  fieldMapping: Record<string, string>;
}

function makeEmptyIntegration(overrides: Partial<IntegrationDraft> = {}): IntegrationDraft {
  return {
    moduleKey: 'principal',
    moduleName: 'Módulo Principal',
    moduleOrder: 1,
    sourceKind: 'EXTERNAL_API',
    reuseFromModuleKey: '',
    excludeFieldsText: '',
    providerId: '',
    priority: 1,
    role: 'PRIMARY',
    endpointPath: '',
    queryParamName: '',
    extraParamsRows: [],
    unitCost: 0,
    successCheckPath: '',
    responseDataPath: '',
    fieldMapping: {},
    ...overrides,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function objectToRows(obj: any): ExtraParamRow[] {
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj).map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? value : JSON.stringify(value),
  }));
}

function rowsToObject(rows: ExtraParamRow[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const r of rows) {
    const k = r.key.trim();
    if (!k) continue;
    const raw = r.value.trim();
    if (raw === 'true') out[k] = true;
    else if (raw === 'false') out[k] = false;
    else if (raw !== '' && !Number.isNaN(Number(raw)) && /^-?\d+(\.\d+)?$/.test(raw)) out[k] = Number(raw);
    else out[k] = raw;
  }
  return out;
}

function getByPathLocal(obj: any, path: string): any {
  if (!obj || !path) return obj;
  return path.split('.').reduce((acc, part) => (acc != null ? acc[part] : undefined), obj);
}

export default function GerenciarProdutos() {
  const [products, setProducts] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  // Assistente de exemplo URL/cURL na Etapa 1
  const [exampleInput, setExampleInput] = useState('');

  // Etapa 1: Módulos & Integrações + Probe + Árvore JSON Formatada
  const [integrations, setIntegrations] = useState<IntegrationDraft[]>([makeEmptyIntegration()]);
  const [testQuery, setTestQuery] = useState('');
  const testQueryInputRef = useRef<HTMLInputElement | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeSample, setProbeSample] = useState<any>(null);
  const [probeRaw, setProbeRaw] = useState<any>(null);
  const [probeMeta, setProbeMeta] = useState<{
    httpStatus: number;
    durationMs: number;
    success: boolean;
    requestedMethod?: string;
    requestedUrlMasked?: string;
    apiErrorMessage?: string | null;
    rawTextPreview?: string | null;
    usedPriority?: number;
    attemptsSummary?: Array<{
      priority: number;
      providerName: string;
      httpStatus: number;
      durationMs: number;
      success: boolean;
      error?: string | null;
    }>;
  } | null>(null);
  const [showPasteJson, setShowPasteJson] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');

  // Modal rápido de criar Categoria sem sair do Wizard
  const [showQuickCatModal, setShowQuickCatModal] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatSlug, setQuickCatSlug] = useState('');
  const [quickCatDesc, setQuickCatDesc] = useState('');
  const [savingQuickCat, setSavingQuickCat] = useState(false);

  const [selectorTab, setSelectorTab] = useState<'tree' | 'selected'>('tree');
  const [selectedFields, setSelectedFields] = useState<SelectedFieldItem[]>([]);
  const [hideNulls, setHideNulls] = useState(true);

  // Etapa 2: Identidade & Preço (inicia vazio)
  const [code, setCode] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [inputType, setInputType] = useState('');
  const [executionMode, setExecutionMode] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [sharedReusePrice, setSharedReusePrice] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [isActive, setIsActive] = useState(true);

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      api.get('/api/admin/products'),
      api.get('/api/admin/providers'),
      api.get('/api/admin/categories'),
    ])
      .then(([pRes, provRes, catRes]) => {
        if (pRes.data?.success) setProducts(pRes.data.products || []);
        if (provRes.data?.success) setProviders(provRes.data.providers || []);
        if (catRes.data?.success) setCategories(catRes.data.categories || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Agrupa as integrações em Módulos ordenados por moduleOrder
  const modulesGrouped = useMemo(() => {
    const map = new Map<
      string,
      {
        moduleKey: string;
        moduleName: string;
        moduleOrder: number;
        items: Array<{ draft: IntegrationDraft; globalIdx: number }>;
      }
    >();
    integrations.forEach((draft, globalIdx) => {
      const mKey = draft.moduleKey || 'principal';
      const existing = map.get(mKey);
      if (existing) {
        existing.items.push({ draft, globalIdx });
      } else {
        map.set(mKey, {
          moduleKey: mKey,
          moduleName: draft.moduleName || 'Módulo Principal',
          moduleOrder: draft.moduleOrder || 1,
          items: [{ draft, globalIdx }],
        });
      }
    });
    return [...map.values()].sort((a, b) => a.moduleOrder - b.moduleOrder);
  }, [integrations]);

  const resetWizard = () => {
    setEditingId(null);
    setStep(1);
    setExampleInput('');
    setIntegrations([makeEmptyIntegration()]);
    setProbeSample(null);
    setProbeRaw(null);
    setProbeMeta(null);
    setSelectorTab('tree');
    setSelectedFields([]);
    setHideNulls(true);
    setCode('');
    setSlug('');
    setSlugManuallyEdited(false);
    setName('');
    setDescription('');
    setCategoryId('');
    setInputType('');
    setExecutionMode('');
    setSalePrice('');
    setSharedReusePrice('');
    setFeaturesText('');
    setIsActive(true);
    setTestQuery('');
  };

  const handleOpenNew = () => {
    resetWizard();
    setShowWizard(true);
    Promise.all([api.get('/api/admin/providers'), api.get('/api/admin/categories')]).then(
      ([provRes, catRes]) => {
        if (provRes.data?.success) setProviders(provRes.data.providers || []);
        if (catRes.data?.success) setCategories(catRes.data.categories || []);
      }
    );
  };

  const handleEdit = (p: any) => {
    setEditingId(p.id);
    setStep(1);
    setExampleInput('');
    setCode(p.code);
    setSlug(p.slug);
    setSlugManuallyEdited(true);
    setName(p.name);
    setDescription(p.description || '');
    setCategoryId(p.categoryId || '');
    setInputType(p.inputType || '');
    setExecutionMode(p.executionMode || '');
    setSalePrice(String(p.salePrice ?? 0));
    setSharedReusePrice(String(p.sharedReusePrice ?? 0));
    setFeaturesText((p.features || []).join('\n'));
    setIsActive(p.isActive !== false);
    setSelectedFields(p.displayConfig?.selectedFields || []);
    setHideNulls(p.displayConfig?.hideNulls !== false);
    setIntegrations(
      (p.integrations || []).length > 0
        ? p.integrations.map((i: any) =>
            makeEmptyIntegration({
              moduleKey: i.moduleKey || 'principal',
              moduleName: i.moduleName || 'Módulo Principal',
              moduleOrder: Number(i.moduleOrder ?? 1),
              sourceKind: (i.sourceKind || 'EXTERNAL_API') as SourceKind,
              reuseFromModuleKey: i.reuseFromModuleKey || '',
              excludeFieldsText: Array.isArray(i.excludeFields) ? i.excludeFields.join(', ') : '',
              providerId: i.providerId || '',
              priority: i.priority,
              role: i.role,
              endpointPath: i.endpointPath || '',
              queryParamName: i.queryParamName || '',
              extraParamsRows: objectToRows(i.extraParams),
              unitCost: Number(i.unitCost || 0),
              successCheckPath: i.successCheckPath || '',
              responseDataPath: i.responseDataPath || '',
              fieldMapping: i.fieldMapping || {},
            })
          )
        : [makeEmptyIntegration()]
    );
    setProbeSample(null);
    setProbeRaw(null);
    setProbeMeta(null);
    setShowWizard(true);
  };

  const handleAddModule = () => {
    const nextOrder = modulesGrouped.length + 1;
    const nextKey = `modulo_${nextOrder}`;
    setIntegrations((prev) => [
      ...prev,
      makeEmptyIntegration({
        moduleKey: nextKey,
        moduleName: `Módulo ${nextOrder}`,
        moduleOrder: nextOrder,
        priority: 1,
        role: 'PRIMARY',
      }),
    ]);
  };

  const handleRemoveModule = (moduleKey: string) => {
    if (modulesGrouped.length <= 1) return;
    setIntegrations((prev) => prev.filter((i) => (i.moduleKey || 'principal') !== moduleKey));
  };

  const handleUpdateModuleMeta = (oldKey: string, newName: string, newKey?: string) => {
    const cleanNewKey = newKey !== undefined ? slugify(newKey).replace(/-/g, '_') || oldKey : oldKey;
    setIntegrations((prev) =>
      prev.map((item) => {
        if ((item.moduleKey || 'principal') === oldKey) {
          return { ...item, moduleName: newName, moduleKey: cleanNewKey };
        }
        if (cleanNewKey !== oldKey && item.reuseFromModuleKey === oldKey) {
          return { ...item, reuseFromModuleKey: cleanNewKey };
        }
        return item;
      })
    );
  };

  const handleAddFallbackInModule = (mod: { moduleKey: string; moduleName: string; moduleOrder: number; items: any[] }) => {
    setIntegrations((prev) => [
      ...prev,
      makeEmptyIntegration({
        moduleKey: mod.moduleKey,
        moduleName: mod.moduleName,
        moduleOrder: mod.moduleOrder,
        priority: mod.items.length + 1,
        role: 'CONTINGENCY',
      }),
    ]);
  };

  const handleApplyExampleToIntegration = (raw?: string) => {
    const text = (raw ?? exampleInput).trim();
    if (!text) {
      toast.error('Cole uma URL ou comando cURL de exemplo primeiro.');
      return;
    }
    try {
      const parsed = parseApiExample(text);
      const matchedProvider = providers.find(
        (p) => p.baseUrl && p.baseUrl.replace(/\/+$/, '').toLowerCase() === parsed.baseUrl.toLowerCase()
      );

      setIntegrations((prev) =>
        prev.map((item, i) =>
          i === 0
            ? {
                ...item,
                sourceKind: 'EXTERNAL_API',
                providerId: matchedProvider ? matchedProvider.id : item.providerId,
                endpointPath: parsed.endpointPath,
                queryParamName: parsed.queryParamName || item.queryParamName,
                extraParamsRows: objectToRows(parsed.extraParams),
              }
            : item
        )
      );

      if (parsed.sampleQueryValue) {
        setTestQuery(parsed.sampleQueryValue.toUpperCase());
      }

      toast.success(
        `Integração preenchida automaticamente (${parsed.detectedSummary.join(' · ')})` +
          (matchedProvider ? ` · Provedor "${matchedProvider.name}" selecionado!` : '')
      );
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível interpretar este exemplo.');
    }
  };

  const handleProbe = async (options?: { singleIdx?: number; moduleKey?: string }) => {
    let workingIntegrations = [...integrations];
    let effectiveTestQuery = testQuery.trim();

    if ((!effectiveTestQuery || !workingIntegrations[0]?.providerId) && exampleInput.trim()) {
      try {
        const parsed = parseApiExample(exampleInput.trim());
        if (!effectiveTestQuery && parsed.sampleQueryValue) {
          effectiveTestQuery = parsed.sampleQueryValue.toUpperCase();
          setTestQuery(effectiveTestQuery);
        }
        if (!workingIntegrations[0]?.providerId && workingIntegrations[0]?.sourceKind === 'EXTERNAL_API') {
          const matched = providers.find(
            (p) => p.baseUrl && p.baseUrl.replace(/\/+$/, '').toLowerCase() === parsed.baseUrl.toLowerCase()
          );
          if (matched) {
            workingIntegrations[0] = { ...workingIntegrations[0], providerId: matched.id };
            setIntegrations(workingIntegrations);
          }
        }
      } catch {
        // Ignora erro de parse aqui e cai nas validações abaixo
      }
    }

    let targets: IntegrationDraft[] = [];
    if (options?.singleIdx !== undefined) {
      targets = [workingIntegrations[options.singleIdx]].filter(Boolean);
    } else if (options?.moduleKey) {
      targets = workingIntegrations.filter(
        (i) => (i.moduleKey || 'principal') === options.moduleKey && i.sourceKind === 'EXTERNAL_API' && i.providerId
      );
    } else {
      targets = workingIntegrations.filter((i) => i.sourceKind === 'EXTERNAL_API' && i.providerId);
    }

    if (targets.length === 0 || !targets[0]?.providerId) {
      toast.error('Selecione um Provedor de API Externa antes de testar.');
      return;
    }
    if (!effectiveTestQuery) {
      toast.error('Informe um Dado de Teste no campo ao lado (ex: placa, CPF ou CNPJ).');
      testQueryInputRef.current?.focus();
      return;
    }

    setProbing(true);
    try {
      const payload =
        options?.singleIdx !== undefined
          ? {
              providerId: targets[0].providerId,
              endpointPath: targets[0].endpointPath,
              queryParamName: targets[0].queryParamName || 'query',
              extraParams: rowsToObject(targets[0].extraParamsRows),
              responseDataPath: targets[0].responseDataPath,
              successCheckPath: targets[0].successCheckPath,
              testQuery: effectiveTestQuery.toUpperCase(),
            }
          : {
              testQuery: effectiveTestQuery.toUpperCase(),
              integrations: targets.map((item, idx) => ({
                priority: idx + 1,
                providerId: item.providerId,
                endpointPath: item.endpointPath,
                queryParamName: item.queryParamName || 'query',
                extraParams: rowsToObject(item.extraParamsRows),
                responseDataPath: item.responseDataPath,
                successCheckPath: item.successCheckPath,
              })),
            };

      const { data } = await api.post('/api/admin/products/probe', payload);
      if (data?.success && data.probe) {
        setProbeSample(data.probe.samplePreview);
        setProbeRaw(data.probe.rawPreview ?? data.probe.samplePreview);
        setProbeMeta({
          httpStatus: data.probe.httpStatus,
          durationMs: data.probe.durationMs,
          success: data.probe.success,
          requestedMethod: data.probe.requestedMethod,
          requestedUrlMasked: data.probe.requestedUrlMasked,
          apiErrorMessage: data.probe.apiErrorMessage || null,
          rawTextPreview: data.probe.rawTextPreview || null,
          usedPriority: data.probe.usedPriority,
          attemptsSummary: data.probe.attemptsSummary,
        });
        setSelectorTab('tree');
        if (data.probe.httpStatus >= 400 || !data.probe.success) {
          toast.error(
            data.probe.apiErrorMessage
              ? `HTTP ${data.probe.httpStatus}: ${data.probe.apiErrorMessage}`
              : `A API respondeu com HTTP ${data.probe.httpStatus} (${data.probe.durationMs}ms). Verifique os parâmetros ou adicione uma Contingência.`
          );
        } else {
          const via =
            data.probe.usedPriority && data.probe.usedPriority > 1
              ? ` via Fallback #${data.probe.usedPriority - 1}`
              : '';
          toast.success(
            `Retorno JSON carregado${via} (HTTP ${data.probe.httpStatus} em ${data.probe.durationMs}ms).`
          );
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao testar a API.');
    } finally {
      setProbing(false);
    }
  };

  const handleSelectRootPathFromTree = (rootPath: string) => {
    setIntegrations((prev) =>
      prev.map((item, i) => (i === 0 ? { ...item, responseDataPath: rootPath } : item))
    );
    if (probeRaw) {
      const sliced = getByPathLocal(probeRaw, rootPath);
      if (sliced && typeof sliced === 'object') {
        setProbeSample(sliced);
        setSelectedFields([]);
        toast.success(`Raiz dos dados definida para "${rootPath}". Agora selecione os campos dentro deste bloco.`);
        return;
      }
    }
    toast.success(`Caminho dos dados definido para "${rootPath}".`);
  };

  const handleCodeOrNameChange = (nextCode: string, nextName: string) => {
    if (!editingId && !slugManuallyEdited) {
      const combined = [nextCode, nextName].filter(Boolean).join(' ');
      setSlug(slugify(combined));
    }
  };

  // Detecção de duplicidade em tempo real (Código / Slug)
  const duplicateCodeProduct = useMemo(
    () => products.find((p) => p.id !== editingId && p.code?.toUpperCase() === code.trim().toUpperCase()),
    [products, editingId, code]
  );
  const duplicateSlugProduct = useMemo(
    () => products.find((p) => p.id !== editingId && p.slug?.toLowerCase() === slug.trim().toLowerCase()),
    [products, editingId, slug]
  );

  const handleSave = async () => {
    if (!code.trim() || !slug.trim() || !name.trim()) {
      toast.error('Preencha código, slug e nome do produto na Etapa 2.');
      return;
    }
    if (duplicateCodeProduct) {
      toast.error(`Já existe um produto com o código "${code.trim().toUpperCase()}". Escolha outro código.`);
      setStep(2);
      return;
    }
    if (duplicateSlugProduct) {
      toast.error(
        `Já existe um produto usando o slug "${slug.trim().toLowerCase()}" (${duplicateSlugProduct.code}). Escolha um slug único.`
      );
      setStep(2);
      return;
    }
    if (!inputType || !executionMode) {
      toast.error('Selecione o Tipo de Parâmetro e o Modo de Operação na Etapa 2.');
      setStep(2);
      return;
    }

    const parsedIntegrations: any[] = [];
    for (const mod of modulesGrouped) {
      mod.items.forEach(({ draft }, stepIdx) => {
        if (draft.sourceKind === 'EXTERNAL_API' && !draft.providerId) return;
        parsedIntegrations.push({
          moduleKey: mod.moduleKey,
          moduleName: mod.moduleName,
          moduleOrder: mod.moduleOrder,
          sourceKind: draft.sourceKind,
          reuseFromModuleKey: draft.sourceKind === 'REUSE_MODULE' ? draft.reuseFromModuleKey || null : null,
          excludeFields:
            draft.sourceKind === 'REUSE_MODULE'
              ? draft.excludeFieldsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          providerId: draft.sourceKind === 'EXTERNAL_API' ? draft.providerId : null,
          priority: stepIdx + 1,
          role: stepIdx === 0 ? 'PRIMARY' : 'CONTINGENCY',
          endpointPath: draft.endpointPath,
          queryParamName: draft.queryParamName || 'query',
          extraParams: rowsToObject(draft.extraParamsRows),
          unitCost: draft.sourceKind === 'EXTERNAL_API' ? Number(draft.unitCost || 0) : 0,
          successCheckPath: draft.successCheckPath || null,
          responseDataPath: draft.responseDataPath || null,
          fieldMapping: draft.fieldMapping || null,
          isActive: true,
        });
      });
    }

    const payload = {
      categoryId: categoryId || null,
      code: code.trim().toUpperCase(),
      slug: slugify(slug) || slug.trim().toLowerCase(),
      name: name.trim(),
      description: description.trim() || null,
      features: featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      inputType,
      executionMode,
      salePrice: Number(salePrice || 0),
      sharedReusePrice: Number(sharedReusePrice || 0),
      isActive,
      displayConfig: {
        selectedFields,
        hideNulls,
      },
      integrations: parsedIntegrations,
    };

    try {
      if (editingId) {
        await api.put(`/api/admin/products/${editingId}`, payload);
        toast.success('Produto atualizado com sucesso.');
      } else {
        await api.post('/api/admin/products', payload);
        toast.success('Produto criado e publicado automaticamente no portal e na API B2B.');
      }
      setShowWizard(false);
      loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar produto.');
    }
  };

  const handleCreateQuickCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCatName.trim() || !quickCatSlug.trim()) {
      toast.error('Informe o nome e o slug da categoria.');
      return;
    }
    setSavingQuickCat(true);
    try {
      const { data } = await api.post('/api/admin/categories', {
        name: quickCatName.trim(),
        slug: slugify(quickCatSlug),
        description: quickCatDesc.trim() || null,
      });
      if (data?.success && data.category) {
        setCategories((prev) => [...prev, data.category]);
        setCategoryId(data.category.id);
        setShowQuickCatModal(false);
        setQuickCatName('');
        setQuickCatSlug('');
        setQuickCatDesc('');
        toast.success(`Categoria "${data.category.name}" criada e selecionada.`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar categoria.');
    } finally {
      setSavingQuickCat(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/admin/products/${id}`);
    toast.success('Produto excluído.');
    loadAll();
  };

  // Cálculo de Custo & Margem somando todos os módulos (melhor cenário e pior fallback)
  const primaryCost = modulesGrouped.reduce((acc, mod) => {
    const first = mod.items[0]?.draft;
    return acc + (first && first.sourceKind === 'EXTERNAL_API' ? Number(first.unitCost || 0) : 0);
  }, 0);
  const maxCost = modulesGrouped.reduce((acc, mod) => {
    const modMax = mod.items.reduce(
      (m, { draft }) => Math.max(m, draft.sourceKind === 'EXTERNAL_API' ? Number(draft.unitCost || 0) : 0),
      0
    );
    return acc + modMax;
  }, 0);
  const saleNum = Number(salePrice || 0);
  const primaryMargin = saleNum - primaryCost;
  const worstMargin = saleNum - maxCost;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Package className="w-7 h-7 text-anavel-blue" />
            Produtos, Integrações & Custos
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monte produtos simples (1 API) ou produtos compostos (vários Módulos com fallbacks sequenciais, Base Interna ANAVEL e reaproveitamento entre módulos).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-anavel-blue/30 bg-anavel-blueSoft text-anavel-blue text-xs font-bold hover:bg-blue-100/70"
          >
            <BookOpen className="w-4 h-4" />
            Ver Guia (FetchBrasil / InfoSinistros)
          </button>
          <button
            type="button"
            onClick={handleOpenNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Adicionar Produto
          </button>
        </div>
      </div>

      {/* Wizard em 3 Etapas */}
      {showWizard && (
        <div className="bg-white border-2 border-anavel-blue/30 rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { n: 1, label: '1. Módulos, APIs & Árvore JSON' },
                { n: 2, label: '2. Nome, API B2B & Margem' },
                { n: 3, label: '3. Revisão & Publicação' },
              ].map((s) => (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => setStep(s.n as 1 | 2 | 3)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    step === s.n
                      ? 'bg-anavel-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowWizard(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Fechar
            </button>
          </div>

          {/* ETAPA 1: ASSISTENTE + MÓDULOS COMPOSTOS + PROBE + ÁRVORE JSON */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Assistente Sem Código: Colar URL ou cURL */}
              <div className="p-4 rounded-2xl bg-anavel-blueSoft/60 border border-blue-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-anavel-blueDark">
                    Preenchimento Automático (Cole uma URL ou cURL de exemplo desta consulta)
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowGuide(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-anavel-blue hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Abrir documentação de exemplo
                  </button>
                </div>
                <div className="flex flex-col md:flex-row gap-2">
                  <input
                    type="text"
                    value={exampleInput}
                    onChange={(e) => setExampleInput(e.target.value)}
                    placeholder="Cole aqui a URL completa ou cURL de exemplo (ex: https://.../?token=...&api=...&placa=ABC1D23)"
                    className="flex-1 px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-mono focus:border-anavel-blue outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyExampleToIntegration()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold shrink-0"
                  >
                    Preencher Automaticamente
                  </button>
                </div>
              </div>

              {/* MÓDULOS DO PRODUTO (1 módulo para produto simples, ou N módulos para Produto Composto) */}
              <div className="space-y-4">
                {modulesGrouped.map((mod, mIdx) => (
                  <div
                    key={mod.moduleKey}
                    className="rounded-2xl border-2 border-slate-200 bg-white overflow-hidden"
                  >
                    {/* Cabeçalho do Módulo */}
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 flex-1">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-blue text-white text-[11px] font-bold">
                          <Layers className="w-3.5 h-3.5" />
                          Módulo {mIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={mod.moduleName}
                          onChange={(e) => handleUpdateModuleMeta(mod.moduleKey, e.target.value)}
                          placeholder="Nome do Módulo (ex: Dados de Fábrica - BIN)"
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 min-w-[220px] flex-1 max-w-sm"
                        />
                        <input
                          type="text"
                          value={mod.moduleKey}
                          onChange={(e) => handleUpdateModuleMeta(mod.moduleKey, mod.moduleName, e.target.value)}
                          placeholder="chave_modulo"
                          title="Identificador técnico do módulo (usado para reaproveitamento entre módulos)"
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px] font-mono text-slate-600 w-36"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={probing}
                          onClick={() => handleProbe({ moduleKey: mod.moduleKey })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-anavel-blue/30 text-anavel-blue text-[11px] font-bold hover:bg-anavel-blueSoft disabled:opacity-50"
                        >
                          <FlaskConical className="w-3 h-3" />
                          Testar este Módulo
                        </button>
                        {modulesGrouped.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveModule(mod.moduleKey)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                            title="Remover módulo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Etapas sequenciais dentro do Módulo (Etapa 1 -> Fallback 1 -> Fallback 2...) */}
                    <div className="p-4 space-y-3">
                      {mod.items.map(({ draft: intg, globalIdx }, stepIdx) => (
                        <div
                          key={globalIdx}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="text-xs font-extrabold text-anavel-blueDark">
                                {stepIdx === 0
                                  ? 'Etapa 1 — Fonte Principal'
                                  : `Fallback ${stepIdx} (Prioridade ${stepIdx + 1})`}
                              </span>
                              <select
                                value={intg.sourceKind}
                                onChange={(e) =>
                                  setIntegrations((prev) =>
                                    prev.map((item, i) =>
                                      i === globalIdx
                                        ? { ...item, sourceKind: e.target.value as SourceKind }
                                        : item
                                    )
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-700"
                              >
                                <option value="EXTERNAL_API">API Externa</option>
                                <option value="INTERNAL_DB">Base Interna ANAVEL (R$ 0,00)</option>
                                {modulesGrouped.length > 1 && (
                                  <option value="REUSE_MODULE">Reaproveitar outro Módulo desta Consulta</option>
                                )}
                              </select>
                            </div>

                            <div className="flex items-center gap-2">
                              {intg.sourceKind === 'EXTERNAL_API' && (
                                <button
                                  type="button"
                                  disabled={probing}
                                  onClick={() => handleProbe({ singleIdx: globalIdx })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-anavel-blue/30 text-anavel-blue text-[11px] font-bold hover:bg-anavel-blueSoft disabled:opacity-50"
                                >
                                  <FlaskConical className="w-3 h-3" />
                                  Testar esta fonte
                                </button>
                              )}
                              {mod.items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntegrations((prev) => prev.filter((_, i) => i !== globalIdx))
                                  }
                                  className="text-xs text-red-600 hover:underline"
                                >
                                  Remover
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Caso 1: Base Interna ANAVEL */}
                          {intg.sourceKind === 'INTERNAL_DB' && (
                            <div className="p-3 rounded-xl bg-anavel-greenSoft/70 border border-green-200 text-xs text-anavel-green font-medium">
                              Pesquisa automaticamente o acervo interno compartilhado da ANAVEL para este módulo
                              usando a placa/documento normalizado (custo <strong>R$ 0,00</strong>). Se não houver
                              registro válido, avança automaticamente para o próximo fallback.
                            </div>
                          )}

                          {/* Caso 2: Reaproveitar outro Módulo desta Consulta */}
                          {intg.sourceKind === 'REUSE_MODULE' && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Reaproveitar dados de qual Módulo? *
                                </label>
                                <select
                                  value={intg.reuseFromModuleKey}
                                  onChange={(e) =>
                                    setIntegrations((prev) =>
                                      prev.map((item, i) =>
                                        i === globalIdx ? { ...item, reuseFromModuleKey: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                                >
                                  <option value="">Selecione o módulo de origem...</option>
                                  {modulesGrouped
                                    .filter((other) => other.moduleKey !== mod.moduleKey)
                                    .map((other) => (
                                      <option key={other.moduleKey} value={other.moduleKey}>
                                        {other.moduleName} ({other.moduleKey})
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Campos proibidos / a excluir (separados por vírgula)
                                </label>
                                <input
                                  type="text"
                                  value={intg.excludeFieldsText}
                                  onChange={(e) =>
                                    setIntegrations((prev) =>
                                      prev.map((item, i) =>
                                        i === globalIdx ? { ...item, excludeFieldsText: e.target.value } : item
                                      )
                                    )
                                  }
                                  placeholder="Ex: numero_motor, motor"
                                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                />
                              </div>
                            </div>
                          )}

                          {/* Caso 3: API Externa */}
                          {intg.sourceKind === 'EXTERNAL_API' && (
                            <>
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Provedor *
                                  </label>
                                  <select
                                    value={intg.providerId}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, providerId: e.target.value } : item
                                        )
                                      )
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                                  >
                                    <option value="">Selecione um provedor...</option>
                                    {providers.map((prov) => (
                                      <option key={prov.id} value={prov.id}>
                                        {prov.name} ({prov.httpMethod})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Endpoint / Path
                                  </label>
                                  <input
                                    type="text"
                                    value={intg.endpointPath}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, endpointPath: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Ex: /v1/consulta ou vazio"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Nome do Campo da Busca
                                  </label>
                                  <input
                                    type="text"
                                    value={intg.queryParamName}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, queryParamName: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Ex: placa, cpf ou query"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Custo Unitário (R$)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={intg.unitCost}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, unitCost: Number(e.target.value) } : item
                                        )
                                      )
                                    }
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                  />
                                </div>
                              </div>

                              {/* Editor Visual Chave -> Valor para Parâmetros Extras */}
                              <div className="space-y-2 pt-1">
                                <div className="flex items-center justify-between">
                                  <label className="text-[11px] font-semibold text-slate-600">
                                    Parâmetros Extras da Consulta (opcional — ex: chave{' '}
                                    <code className="font-mono">api</code>)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx
                                            ? {
                                                ...item,
                                                extraParamsRows: [...item.extraParamsRows, { key: '', value: '' }],
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-anavel-blue hover:underline"
                                  >
                                    <Plus className="w-3 h-3" /> Adicionar parâmetro
                                  </button>
                                </div>

                                {intg.extraParamsRows.length > 0 && (
                                  <div className="space-y-1.5">
                                    {intg.extraParamsRows.map((row, rIdx) => (
                                      <div key={rIdx} className="flex items-center gap-2">
                                        <input
                                          type="text"
                                          value={row.key}
                                          onChange={(e) =>
                                            setIntegrations((prev) =>
                                              prev.map((item, i) =>
                                                i === globalIdx
                                                  ? {
                                                      ...item,
                                                      extraParamsRows: item.extraParamsRows.map((r, ri) =>
                                                        ri === rIdx ? { ...r, key: e.target.value } : r
                                                      ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                          placeholder="Nome (ex: api)"
                                          className="w-44 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                        />
                                        <span className="text-slate-400 text-xs">=</span>
                                        <input
                                          type="text"
                                          value={row.value}
                                          onChange={(e) =>
                                            setIntegrations((prev) =>
                                              prev.map((item, i) =>
                                                i === globalIdx
                                                  ? {
                                                      ...item,
                                                      extraParamsRows: item.extraParamsRows.map((r, ri) =>
                                                        ri === rIdx ? { ...r, value: e.target.value } : r
                                                      ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                          placeholder="Valor"
                                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setIntegrations((prev) =>
                                              prev.map((item, i) =>
                                                i === globalIdx
                                                  ? {
                                                      ...item,
                                                      extraParamsRows: item.extraParamsRows.filter(
                                                        (_, ri) => ri !== rIdx
                                                      ),
                                                    }
                                                  : item
                                              )
                                            )
                                          }
                                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                                          aria-label="Remover parâmetro"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Campos avançados opcionais */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Bloco Raiz dos Dados (opcional)
                                  </label>
                                  <input
                                    type="text"
                                    value={intg.responseDataPath}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, responseDataPath: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Vazio para usar o JSON completo"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Caminho de Validação de Sucesso (opcional)
                                  </label>
                                  <input
                                    type="text"
                                    value={intg.successCheckPath}
                                    onChange={(e) =>
                                      setIntegrations((prev) =>
                                        prev.map((item, i) =>
                                          i === globalIdx ? { ...item, successCheckPath: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Ex: success ou api_central.success"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                                  />
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleAddFallbackInModule(mod)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-anavel-blue/60 text-anavel-blue text-xs font-bold hover:bg-anavel-blueSoft"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Adicionar Fallback neste Módulo
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Barra Inferior da Etapa 1: Adicionar Novo Módulo + Teste */}
              <div className="flex flex-wrap items-end justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <button
                  type="button"
                  onClick={handleAddModule}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-greenSoft border border-green-300 text-anavel-green text-xs font-extrabold hover:bg-green-100"
                >
                  <Layers className="w-4 h-4" />
                  + Adicionar Módulo (Produto Composto)
                </button>

                {/* Probe: Testar API e Carregar JSON Formatado */}
                <div className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label
                      htmlFor="probe-test-query"
                      className="block text-[11px] font-bold text-anavel-blueDark mb-1"
                    >
                      Dado de Teste (Placa / CPF / CNPJ) *
                    </label>
                    <input
                      id="probe-test-query"
                      ref={testQueryInputRef}
                      type="text"
                      value={testQuery}
                      onChange={(e) => setTestQuery(e.target.value.toUpperCase())}
                      placeholder="Ex: ABC1D23 ou 15572755000138"
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono uppercase w-64 focus:border-anavel-blue focus:ring-2 focus:ring-anavel-blue/15 outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPasteJson((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                  >
                    <Braces className="w-3.5 h-3.5" />
                    Colar JSON de Exemplo
                  </button>
                  <button
                    type="button"
                    disabled={probing}
                    onClick={() => handleProbe()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold disabled:opacity-50"
                  >
                    {probing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FlaskConical className="w-3.5 h-3.5" />
                    )}
                    Testar e Carregar JSON
                  </button>
                </div>
              </div>

              {showPasteJson && (
                <div className="p-4 rounded-2xl bg-white border border-anavel-blue/30 space-y-2.5">
                  <p className="text-xs font-bold text-anavel-blueDark">
                    Colar JSON de exemplo manualmente (carrega na árvore sem gastar consulta paga)
                  </p>
                  <textarea
                    rows={5}
                    value={pasteJsonText}
                    onChange={(e) => setPasteJsonText(e.target.value)}
                    placeholder='Cole aqui o JSON de exemplo da documentação, ex: {"veiculo": {"marca": "...", "modelo": "..."}}'
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPasteJson(false)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(pasteJsonText);
                          if (!parsed || typeof parsed !== 'object') {
                            toast.error('Cole um objeto JSON válido.');
                            return;
                          }
                          setProbeSample(parsed);
                          setProbeRaw(parsed);
                          setProbeMeta({ httpStatus: 200, durationMs: 0, success: true });
                          setSelectorTab('tree');
                          setShowPasteJson(false);
                          toast.success('JSON de exemplo carregado na árvore.');
                        } catch {
                          toast.error('JSON inválido. Verifique as chaves e aspas.');
                        }
                      }}
                      className="px-4 py-1.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
                    >
                      Carregar na Árvore
                    </button>
                  </div>
                </div>
              )}

              {/* SELETOR INTERATIVO EM ÁRVORE JSON FORMATADA + RESUMO DOS CAMPOS SELECIONADOS */}
              {(probeSample !== null || probeMeta !== null || selectedFields.length > 0) && (
                <div
                  className={`border rounded-2xl p-4 space-y-4 ${
                    probeMeta && !probeMeta.success
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-green-200 bg-anavel-greenSoft/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3
                        className={`text-xs font-extrabold flex items-center gap-1.5 ${
                          probeMeta && !probeMeta.success ? 'text-red-700' : 'text-anavel-blueDark'
                        }`}
                      >
                        <CheckSquare
                          className={`w-4 h-4 ${
                            probeMeta && !probeMeta.success ? 'text-red-600' : 'text-anavel-green'
                          }`}
                        />
                        {probeMeta && !probeMeta.success
                          ? `A API externa retornou erro (HTTP ${probeMeta.httpStatus})`
                          : `Resultado da API — Selecione o que exibir no Laudo (${selectedFields.length} campo(s))`}
                      </h3>
                      {probeMeta && !probeMeta.success && (
                        <p className="text-[11px] text-red-700/90 mt-0.5">
                          Esta resposta veio da <strong>API externa consultada</strong> (não é erro do ANAVEL).
                          Adicione um Fallback no módulo, ajuste os parâmetros ou cole um JSON de exemplo.
                        </p>
                      )}
                      {probeMeta && (
                        <div className="space-y-1 mt-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`px-2 py-0.5 rounded-full font-mono font-bold ${
                                probeMeta.success
                                  ? 'bg-anavel-green text-white'
                                  : 'bg-red-600 text-white'
                              }`}
                            >
                              HTTP {probeMeta.httpStatus}
                            </span>
                            <span className="text-slate-600">
                              Tempo: <strong className="font-mono">{probeMeta.durationMs}ms</strong>
                            </span>
                            {probeMeta.requestedUrlMasked && (
                              <span className="font-mono text-slate-500 break-all">
                                {probeMeta.requestedMethod || 'GET'} {probeMeta.requestedUrlMasked}
                              </span>
                            )}
                          </div>
                          {probeMeta.attemptsSummary && probeMeta.attemptsSummary.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {probeMeta.attemptsSummary.map((att, idx) => (
                                <span
                                  key={idx}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${
                                    att.success
                                      ? 'bg-anavel-greenSoft border-green-300 text-anavel-green'
                                      : 'bg-red-50 border-red-200 text-red-700'
                                  }`}
                                >
                                  Prioridade {att.priority} ({att.providerName}): HTTP {att.httpStatus || 'ERR'} (
                                  {att.durationMs}ms)
                                </span>
                              ))}
                            </div>
                          )}
                          {probeMeta.apiErrorMessage && (
                            <p className="text-xs font-semibold text-red-700 bg-red-100/70 border border-red-200 rounded-xl px-3 py-1.5">
                              Retorno da API: {probeMeta.apiErrorMessage}
                            </p>
                          )}
                          {probeMeta.rawTextPreview && (
                            <pre className="text-[11px] font-mono text-slate-700 bg-white border border-red-200 rounded-xl p-2.5 overflow-x-auto">
                              {probeMeta.rawTextPreview}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>

                    {(!probeMeta || probeMeta.success) && (
                      <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setSelectorTab('tree')}
                          disabled={probeSample === null}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-40 ${
                            selectorTab === 'tree'
                              ? 'bg-anavel-blue text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Braces className="w-3.5 h-3.5" />
                          JSON Formatado
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectorTab('selected')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            selectorTab === 'selected'
                              ? 'bg-anavel-green text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <ListChecks className="w-3.5 h-3.5" />
                          Campos do Laudo ({selectedFields.length})
                        </button>
                      </div>
                    )}
                  </div>

                  {probeMeta && !probeMeta.success ? (
                    <div className="space-y-3">
                      {probeSample && (
                        <pre className="max-h-56 overflow-auto bg-white border border-red-200 rounded-xl p-3 text-[11px] font-mono text-slate-700">
                          {JSON.stringify(probeSample, null, 2)}
                        </pre>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddFallbackInModule(modulesGrouped[0])}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar Fallback no Módulo 1
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPasteJson(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                        >
                          <Braces className="w-3.5 h-3.5" />
                          Colar JSON de Exemplo
                        </button>
                      </div>
                    </div>
                  ) : selectorTab === 'tree' && probeSample !== null ? (
                    <JsonTreeSelector
                      data={probeSample}
                      selectedFields={selectedFields}
                      onChangeSelected={setSelectedFields}
                      onSelectRootPath={handleSelectRootPathFromTree}
                    />
                  ) : (
                    <div className="max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                      {selectedFields.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500">
                          Nenhum campo selecionado manualmente. Se deixar vazio, o sistema exibirá todos os campos preenchidos automaticamente.
                        </p>
                      ) : (
                        selectedFields.map((field) => (
                          <div key={field.sourcePath} className="p-3 flex flex-wrap items-center gap-3 text-xs">
                            <div className="min-w-[170px] flex-1">
                              <p className="font-mono text-[11px] font-bold text-slate-800">{field.sourcePath}</p>
                            </div>
                            <input
                              type="text"
                              value={field.label}
                              onChange={(e) =>
                                setSelectedFields((prev) =>
                                  prev.map((s) =>
                                    s.sourcePath === field.sourcePath ? { ...s, label: e.target.value } : s
                                  )
                                )
                              }
                              placeholder="Rótulo exibido"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-44"
                            />
                            <input
                              type="text"
                              value={field.section}
                              onChange={(e) =>
                                setSelectedFields((prev) =>
                                  prev.map((s) =>
                                    s.sourcePath === field.sourcePath ? { ...s, section: e.target.value } : s
                                  )
                                )
                              }
                              placeholder="Seção"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-36"
                            />
                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                              <input
                                type="checkbox"
                                checked={field.showInWeb}
                                onChange={(e) =>
                                  setSelectedFields((prev) =>
                                    prev.map((s) =>
                                      s.sourcePath === field.sourcePath
                                        ? { ...s, showInWeb: e.target.checked }
                                        : s
                                    )
                                  )
                                }
                                className="accent-anavel-blue"
                              />
                              Web
                            </label>
                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                              <input
                                type="checkbox"
                                checked={field.showInApi}
                                onChange={(e) =>
                                  setSelectedFields((prev) =>
                                    prev.map((s) =>
                                      s.sourcePath === field.sourcePath
                                        ? { ...s, showInApi: e.target.checked }
                                        : s
                                    )
                                  )
                                }
                                className="accent-anavel-green"
                              />
                              API
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedFields((prev) =>
                                  prev.filter((s) => s.sourcePath !== field.sourcePath)
                                )
                              }
                              className="p-1 rounded-lg text-red-500 hover:bg-red-50"
                              aria-label="Remover campo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                >
                  Próximo: Nome & Preço <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 2: IDENTIDADE, API B2B & MARGEM */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Código do Produto *</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      setCode(v);
                      handleCodeOrNameChange(v, name);
                    }}
                    placeholder="Ex: AN2"
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                      duplicateCodeProduct ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                    required
                  />
                  {duplicateCodeProduct && (
                    <p className="text-[11px] text-red-600 font-semibold mt-1">
                      Já existe um produto com o código {duplicateCodeProduct.code}.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug único (rota API B2B) *
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="gerado-automaticamente"
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${
                      duplicateSlugProduct ? 'border-red-500 bg-red-50/40' : 'border-slate-300'
                    }`}
                    required
                  />
                  {duplicateSlugProduct ? (
                    <p className="text-[11px] text-red-600 font-semibold mt-1">
                      Slug já usado por {duplicateSlugProduct.code} ({duplicateSlugProduct.name}). Use um slug único!
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-400 mt-1 font-mono">
                      Endpoint: /v1/consulta/{slug || '...'}
                    </p>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Categoria</label>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickCatName('');
                        setQuickCatSlug('');
                        setQuickCatDesc('');
                        setShowQuickCatModal(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-anavel-green hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Nova categoria
                    </button>
                  </div>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="">Sem categoria</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Produto *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const v = e.target.value;
                      setName(v);
                      handleCodeOrNameChange(code, v);
                    }}
                    placeholder="Nome comercial exibido aos associados"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Parâmetro *</label>
                  <select
                    value={inputType}
                    onChange={(e) => setInputType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="">Selecione...</option>
                    <option value="PLACA">Placa</option>
                    <option value="CPF">CPF</option>
                    <option value="CNPJ">CNPJ</option>
                    <option value="CPF_CNPJ">CPF ou CNPJ</option>
                    <option value="CHASSI">Chassi</option>
                    <option value="RENAVAM">RENAVAM</option>
                    <option value="RG">RG</option>
                    <option value="NOME">Nome Completo</option>
                    <option value="CUSTOM">Texto Livre</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Modo de Operação *</label>
                  <select
                    value={executionMode}
                    onChange={(e) => setExecutionMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="">Selecione...</option>
                    <option value="HYBRID">Híbrido (Banco Compartilhado + Online)</option>
                    <option value="ONLINE">Somente Online (Tempo Real)</option>
                    <option value="OFFLINE_INTERNAL">Somente Base Interna (Offline)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preço de Venda (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço no Reuso Compartilhado (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={sharedReusePrice}
                    onChange={(e) => setSharedReusePrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Simulador de Margem em Tempo Real (soma de todos os módulos) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">
                    Custo Primária ({modulesGrouped.length} módulo{modulesGrouped.length > 1 ? 's' : ''}):
                  </span>{' '}
                  <strong className="font-mono">{formatCurrency(primaryCost)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Margem Primária:</span>{' '}
                  <strong className={`font-mono ${primaryMargin >= 0 ? 'text-anavel-green' : 'text-red-600'}`}>
                    {formatCurrency(primaryMargin)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Margem Pior Contingência:</span>{' '}
                  <strong className={`font-mono ${worstMargin >= 0 ? 'text-anavel-green' : 'text-red-600'}`}>
                    {formatCurrency(worstMargin)}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Itens inclusos (um por linha — exibidos no catálogo)
                  </label>
                  <textarea
                    rows={3}
                    value={featuresText}
                    onChange={(e) => setFeaturesText(e.target.value)}
                    placeholder="Um benefício por linha"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
                >
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-anavel-blue text-white text-xs font-bold"
                >
                  Revisar & Publicar <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ETAPA 3: REVISÃO E PUBLICAÇÃO */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-anavel-blueSoft border border-blue-200 text-xs space-y-1.5">
                <p>
                  <strong>Produto:</strong> [{code || '—'}] {name || '—'} ·{' '}
                  <strong>API B2B:</strong> <code className="font-mono">/v1/consulta/{slug || '—'}</code>
                </p>
                <p>
                  <strong>Módulos configurados:</strong> {modulesGrouped.length} (
                  {modulesGrouped.map((m) => m.moduleName).join(' · ')}) ·{' '}
                  <strong>Total de fontes/etapas:</strong> {integrations.length}
                </p>
                <p>
                  <strong>Preço de venda:</strong> {formatCurrency(salePrice)} ·{' '}
                  <strong>Reuso compartilhado:</strong> {formatCurrency(sharedReusePrice)}
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-anavel-green"
                />
                Publicar produto ativo imediatamente no Portal do Associado e na API B2B
              </label>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
                >
                  <ArrowLeft className="w-4 h-4" /> Voltar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-6 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
                >
                  {editingId ? 'Salvar Alterações do Produto' : 'Publicar Produto'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Listagem de Produtos */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">API B2B</th>
                <th className="px-4 py-3">Módulos / Fontes</th>
                <th className="px-4 py-3 text-right">Custo</th>
                <th className="px-4 py-3 text-right">Venda</th>
                <th className="px-4 py-3 text-right">Margem</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Carregando...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Nenhum produto cadastrado ainda. Clique em <strong>Adicionar Produto</strong> para começar.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const modCount = new Set((p.integrations || []).map((i: any) => i.moduleKey || 'default')).size;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-anavel-blue" />
                          <span className="font-mono font-bold text-anavel-blue">{p.code}</span>
                          <span className="font-semibold text-slate-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">/v1/consulta/{p.slug}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {modCount > 1 ? `${modCount} módulos · ` : ''}
                        {p.integrations?.length || 0} etapa(s)
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700">
                        {formatCurrency(p.pricingSummary?.primaryCost)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(p.salePrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-anavel-green">
                        {formatCurrency(p.pricingSummary?.margin)}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold"
                        >
                          <Edit2 className="w-3 h-3" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 font-semibold"
                        >
                          <Trash2 className="w-3 h-3" /> Excluir
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Rápido: Adicionar Categoria sem sair do Wizard */}
      {showQuickCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-anavel-blueDark">Nova Categoria</h2>
              <button
                type="button"
                onClick={() => setShowQuickCatModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateQuickCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nome da Categoria *</label>
                <input
                  type="text"
                  value={quickCatName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuickCatName(val);
                    setQuickCatSlug(slugify(val));
                  }}
                  placeholder="Ex: Consultas Veiculares"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-anavel-blue outline-none"
                  autoFocus
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Slug *</label>
                <input
                  type="text"
                  value={quickCatSlug}
                  onChange={(e) => setQuickCatSlug(slugify(e.target.value))}
                  placeholder="consultas-veiculares"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:border-anavel-blue outline-none"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Descrição (opcional)</label>
                <input
                  type="text"
                  value={quickCatDesc}
                  onChange={(e) => setQuickCatDesc(e.target.value)}
                  placeholder="Breve descrição da categoria"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:border-anavel-blue outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowQuickCatModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingQuickCat}
                  className="px-5 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white font-bold disabled:opacity-50"
                >
                  {savingQuickCat ? 'Salvando...' : 'Criar Categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Guia FetchBrasil / InfoSinistros / REST */}
      <ApiIntegrationGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        onApplyExample={(example) => {
          setExampleInput(example);
          if (!showWizard) {
            resetWizard();
            setShowWizard(true);
          }
          handleApplyExampleToIntegration(example);
        }}
      />
    </div>
  );
}
