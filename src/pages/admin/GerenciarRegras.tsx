import React, { useEffect, useState } from 'react';
import { Edit2, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

export default function GerenciarRegras() {
  const [schemas, setSchemas] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [ruleKey, setRuleKey] = useState('');
  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState<'' | 'GLOBAL' | 'PRODUCT'>('');
  const [productId, setProductId] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [config, setConfig] = useState<Record<string, any>>({});

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/api/admin/rules'), api.get('/api/admin/products')])
      .then(([rRes, pRes]) => {
        if (rRes.data?.success) {
          setSchemas(rRes.data.schemas || []);
          setRules(rRes.data.rules || []);
        }
        if (pRes.data?.success) setProducts(pRes.data.products || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const activeSchema = schemas.find((s) => s.ruleKey === ruleKey);

  const openNew = () => {
    setEditingId(null);
    setRuleKey('');
    setName('');
    setScopeType('');
    setProductId('');
    setIsEnabled(true);
    setConfig({});
    setShowModal(true);
  };

  const openEdit = (r: any) => {
    setEditingId(r.id);
    setRuleKey(r.ruleKey);
    setName(r.name || '');
    setScopeType(r.scopeType === 'PRODUCT' ? 'PRODUCT' : 'GLOBAL');
    setProductId(r.productId || '');
    setIsEnabled(Boolean(r.isEnabled));
    setConfig(r.config && typeof r.config === 'object' ? r.config : {});
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleKey || !scopeType) {
      toast.error('Selecione o tipo de regra e o escopo.');
      return;
    }
    try {
      const payload = {
        ruleKey,
        name: name.trim() || activeSchema?.label || ruleKey,
        description: activeSchema?.description || null,
        scopeType,
        productId: scopeType === 'PRODUCT' ? productId : null,
        isEnabled,
        config,
      };
      if (editingId) {
        await api.put(`/api/admin/rules/${editingId}`, payload);
        toast.success('Regra atualizada.');
      } else {
        await api.post('/api/admin/rules', payload);
        toast.success('Regra salva e ativada no motor.');
      }
      setShowModal(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar regra.');
    }
  };

  const toggleRule = async (r: any) => {
    await api.put(`/api/admin/rules/${r.id}`, { isEnabled: !r.isEnabled });
    toast.success(`Regra ${!r.isEnabled ? 'ativada' : 'desativada'}.`);
    load();
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/admin/rules/${id}`);
    toast.success('Regra removida.');
    load();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <SlidersHorizontal className="w-7 h-7 text-anavel-blue" />
            Regras do Sistema
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Configure Banco Compartilhado, Single-Flight, Whitelabel, LGPD, Cotas, Trial, CNAEs e Faturamento direto no banco.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Adicionar Regra
        </button>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Regra</th>
                <th className="px-4 py-3.5">Escopo</th>
                <th className="px-4 py-3.5">Configuração</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    Carregando regras...
                  </td>
                </tr>
              ) : rules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    Nenhuma regra cadastrada ainda. Clique em <strong>Adicionar Regra</strong>.
                  </td>
                </tr>
              ) : (
                rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-anavel-blue" /> {r.name}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">{r.ruleKey}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {r.scopeType === 'PRODUCT' ? `Produto: ${r.product?.code || ''}` : r.scopeType}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                      {JSON.stringify(r.config)}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleRule(r)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                          r.isEnabled ? 'bg-anavel-greenSoft text-anavel-green' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {r.isEnabled ? 'Ativa' : 'Inativa'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold"
                      >
                        <Edit2 className="w-3 h-3" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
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

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-anavel-blueDark">
                {editingId ? 'Editar Regra' : 'Adicionar Regra'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Fechar">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Regra *</label>
                  <select
                    value={ruleKey}
                    disabled={Boolean(editingId)}
                    onChange={(e) => {
                      setRuleKey(e.target.value);
                      setConfig({});
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white disabled:bg-slate-100"
                    required
                  >
                    <option value="">Selecione...</option>
                    {schemas.map((s) => (
                      <option key={s.ruleKey} value={s.ruleKey}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Escopo *</label>
                  <select
                    value={scopeType}
                    onChange={(e) => setScopeType(e.target.value as 'GLOBAL' | 'PRODUCT')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    required
                  >
                    <option value="">Selecione...</option>
                    <option value="GLOBAL">Global (toda a plataforma)</option>
                    <option value="PRODUCT">Específica de um Produto</option>
                  </select>
                </div>
                {scopeType === 'PRODUCT' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Produto *</label>
                    <select
                      value={productId}
                      onChange={(e) => setProductId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      required
                    >
                      <option value="">Selecione...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.code}] {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome descritivo</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nome opcional da regra"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                )}
              </div>

              {activeSchema && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs text-slate-600">{activeSchema.description}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeSchema.fields.map((f: any) => (
                      <div key={f.key}>
                        {f.type === 'boolean' ? (
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={Boolean(config[f.key])}
                              onChange={(e) => setConfig((c) => ({ ...c, [f.key]: e.target.checked }))}
                              className="w-4 h-4 accent-anavel-green"
                            />
                            {f.label}
                          </label>
                        ) : f.type === 'number' ? (
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                            <input
                              type="number"
                              value={config[f.key] ?? ''}
                              placeholder={f.placeholder}
                              onChange={(e) => setConfig((c) => ({ ...c, [f.key]: Number(e.target.value) }))}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                            />
                          </div>
                        ) : f.type === 'string_array' ? (
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              {f.label}
                            </label>
                            <input
                              type="text"
                              value={Array.isArray(config[f.key]) ? config[f.key].join(', ') : ''}
                              placeholder={f.placeholder}
                              onChange={(e) =>
                                setConfig((c) => ({
                                  ...c,
                                  [f.key]: e.target.value
                                    .split(',')
                                    .map((x) => x.trim())
                                    .filter(Boolean),
                                }))
                              }
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                            <input
                              type="text"
                              value={config[f.key] ?? ''}
                              placeholder={f.placeholder}
                              onChange={(e) => setConfig((c) => ({ ...c, [f.key]: e.target.value }))}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    onChange={(e) => setIsEnabled(e.target.checked)}
                    className="w-4 h-4 accent-anavel-green"
                  />
                  Regra ativa
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                  >
                    {editingId ? 'Salvar Alterações' : 'Salvar Regra'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
