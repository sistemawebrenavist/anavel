import React, { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { toast } from 'sonner';
import ConfiguracoesCliente from '../assinante/ConfiguracoesCliente';
import { api } from '../../services/api';

export default function ConfiguracoesAdmin() {
  const [settings, setSettings] = useState({
    support_email: '',
    support_whatsapp: '',
    company_legal_name: '',
    company_cnpj: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/api/admin/settings').then(({ data }) => {
      if (data?.success && data.settings) {
        setSettings((prev) => ({
          support_email: data.settings.support_email || prev.support_email,
          support_whatsapp: data.settings.support_whatsapp || prev.support_whatsapp,
          company_legal_name: data.settings.company_legal_name || prev.company_legal_name,
          company_cnpj: data.settings.company_cnpj || prev.company_cnpj,
        }));
      }
    });
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/admin/settings', { settings });
      toast.success('Configurações institucionais salvas no banco de dados.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <ConfiguracoesCliente />

      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-anavel-blueDark flex items-center gap-2">
              <Settings className="w-4 h-4 text-anavel-blue" />
              Configurações Institucionais da Plataforma
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dados públicos exibidos no rodapé, suporte e telas de cadastro (armazenados no banco de dados).
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : 'Salvar Plataforma'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Razão Social Operadora</label>
            <input
              type="text"
              value={settings.company_legal_name}
              onChange={(e) => setSettings((s) => ({ ...s, company_legal_name: e.target.value }))}
              placeholder="Razão social"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">CNPJ Institucional</label>
            <input
              type="text"
              value={settings.company_cnpj}
              onChange={(e) => setSettings((s) => ({ ...s, company_cnpj: e.target.value }))}
              placeholder="00.000.000/0000-00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail de Suporte</label>
            <input
              type="email"
              value={settings.support_email}
              onChange={(e) => setSettings((s) => ({ ...s, support_email: e.target.value }))}
              placeholder="suporte@dominio.com.br"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:border-anavel-blue outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp de Suporte</label>
            <input
              type="text"
              value={settings.support_whatsapp}
              onChange={(e) => setSettings((s) => ({ ...s, support_whatsapp: e.target.value }))}
              placeholder="(00) 00000-0000"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:border-anavel-blue outline-none"
            />
          </div>
        </div>
      </form>
    </div>
  );
}
