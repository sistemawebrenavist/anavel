import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/masks';

export default function GerenciarApi() {
  const [keys, setKeys] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [allowedIps, setAllowedIps] = useState('');
  const [rateLimitMin, setRateLimitMin] = useState('60');
  const [loading, setLoading] = useState(true);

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/keys', {
        name: name.trim() || 'Chave de Integração B2B',
        allowedIps: allowedIps
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        rateLimitMin: Number(rateLimitMin || 60),
      });
      toast.success('Chave de API criada.');
      setName('');
      setAllowedIps('');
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Chaves de Acesso (API B2B)
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Gere e gerencie chaves `x-api-key` com controle de IPs permitidos e limite por minuto.
        </p>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-anavel-border rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nome da Chave</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: ERP Loja Principal"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">IPs Permitidos (opcional)</label>
          <input
            type="text"
            value={allowedIps}
            onChange={(e) => setAllowedIps(e.target.value)}
            placeholder="187.10.20.30, 200.1.2.3"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Limite / minuto</label>
          <input
            type="number"
            min={1}
            max={600}
            value={rateLimitMin}
            onChange={(e) => setRateLimitMin(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          Gerar Nova Chave
        </button>
      </form>

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Chave (`x-api-key`)</th>
                <th className="px-4 py-3">Chamadas</th>
                <th className="px-4 py-3">Último Uso</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Carregando...</td></tr>
              ) : keys.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Nenhuma chave gerada ainda.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id}>
                    <td className="px-4 py-3 font-semibold text-slate-800 flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-anavel-blue" />
                      {k.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      <div className="flex items-center gap-2">
                        <span>{k.key.slice(0, 18)}...{k.key.slice(-6)}</span>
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
                    <td className="px-4 py-3 font-mono">{k.totalCalls}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{formatDateTime(k.lastUsedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(k.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 font-semibold"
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
    </div>
  );
}
