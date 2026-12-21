import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/masks';

export default function GerenciarApi() {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [name, setName] = useState('');
  const [allowedIps, setAllowedIps] = useState('');
  const [rateLimitMin, setRateLimitMin] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/api/keys')
      .then(({ data }) => {
        if (data?.success) setKeys(data.keys || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openCreateModal = () => {
    setName('');
    setAllowedIps('');
    setRateLimitMin('');
    setShowModal(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Informe um nome para a chave.');
      return;
    }
    try {
      await api.post('/api/keys', {
        name: name.trim(),
        allowedIps: allowedIps
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        ...(rateLimitMin ? { rateLimitMin: Number(rateLimitMin) } : {}),
      });
      toast.success('Chave de API criada.');
      setShowModal(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar chave.');
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/keys/${id}`);
    toast.success('Chave revogada.');
    load();
  };

  const copyKey = (val: string) => {
    navigator.clipboard.writeText(val);
    toast.success('Chave copiada para a área de transferência.');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Chaves de Acesso (API B2B)
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Gere e gerencie chaves `x-api-key` com controle de IPs permitidos e limite por minuto.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          Adicionar Chave
        </button>
      </div>

      <div className="bg-white border border-anavel-border rounded-3xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-5 py-3.5">Nome</th>
                <th className="px-5 py-3.5">Chave (`x-api-key`)</th>
                <th className="px-5 py-3.5">Chamadas</th>
                <th className="px-5 py-3.5">Último Uso</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    Carregando...
                  </td>
                </tr>
              ) : keys.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                    Nenhuma chave gerada ainda. Clique em <strong>Adicionar Chave</strong> para começar.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-800 flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-anavel-blue" />
                      {k.name}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-700">
                      <div className="flex items-center gap-2">
                        <span>
                          {k.key.slice(0, 18)}...{k.key.slice(-6)}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyKey(k.key)}
                          className="p-1 rounded hover:bg-slate-100 text-slate-500"
                          aria-label="Copiar chave"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono">{k.totalCalls}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">{formatDateTime(k.lastUsedAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(k.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Revogar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Adicionar Chave */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-extrabold text-anavel-blueDark">Nova Chave de API</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure nome, restrição opcional de IPs e limite por minuto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome da Chave *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Identificação da integração"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  IPs Permitidos (opcional, separados por vírgula)
                </label>
                <input
                  type="text"
                  value={allowedIps}
                  onChange={(e) => setAllowedIps(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Limite de requisições por minuto (opcional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={rateLimitMin}
                  onChange={(e) => setRateLimitMin(e.target.value)}
                  placeholder="Padrão do sistema"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" />
                  Gerar Chave
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
