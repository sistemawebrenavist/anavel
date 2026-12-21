import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/masks';

interface CompanyApiKeysModalProps {
  company: any | null;
  onClose: () => void;
}

export const CompanyApiKeysModal: React.FC<CompanyApiKeysModalProps> = ({ company, onClose }) => {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const apiBase = import.meta.env.VITE_API_URL || 'https://api.anavel.com.br';

  const load = () => {
    if (!company?.id) return;
    setLoading(true);
    api
      .get(`/api/admin/companies/${company.id}/api-keys`)
      .then(({ data }) => {
        if (data?.success) setKeys(data.keys || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (company?.id) {
      setKeyName('');
      load();
    }
  }, [company?.id]);

  if (!company) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post(`/api/admin/companies/${company.id}/api-keys`, {
        name: keyName.trim() || 'Chave API B2B',
      });
      toast.success('Chave de API gerada.');
      setKeyName('');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao gerar chave.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      await api.delete(`/api/admin/api-keys/${id}`);
      toast.success('Chave revogada.');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao revogar chave.');
    }
  };

  const copy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copiado para a área de transferência.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-anavel-blueSoft flex items-center justify-center text-anavel-blue">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-anavel-blueDark">Chaves de API B2B</h2>
              <p className="text-xs text-slate-500">{company.razaoSocial}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="Nome da nova chave (opcional)"
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Gerar Nova Chave
          </button>
        </form>

        <div className="space-y-3">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-8">Carregando chaves...</p>
          ) : keys.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">Nenhuma chave cadastrada para esta empresa.</p>
          ) : (
            keys.map((k) => (
              <div key={k.id} className="p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{k.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-500">{k.totalCalls} chamadas</span>
                    <button
                      type="button"
                      onClick={() => handleRevoke(k.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-red-600 hover:bg-red-50 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Revogar
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700">
                  <span className="truncate">{k.key}</span>
                  <button
                    type="button"
                    onClick={() => copy(k.key, k.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-sans font-bold text-anavel-blue shrink-0"
                  >
                    {copiedId === k.id ? <Check className="w-3 h-3 text-anavel-green" /> : <Copy className="w-3 h-3" />}
                    Copiar
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  POST {apiBase}/v1/consulta/{'{slug}'} · Header x-api-key · Último uso: {formatDateTime(k.lastUsedAt)}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
