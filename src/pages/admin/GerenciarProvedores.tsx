import React, { useEffect, useState } from 'react';
import { BookOpen, Edit2, Lock, Plug, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { parseApiExample } from '../../utils/apiExampleParser';
import { ApiIntegrationGuideModal } from '../../components/admin/ApiIntegrationGuideModal';

const EMPTY_FORM = {
  id: '',
  name: '',
  slug: '',
  type: '',
  baseUrl: '',
  httpMethod: '',
  authType: '',
  authKeyName: '',
  authSecret: '',
  timeoutMs: '',
  isActive: true,
};

export default function GerenciarProvedores() {
  const [providers, setProviders] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showModal, setShowModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [exampleInput, setExampleInput] = useState('');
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

  const openNew = () => {
    setForm(EMPTY_FORM);
    setExampleInput('');
    setShowModal(true);
  };

  const openEdit = (p: any) => {
    setForm({
      id: p.id,
      name: p.name || '',
      slug: p.slug || '',
      type: p.type || '',
      baseUrl: p.baseUrl || '',
      httpMethod: p.httpMethod || '',
      authType: p.authType || '',
      authKeyName: p.authKeyName || '',
      authSecret: '',
      timeoutMs: p.timeoutMs ? String(p.timeoutMs) : '',
      isActive: p.isActive !== false,
    });
    setExampleInput('');
    setShowModal(true);
  };

  const handleApplyExample = (raw?: string) => {
    const text = (raw ?? exampleInput).trim();
    if (!text) {
      toast.error('Cole uma URL ou comando cURL de exemplo primeiro.');
      return;
    }
    try {
      const parsed = parseApiExample(text);
      setForm((f) => {
        let autoName = f.name;
        let autoSlug = f.slug;
        if (!f.id && !autoName) {
          try {
            const host = new URL(parsed.baseUrl).hostname.replace(/^api\./i, '');
            const label = host.split('.')[0] || '';
            if (label) {
              autoName = label.charAt(0).toUpperCase() + label.slice(1);
              autoSlug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            }
          } catch {
            // ignore
          }
        }
        return {
          ...f,
          name: autoName,
          slug: autoSlug,
          type: 'REST_API',
          baseUrl: parsed.baseUrl,
          httpMethod: parsed.httpMethod,
          authType: parsed.authType,
          authKeyName: parsed.authKeyName || f.authKeyName,
          authSecret: parsed.authSecret || f.authSecret,
        };
      });
      toast.success(`Campos preenchidos automaticamente: ${parsed.detectedSummary.join(' · ')}`);
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível interpretar este exemplo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.type || !form.httpMethod || !form.authType) {
      toast.error('Selecione o tipo, o método HTTP e o modo de autenticação.');
      return;
    }

    const payload = {
      name: form.name,
      slug: form.slug,
      type: form.type,
      baseUrl: form.baseUrl,
      httpMethod: form.httpMethod,
      authType: form.authType,
      authKeyName: form.authKeyName || null,
      authSecret: form.authSecret || undefined,
      timeoutMs: form.timeoutMs ? Number(form.timeoutMs) : undefined,
      isActive: form.isActive,
    };

    try {
      if (form.id) {
        await api.put(`/api/admin/providers/${form.id}`, payload);
        toast.success('Provedor atualizado.');
      } else {
        await api.post('/api/admin/providers', payload);
        toast.success('Provedor cadastrado com credencial criptografada.');
      }
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar provedor.');
    }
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
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Plug className="w-7 h-7 text-anavel-blue" />
            Provedores & APIs Externas
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Cadastre suas APIs externas ou bases internas colando uma URL/cURL de exemplo. Credenciais são criptografadas com AES-256-GCM e nunca exibidas aos clientes.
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
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Adicionar Provedor
          </button>
        </div>
      </div>

      {/* Tabela de Provedores */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Provedor</th>
                <th className="px-4 py-3.5">Tipo</th>
                <th className="px-4 py-3.5">Método</th>
                <th className="px-4 py-3.5">URL Base</th>
                <th className="px-4 py-3.5">Credencial</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    Carregando provedores...
                  </td>
                </tr>
              ) : providers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    Nenhum provedor cadastrado ainda. Clique em <strong>Adicionar Provedor</strong> para começar.
                  </td>
                </tr>
              ) : (
                providers.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-bold text-slate-900 flex items-center gap-2">
                      <Plug className="w-3.5 h-3.5 text-anavel-blue shrink-0" />
                      {p.name}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">
                      {p.type === 'INTERNAL_DB' ? 'Base Interna' : 'API REST'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">{p.httpMethod}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-700">{p.baseUrl}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-500">
                      {p.hasSecret ? (
                        <span className="inline-flex items-center gap-1 text-anavel-green">
                          <Lock className="w-3 h-3" /> {p.authSecretHint || '****'}
                        </span>
                      ) : (
                        'Nenhuma'
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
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

      {/* Modal Adicionar / Editar Provedor (campos vazios na criação + Assistente URL/cURL) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-anavel-blueDark">
                {form.id ? 'Editar Provedor' : 'Adicionar Provedor'}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-anavel-blueSoft text-anavel-blue text-[11px] font-bold hover:bg-blue-100"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Ver Guia
                </button>
                <button type="button" onClick={() => setShowModal(false)} aria-label="Fechar">
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Assistente Sem Código: Colar URL ou cURL */}
            <div className="p-4 rounded-2xl bg-anavel-blueSoft/60 border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-anavel-blueDark">
                  Não sabe configurar GET/POST? Cole aqui uma URL ou cURL de exemplo
                </p>
              </div>
              <textarea
                rows={2}
                value={exampleInput}
                onChange={(e) => setExampleInput(e.target.value)}
                placeholder="Cole aqui a URL completa ou o comando cURL da documentação da API..."
                className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-mono focus:border-anavel-blue outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-600">
                  O sistema detecta método (GET/POST), URL base, tipo de autenticação e token sozinho.
                </span>
                <button
                  type="button"
                  onClick={() => handleApplyExample()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-[11px] font-bold shrink-0"
                >
                  Preencher Automaticamente
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        name: e.target.value,
                        slug: f.id
                          ? f.slug
                          : e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/^-|-$/g, ''),
                      }))
                    }
                    placeholder="Nome do provedor"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Slug *</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                    placeholder="slug-identificador"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo *</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    required
                  >
                    <option value="">Selecione...</option>
                    <option value="REST_API">API REST Externa</option>
                    <option value="INTERNAL_DB">Base Interna</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">URL Base (anti-SSRF) *</label>
                  <input
                    type="url"
                    value={form.baseUrl}
                    onChange={(e) => setForm((f) => ({ ...f, baseUrl: e.target.value }))}
                    placeholder="https://api.exemplo.com.br"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Método HTTP *</label>
                  <select
                    value={form.httpMethod}
                    onChange={(e) => setForm((f) => ({ ...f, httpMethod: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    required
                  >
                    <option value="">Selecione...</option>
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
                    onChange={(e) => setForm((f) => ({ ...f, timeoutMs: e.target.value }))}
                    placeholder="Ex: 25000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Autenticação *</label>
                  <select
                    value={form.authType}
                    onChange={(e) => setForm((f) => ({ ...f, authType: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    required
                  >
                    <option value="">Selecione...</option>
                    <option value="QUERY_PARAM">Query Param</option>
                    <option value="HEADER">Header Customizado</option>
                    <option value="BEARER">Authorization: Bearer</option>
                    <option value="NONE">Sem autenticação</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Parâmetro/Header</label>
                  <input
                    type="text"
                    name="provider_auth_key_name"
                    autoComplete="off"
                    value={form.authKeyName}
                    onChange={(e) => setForm((f) => ({ ...f, authKeyName: e.target.value }))}
                    placeholder="Nome do campo de chave"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Token / Chave {form.id && '(deixe vazio para manter)'}
                  </label>
                  <input
                    type="password"
                    name="provider_auth_secret"
                    autoComplete="new-password"
                    value={form.authSecret}
                    onChange={(e) => setForm((f) => ({ ...f, authSecret: e.target.value }))}
                    placeholder="Criptografado em AES-256-GCM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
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
                  {form.id ? 'Salvar Alterações' : 'Cadastrar Provedor'}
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
          if (!showModal) {
            setForm(EMPTY_FORM);
            setShowModal(true);
          }
          handleApplyExample(example);
        }}
      />
    </div>
  );
}
