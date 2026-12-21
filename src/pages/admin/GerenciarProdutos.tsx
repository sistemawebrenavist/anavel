import React, { useEffect, useState } from 'react';
import { CheckSquare, Edit2, FlaskConical, Loader2, Package, Plus, Trash2, ArrowRight, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

interface IntegrationDraft {
  providerId: string;
  priority: number;
  role: 'PRIMARY' | 'CONTINGENCY' | 'ENRICHMENT';
  endpointPath: string;
  queryParamName: string;
  extraParamsText: string;
  unitCost: number;
  successCheckPath: string;
  responseDataPath: string;
  fieldMapping: Record<string, string>;
}

interface SelectedFieldDraft {
  key: string;
  sourcePath: string;
  label: string;
  section: string;
  order: number;
  showInWeb: boolean;
  showInApi: boolean;
}

const EMPTY_INTEGRATION: IntegrationDraft = {
  providerId: '',
  priority: 1,
  role: 'PRIMARY',
  endpointPath: '',
  queryParamName: '',
  extraParamsText: '',
  unitCost: 0,
  successCheckPath: '',
  responseDataPath: '',
  fieldMapping: {},
};

export default function GerenciarProdutos() {
  const [products, setProducts] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Wizard em 3 etapas: 1 = Integrações + Probe + Seletor de Campos | 2 = Identidade & Margem | 3 = Revisão/Salvar
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);

  // Etapa 1: Integrações + Probe + Seletor Visual de Parâmetros
  const [integrations, setIntegrations] = useState<IntegrationDraft[]>([{ ...EMPTY_INTEGRATION }]);
  const [testQuery, setTestQuery] = useState('');
  const [probing, setProbing] = useState(false);
  const [detectedFields, setDetectedFields] = useState<any[]>([]);
  const [selectedFields, setSelectedFields] = useState<SelectedFieldDraft[]>([]);
  const [hideNulls, setHideNulls] = useState(true);

  // Etapa 2: Identidade & Preço (inicia vazio, sem valores hardcoded)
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
    setIntegrations([{ ...EMPTY_INTEGRATION }]);
    setDetectedFields([]);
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
  };

  const handleEdit = (p: any) => {
    setEditingId(p.id);
    setStep(1);
    setCode(p.code);
    setSlug(p.slug);
    setName(p.name);
    setDescription(p.description || '');
    setCategoryId(p.categoryId || '');
    setInputType(p.inputType);
    setExecutionMode(p.executionMode);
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
            queryParamName: i.queryParamName || 'query',
            extraParamsText: JSON.stringify(i.extraParams || {}),
            unitCost: Number(i.unitCost || 0),
            successCheckPath: i.successCheckPath || '',
            responseDataPath: i.responseDataPath || '',
            fieldMapping: i.fieldMapping || {},
          }))
        : [{ ...EMPTY_INTEGRATION }]
    );
    setDetectedFields([]);
    setShowWizard(true);
  };

  const handleProbe = async (idx: number) => {
    const intg = integrations[idx];
    if (!intg.providerId || !testQuery.trim()) {
      toast.error('Selecione o provedor e informe um parâmetro de teste (ex: placa ou CPF).');
      return;
    }
    let extraParams: Record<string, any> = {};
    try {
      extraParams = JSON.parse(intg.extraParamsText || '{}');
    } catch {
      toast.error('JSON de parâmetros extras inválido.');
      return;
    }

    setProbing(true);
    try {
      const { data } = await api.post('/api/admin/products/probe', {
        providerId: intg.providerId,
        endpointPath: intg.endpointPath,
        queryParamName: intg.queryParamName,
        extraParams,
        responseDataPath: intg.responseDataPath,
        successCheckPath: intg.successCheckPath,
        testQuery: testQuery.trim(),
      });
      if (data?.success && data.probe) {
        setDetectedFields(data.probe.detectedFields || []);
        toast.success(
          `Retorno carregado (${data.probe.detectedFields?.length || 0} parâmetros detectados em ${data.probe.durationMs}ms).`
        );
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao testar a API.');
    } finally {
      setProbing(false);
    }
  };

  const toggleDetectedField = (field: any) => {
    const exists = selectedFields.some((s) => s.sourcePath === field.path);
    if (exists) {
      setSelectedFields((prev) => prev.filter((s) => s.sourcePath !== field.path));
    } else {
      setSelectedFields((prev) => [
        ...prev,
        {
          key: field.path.replace(/\./g, '_'),
          sourcePath: field.path,
          label: field.suggestedLabel,
          section: field.suggestedSection || 'Dados da Consulta',
          order: prev.length,
          showInWeb: true,
          showInApi: true,
        },
      ]);
    }
  };

  const selectAllNonEmpty = () => {
    const nonEmpty = detectedFields.filter((f) => !f.isNullOrEmpty && !f.isLikelyDuplicateCode);
    setSelectedFields(
      nonEmpty.map((f, idx) => ({
        key: f.path.replace(/\./g, '_'),
        sourcePath: f.path,
        label: f.suggestedLabel,
        section: f.suggestedSection || 'Dados da Consulta',
        order: idx,
        showInWeb: true,
        showInApi: true,
      }))
    );
    toast.success(`${nonEmpty.length} parâmetros preenchidos selecionados.`);
  };

  const handleSave = async () => {
    if (!code.trim() || !slug.trim() || !name.trim()) {
      toast.error('Preencha código, slug e nome do produto na Etapa 2.');
      return;
    }

    const parsedIntegrations = [];
    for (let i = 0; i < integrations.length; i++) {
      const item = integrations[i];
      if (!item.providerId) continue;
      let extraParams = {};
      try {
        extraParams = JSON.parse(item.extraParamsText || '{}');
      } catch {
        toast.error(`JSON inválido nos parâmetros extras da integração #${i + 1}.`);
        return;
      }
      parsedIntegrations.push({
        providerId: item.providerId,
        priority: i + 1,
        role: i === 0 ? 'PRIMARY' : item.role,
        endpointPath: item.endpointPath,
        queryParamName: item.queryParamName || 'query',
        extraParams,
        unitCost: Number(item.unitCost || 0),
        successCheckPath: item.successCheckPath || null,
        responseDataPath: item.responseDataPath || null,
        fieldMapping: item.fieldMapping || null,
        isActive: true,
      });
    }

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Produtos, Integrações & Custos
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Carregue a API primeiro, selecione quais parâmetros exibir no laudo, defina preço/margem e publique automaticamente na API B2B.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          Novo Produto (Wizard)
        </button>
      </div>

      {/* Wizard em 3 Etapas */}
      {showWizard && (
        <div className="bg-white border-2 border-anavel-blue/30 rounded-2xl p-6 space-y-5 shadow-sm animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              {[
                { n: 1, label: '1. Integrações, Custos & Seletor de Campos' },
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

          {/* ETAPA 1: INTEGRAÇÕES + PROBE + SELETOR VISUAL DE PARÂMETROS */}
          {step === 1 && (
            <div className="space-y-5">
              {integrations.map((intg, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-anavel-blueDark">
                      {idx === 0 ? 'Integração Primária (Prioridade 1)' : `Contingência #${idx} (Prioridade ${idx + 1})`}
                    </span>
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => setIntegrations((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remover contingência
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Provedor</label>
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
                            {prov.name} ({prov.type})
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
                        placeholder="Ex: /api/v1/veiculos/consulta ou vazio"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Nome do Parâmetro</label>
                      <input
                        type="text"
                        value={intg.queryParamName}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, queryParamName: e.target.value } : item))
                          )
                        }
                        placeholder="query ou placa"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Custo Unitário (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={intg.unitCost}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, unitCost: Number(e.target.value) } : item))
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Parâmetros Extras (JSON)
                      </label>
                      <input
                        type="text"
                        value={intg.extraParamsText}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, extraParamsText: e.target.value } : item))
                          )
                        }
                        placeholder='{"api": "placa_serpro"}'
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Caminho de Validação (opcional)
                      </label>
                      <input
                        type="text"
                        value={intg.successCheckPath}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, successCheckPath: e.target.value } : item))
                          )
                        }
                        placeholder="api_central.success"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Caminho dos Dados (opcional)
                      </label>
                      <input
                        type="text"
                        value={intg.responseDataPath}
                        onChange={(e) =>
                          setIntegrations((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, responseDataPath: e.target.value } : item))
                          )
                        }
                        placeholder="dados ou vazio para raiz"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setIntegrations((prev) => [
                      ...prev,
                      { ...EMPTY_INTEGRATION, priority: prev.length + 1, role: 'CONTINGENCY' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-anavel-blue text-anavel-blue text-xs font-bold hover:bg-anavel-blueSoft"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Contingência
                </button>

                {/* Probe: Testar API e Carregar Parâmetros */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    placeholder="Dado de teste (ex: ABC1D23)"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono w-48"
                  />
                  <button
                    type="button"
                    disabled={probing}
                    onClick={() => handleProbe(0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold disabled:opacity-50"
                  >
                    {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
                    Testar e Carregar Parâmetros
                  </button>
                </div>
              </div>

              {/* SELETOR VISUAL DE PARÂMETROS A EXIBIR */}
              {detectedFields.length > 0 && (
                <div className="border border-green-200 bg-anavel-greenSoft/50 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-anavel-blueDark flex items-center gap-1.5">
                        <CheckSquare className="w-4 h-4 text-anavel-green" />
                        Seletor de Parâmetros do Laudo ({selectedFields.length} selecionado(s) de {detectedFields.length})
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        Marque exatamente quais campos serão exibidos para o cliente no laudo e na API B2B.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={selectAllNonEmpty}
                      className="px-3 py-1.5 rounded-lg bg-anavel-green text-white text-[11px] font-bold hover:bg-anavel-greenHover"
                    >
                      Selecionar preenchidos (ocultar nulos)
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {detectedFields.map((field) => {
                      const chosen = selectedFields.find((s) => s.sourcePath === field.path);
                      return (
                        <div key={field.path} className="p-2.5 flex flex-wrap items-center gap-3 text-xs">
                          <input
                            type="checkbox"
                            checked={Boolean(chosen)}
                            onChange={() => toggleDetectedField(field)}
                            className="w-4 h-4 accent-anavel-green"
                          />
                          <div className="min-w-[180px] flex-1">
                            <p className="font-mono text-[11px] font-bold text-slate-800">{field.path}</p>
                            <p className="text-[11px] text-slate-500 truncate max-w-md">
                              Exemplo: <span className="font-mono">{String(field.sampleValue ?? 'null')}</span>
                            </p>
                          </div>
                          {chosen && (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={chosen.label}
                                onChange={(e) =>
                                  setSelectedFields((prev) =>
                                    prev.map((s) =>
                                      s.sourcePath === field.path ? { ...s, label: e.target.value } : s
                                    )
                                  )
                                }
                                placeholder="Rótulo exibido"
                                className="px-2 py-1 rounded-lg border border-slate-300 text-xs w-40"
                              />
                              <input
                                type="text"
                                value={chosen.section}
                                onChange={(e) =>
                                  setSelectedFields((prev) =>
                                    prev.map((s) =>
                                      s.sourcePath === field.path ? { ...s, section: e.target.value } : s
                                    )
                                  )
                                }
                                placeholder="Seção"
                                className="px-2 py-1 rounded-lg border border-slate-300 text-xs w-32"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Código do Produto</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Ex: A1 ou VEIC-ESSENCIAL"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug (rota automática API B2B)
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    placeholder="veicular-essencial"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria</label>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Produto</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Consulta Veicular Essencial"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Parâmetro</label>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Modo de Operação</label>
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
                    placeholder="4 bases de leilão&#10;Histórico de roubo e furto&#10;Perda total"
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
      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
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
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Carregando...</td></tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Nenhum produto cadastrado ainda. Clique em <strong>Novo Produto (Wizard)</strong> para começar do zero.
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
    </div>
  );
}
