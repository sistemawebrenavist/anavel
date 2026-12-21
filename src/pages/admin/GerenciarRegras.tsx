import React, { useEffect, useState } from 'react';
import { Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

export default function GerenciarRegras() {
  const [schemas, setSchemas] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [ruleKey, setRuleKey] = useState('SHARED_DATABASE_CACHE');
  const [name, setName] = useState('');
  const [scopeType, setScopeType] = useState<'GLOBAL' | 'PRODUCT'>('GLOBAL');
  const [productId, setProductId] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [config, setConfig] = useState<Record<string, any>>({});

  const load = () => {
    Promise.all([api.get('/api/admin/rules'), api.get('/api/admin/products')]).then(([rRes, pRes]) => {
      if (rRes.data?.success) {
        setSchemas(rRes.data.schemas || []);
        setRules(rRes.data.rules || []);
      }
      if (pRes.data?.success) setProducts(pRes.data.products || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const activeSchema = schemas.find((s) => s.ruleKey === ruleKey);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/rules', {
        ruleKey,
        name: name.trim() || activeSchema?.label || ruleKey,
        description: activeSchema?.description || null,
        scopeType,
        productId: scopeType === 'PRODUCT' ? productId : null,
        isEnabled,
        config,
      });
      toast.success('Regra salva e ativada no motor.');
      setName('');
      setConfig({});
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Motor de Regras Configuráveis
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure Banco Compartilhado, Single-Flight, Whitelabel, Enriquecedores, LGPD, Cotas, Trial e Faturamento sem alterar código.
        </p>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-anavel-border rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Regra</label>
            <select
              value={ruleKey}
              onChange={(e) => {
                setRuleKey(e.target.value);
                setConfig({});
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              {schemas.map((s) => (
                <option key={s.ruleKey} value={s.ruleKey}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Escopo</label>
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value as 'GLOBAL' | 'PRODUCT')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="GLOBAL">Global (toda a plataforma)</option>
              <option value="PRODUCT">Específica de um Produto</option>
            </select>
          </div>
          {scopeType === 'PRODUCT' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Produto</label>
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
                placeholder={activeSchema?.label || 'Nome da regra'}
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
                        {f.label} (separados por vírgula)
                      </label>
                      <input
                        type="text"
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

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="w-4 h-4 accent-anavel-green"
            />
            Regra ativa imediatamente
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Salvar Regra
          </button>
        </div>
      </form>

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Regra</th>
              <th className="px-4 py-3">Escopo</th>
              <th className="px-4 py-3">Configuração</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rules.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Nenhuma regra cadastrada ainda.</td></tr>
            ) : (
              rules.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-anavel-blue" /> {r.name}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">{r.ruleKey}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {r.scopeType === 'PRODUCT' ? `Produto: ${r.product?.code || ''}` : r.scopeType}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                    {JSON.stringify(r.config)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleRule(r)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        r.isEnabled
                          ? 'bg-anavel-greenSoft text-anavel-green'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {r.isEnabled ? 'Ativa' : 'Inativa'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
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
  );
}
