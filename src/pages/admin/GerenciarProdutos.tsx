import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Braces,
  CheckSquare,
  Edit2,
  FlaskConical,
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

interface IntegrationDraft {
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

const EMPTY_INTEGRATION: IntegrationDraft = {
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
};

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

  // Etapa 1: Integrações + Probe + Árvore JSON Formatada
  const [integrations, setIntegrations] = useState<IntegrationDraft[]>([{ ...EMPTY_INTEGRATION }]);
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

  const resetWizard = () => {
    setEditingId(null);
    setStep(1);
    setExampleInput('');
    setIntegrations([{ ...EMPTY_INTEGRATION }]);
    setProbeSample(null);
    setProbeRaw(null);
    setProbeMeta(null);
    setSelectorTab('tree');
    setSelectedFields([]);
    setHideNulls(true);
    setCode('');
    setSlug('');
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
    // Garante que provedores e categorias recém-cadastrados estejam atualizados no dropdown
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
        ? p.integrations.map((i: any) => ({
            providerId: i.providerId,
            priority: i.priority,
            role: i.role,
            endpointPath: i.endpointPath || '',
            queryParamName: i.queryParamName || '',
            extraParamsRows: objectToRows(i.extraParams),
            unitCost: Number(i.unitCost || 0),
            successCheckPath: i.successCheckPath || '',
            responseDataPath: i.responseDataPath || '',
            fieldMapping: i.fieldMapping || {},
          }))
        : [{ ...EMPTY_INTEGRATION }]
    );
    setProbeSample(null);
    setProbeRaw(null);
    setProbeMeta(null);
    setShowWizard(true);
  };

  const handleApplyExampleToIntegration = (raw?: string) => {
    const text = (raw ?? exampleInput).trim();
    if (!text) {
      toast.error('Cole uma URL ou comando cURL de exemplo primeiro.');
      return;
    }
    try {
      const parsed = parseApiExample(text);

      // Tenta casar automaticamente com um provedor já cadastrado pela baseUrl
      const matchedProvider = providers.find(
        (p) => p.baseUrl && p.baseUrl.replace(/\/+$/, '').toLowerCase() === parsed.baseUrl.toLowerCase()
      );

      setIntegrations((prev) =>
        prev.map((item, i) =>
          i === 0
            ? {
                ...item,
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

  const handleProbe = async (singleIdx?: number) => {
    let workingIntegrations = [...integrations];
    let effectiveTestQuery = testQuery.trim();

    // Se o usuário colou/editou a URL de exemplo na caixa superior mas não preencheu o campo Dado de Teste,
    // extrai automaticamente da URL antes de validar!
    if ((!effectiveTestQuery || !workingIntegrations[0]?.providerId) && exampleInput.trim()) {
      try {
        const parsed = parseApiExample(exampleInput.trim());
        if (!effectiveTestQuery && parsed.sampleQueryValue) {
          effectiveTestQuery = parsed.sampleQueryValue.toUpperCase();
          setTestQuery(effectiveTestQuery);
        }
        if (!workingIntegrations[0]?.providerId) {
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

    const targets =
      singleIdx !== undefined
        ? [workingIntegrations[singleIdx]].filter(Boolean)
        : workingIntegrations.filter((i) => i.providerId);

    if (targets.length === 0 || !targets[0]?.providerId) {
      toast.error('Selecione um Provedor antes de testar.');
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
        singleIdx !== undefined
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
              ? ` via Contingência #${data.probe.usedPriority - 1}`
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

  const handleSave = async () => {
    if (!code.trim() || !slug.trim() || !name.trim()) {
      toast.error('Preencha código, slug e nome do produto na Etapa 2.');
      return;
    }
    if (!inputType || !executionMode) {
      toast.error('Selecione o Tipo de Parâmetro e o Modo de Operação na Etapa 2.');
      return;
    }

    const parsedIntegrations = integrations
      .filter((item) => item.providerId)
      .map((item, i) => ({
        providerId: item.providerId,
        priority: i + 1,
        role: i === 0 ? 'PRIMARY' : item.role,
        endpointPath: item.endpointPath,
        queryParamName: item.queryParamName || 'query',
        extraParams: rowsToObject(item.extraParamsRows),
        unitCost: Number(item.unitCost || 0),
        successCheckPath: item.successCheckPath || null,
        responseDataPath: item.responseDataPath || null,
        fieldMapping: item.fieldMapping || null,
        isActive: true,
      }));

    const payload = {
      categoryId: categoryId || null,
      code: code.trim().toUpperCase(),
      slug: slug.trim().toLowerCase(),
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
        slug: quickCatSlug.trim().toLowerCase(),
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

  const primaryCost = integrations[0]?.unitCost || 0;
  const maxCost = integrations.reduce((acc, i) => Math.max(acc, Number(i.unitCost || 0)), 0);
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
            Cole uma consulta de exemplo, teste o endpoint para carregar o JSON formatado, marque os campos desejados e publique automaticamente no Portal e na API B2B.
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
                { n: 1, label: '1. Integrações, Teste & Árvore JSON' },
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

          {/* ETAPA 1: ASSISTENTE + INTEGRAÇÕES + PROBE + ÁRVORE JSON FORMATADA */}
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

              {integrations.map((intg, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-anavel-blueDark">
                      {idx === 0
                        ? 'Integração Primária (Prioridade 1)'
                        : `Contingência #${idx} (Prioridade ${idx + 1})`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={probing}
                        onClick={() => handleProbe(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-anavel-blue/30 text-anavel-blue text-[11px] font-bold hover:bg-anavel-blueSoft disabled:opacity-50"
                      >
                        <FlaskConical className="w-3 h-3" />
                        Testar esta fonte
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => setIntegrations((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Provedor *</label>
                      <select
                        value={intg.providerId}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, providerId: e.target.value } : item))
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
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Endpoint / Path</label>
                      <input
                        type="text"
                        value={intg.endpointPath}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, endpointPath: e.target.value } : item))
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
                            prev.map((item, i) => (i === idx ? { ...item, queryParamName: e.target.value } : item))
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
                              i === idx ? { ...item, unitCost: Number(e.target.value) } : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                  </div>

                  {/* Editor Visual Chave -> Valor para Parâmetros Extras (sem digitar JSON!) */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Parâmetros Extras da Consulta (opcional — ex: chave <code className="font-mono">api</code>)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setIntegrations((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, extraParamsRows: [...item.extraParamsRows, { key: '', value: '' }] }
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
                                    i === idx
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
                                    i === idx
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
                                    i === idx
                                      ? {
                                          ...item,
                                          extraParamsRows: item.extraParamsRows.filter((_, ri) => ri !== rIdx),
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
                        Bloco Raiz dos Dados (opcional — ou clique em "Usar como raiz" no JSON abaixo)
                      </label>
                      <input
                        type="text"
                        value={intg.responseDataPath}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, responseDataPath: e.target.value } : item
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
                              i === idx ? { ...item, successCheckPath: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Ex: success ou api_central.success"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-end justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <button
                  type="button"
                  onClick={() =>
                    setIntegrations((prev) => [
                      ...prev,
                      { ...EMPTY_INTEGRATION, priority: prev.length + 1, role: 'CONTINGENCY' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-dashed border-anavel-blue text-anavel-blue text-xs font-bold hover:bg-anavel-blueSoft"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Contingência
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
                    {integrations.filter((i) => i.providerId).length > 1
                      ? 'Testar Cadeia e Carregar JSON'
                      : 'Testar e Carregar JSON'}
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
                          Adicione uma Contingência, ajuste os parâmetros ou cole um JSON de exemplo.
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
                          onClick={() =>
                            setIntegrations((prev) => [
                              ...prev,
                              { ...EMPTY_INTEGRATION, priority: prev.length + 1, role: 'CONTINGENCY' },
                            ])
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar Contingência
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
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Ex: VEIC-01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug (rota automática API B2B) *
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    placeholder="consulta-veicular"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                    required
                  />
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
                    onChange={(e) => setName(e.target.value)}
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

              {/* Simulador de Margem em Tempo Real */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Custo Primária:</span>{' '}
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
                  <strong>Integrações configuradas:</strong> {integrations.filter((i) => i.providerId).length} ·{' '}
                  <strong>Parâmetros selecionados no laudo:</strong>{' '}
                  {selectedFields.length > 0 ? selectedFields.length : 'Automático (todos preenchidos)'}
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
                <th className="px-4 py-3">Fontes</th>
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
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-anavel-blue" />
                        <span className="font-mono font-bold text-anavel-blue">{p.code}</span>
                        <span className="font-semibold text-slate-900">{p.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">/v1/consulta/{p.slug}</td>
                    <td className="px-4 py-3 text-slate-600">{p.integrations?.length || 0} fonte(s)</td>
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
                ))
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
                    setQuickCatSlug(
                      val
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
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
                  onChange={(e) => setQuickCatSlug(e.target.value.toLowerCase())}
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
