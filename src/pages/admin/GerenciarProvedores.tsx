import React, { useEffect, useState } from 'react';
import { Lock, Plug, Plus, Trash2, Edit2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

const EMPTY_FORM = {
  id: '',
  name: '',
  slug: '',
  type: 'FETCHBRASIL',
  baseUrl: '',
  httpMethod: 'GET',
  authType: 'QUERY_PARAM',
  authKeyName: 'token',
  authSecret: '',
  timeoutMs: 25000,
  isActive: true,
};

export default function GerenciarProvedores() {
  const [providers, setProviders] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/api/admin/providers')
      .then(({ data }) => {
        if (data?.success) setProviders(data.providers || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (form.id) {
        await api.put(`/api/admin/providers/${form.id}`, form);
        toast.success('Provedor atualizado.');
      } else {
        await api.post('/api/admin/providers', form);
        toast.success('Provedor cadastrado com credencial criptografada.');
      }
      setForm(EMPTY_FORM);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar provedor.');
    }
  };

  const handleEdit = (p: any) => {
    setForm({
      id: p.id,
      name: p.name,
      slug: p.slug,
      type: p.type,
      baseUrl: p.baseUrl,
      httpMethod: p.httpMethod,
      authType: p.authType,
      authKeyName: p.authKeyName || 'token',
      authSecret: '',
      timeoutMs: p.timeoutMs || 25000,
      isActive: p.isActive,
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/admin/providers/${id}`);
      toast.success('Provedor excluído.');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível excluir.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Provedores & APIs Externas
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Cadastre FetchBrasil, InfoSinistros ou qualquer API REST. Credenciais são criptografadas com AES-256-GCM e nunca exibidas aos clientes.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-anavel-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-anavel-blueDark">
            {form.id ? 'Editar Provedor' : 'Novo Provedor de Integração'}
          </h2>
          {form.id && (
            <button type="button" onClick={() => setForm(EMPTY_FORM)} className="text-xs text-slate-500 hover:underline">
              Cancelar edição
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nome</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  slug: f.id ? f.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                }))
              }
              placeholder="Ex: FetchBrasil Principal"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Slug</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              placeholder="fetchbrasil-principal"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo</label>
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="FETCHBRASIL">FetchBrasil</option>
              <option value="INFOSINISTROS">InfoSinistros</option>
              <option value="REST_CUSTOM">API REST Customizada</option>
              <option value="INTERNAL_DB">Base Interna</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">URL Base (validada anti-SSRF)</label>
            <input
              type="url"
              value={form.baseUrl}
              onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
              placeholder="https://api.fetchbrasil.pro"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Método HTTP</label>
            <select
              value={form.httpMethod}
              onChange={(e) => setForm((f) => ({ ...f, httpMethod: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Timeout (ms)</label>
            <input
              type="number"
              min={1000}
              max={120000}
              value={form.timeoutMs}
              onChange={(e) => setForm((f) => ({ ...f, timeoutMs: Number(e.target.value) }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Autenticação</label>
            <select
              value={form.authType}
              onChange={(e) => setForm((f) => ({ ...f, authType: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="QUERY_PARAM">Query Param (?token=...)</option>
              <option value="HEADER">Header Customizado (x-api-key)</option>
              <option value="BEARER">Authorization: Bearer</option>
              <option value="NONE">Sem autenticação</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Parâmetro/Header</label>
            <input
              type="text"
              value={form.authKeyName}
              onChange={(e) => setForm((f) => ({ ...f, authKeyName: e.target.value }))}
              placeholder="token ou x-api-key"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Token / Chave {form.id && '(deixe vazio para manter)'}
            </label>
            <input
              type="password"
              value={form.authSecret}
              onChange={(e) => setForm((f) => ({ ...f, authSecret: e.target.value }))}
              placeholder="Criptografado em AES-256-GCM"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            />
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          {form.id ? 'Salvar Alterações' : 'Cadastrar Provedor'}
        </button>
      </form>

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Provedor</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">URL Base</th>
                <th className="px-4 py-3">Credencial</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Carregando...</td></tr>
              ) : providers.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Nenhum provedor cadastrado ainda.</td></tr>
              ) : (
                providers.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-bold text-slate-900 flex items-center gap-2">
                      <Plug className="w-3.5 h-3.5 text-anavel-blue" />
                      {p.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{p.type}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{p.baseUrl}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">
                      {p.hasSecret ? (
                        <span className="inline-flex items-center gap-1 text-anavel-green">
                          <Lock className="w-3 h-3" /> {p.authSecretHint || '****'}
                        </span>
                      ) : (
                        'Nenhuma'
                      )}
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
