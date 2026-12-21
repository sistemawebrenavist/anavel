import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';

export default function ConfiguracoesCliente() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [telefone, setTelefone] = useState(user?.company?.telefone || '');
  const [cidade, setCidade] = useState(user?.company?.cidade || '');
  const [estado, setEstado] = useState(user?.company?.estado || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/api/auth/profile', { name, telefone, cidade, estado });
      await refreshUser();
      toast.success('Dados cadastrais atualizados.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar perfil.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/api/auth/password', { currentPassword, newPassword });
      toast.success('Senha alterada com sucesso.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao alterar senha.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Configurações da Conta
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Atualize seus dados cadastrais (Cidade/UF aparecem no aviso de colaboração do banco compartilhado) e sua senha.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-anavel-border rounded-3xl p-6 space-y-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-anavel-blueDark">Dados do Associado</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nome</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome completo"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone / WhatsApp</label>
              <input
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cidade</label>
              <input
                type="text"
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Cidade"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">UF</label>
              <input
                type="text"
                maxLength={2}
                value={estado}
                onChange={(e) => setEstado(e.target.value.toUpperCase())}
                placeholder="UF"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:border-anavel-blue outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
          >
            Salvar Alterações
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-anavel-border rounded-3xl p-6 space-y-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-anavel-blueDark">Alterar Senha</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Senha Atual</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nova Senha (mín. 8 caracteres)</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-anavel-blue outline-none"
                required
                minLength={8}
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
          >
            Atualizar Senha
          </button>
        </form>
      </div>
    </div>
  );
}
