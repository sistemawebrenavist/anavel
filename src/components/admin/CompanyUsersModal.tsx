import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/masks';

interface CompanyUsersModalProps {
  company: any | null;
  onClose: () => void;
  onUpdated?: () => void;
}

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%&*';
  let pass = 'Anv!';
  for (let i = 0; i < 3; i++) pass += upper[Math.floor(Math.random() * upper.length)];
  for (let i = 0; i < 2; i++) pass += nums[Math.floor(Math.random() * nums.length)];
  for (let i = 0; i < 2; i++) pass += lower[Math.floor(Math.random() * lower.length)];
  pass += syms[Math.floor(Math.random() * syms.length)];
  return pass;
}

export const CompanyUsersModal: React.FC<CompanyUsersModalProps> = ({ company, onClose, onUpdated }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);

  const [editingPassId, setEditingPassId] = useState<string | null>(null);
  const [passDraft, setPassDraft] = useState('');
  const [showEditPass, setShowEditPass] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadUsers = () => {
    if (!company?.id) return;
    setLoading(true);
    api
      .get(`/api/admin/companies/${company.id}/users`)
      .then(({ data }) => {
        if (data?.success) setUsers(data.users || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (company?.id) {
      setShowCreate(false);
      setEditingPassId(null);
      loadUsers();
    }
  }, [company?.id]);

  if (!company) return null;

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copiado para a área de transferência.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleStatus = async (u: any) => {
    try {
      await api.put(`/api/admin/users/${u.id}/status`, { isActive: !u.isActive });
      toast.success(u.isActive ? 'Usuário desativado.' : 'Usuário reativado.');
      loadUsers();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao alterar status.');
    }
  };

  const handleUpdatePassword = async (u: any) => {
    if (passDraft.trim().length < 6) {
      toast.error('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    try {
      await api.put(`/api/admin/users/${u.id}/password`, { newPassword: passDraft.trim() });
      toast.success('Senha atualizada com sucesso.');
      setEditingPassId(null);
      setPassDraft('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao atualizar senha.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post(`/api/admin/companies/${company.id}/users`, {
        name: newName,
        email: newEmail,
        password: newPassword,
      });
      toast.success('Usuário criado com sucesso.');
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setShowCreate(false);
      loadUsers();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar usuário.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-anavel-blueSoft flex items-center justify-center text-anavel-blue">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-anavel-blueDark">Usuários & Senhas</h2>
              <p className="text-xs text-slate-500">{company.razaoSocial}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Adicionar Usuário
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showCreate && (
          <form onSubmit={handleCreateUser} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <h3 className="text-xs font-bold text-anavel-blueDark">Novo Usuário da Empresa</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome completo *"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                required
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="E-mail de acesso *"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                required
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Senha (mín. 6 caracteres) *"
                  minLength={6}
                  autoComplete="new-password"
                  className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showNewPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewPassword(generateStrongPassword());
                  setShowNewPass(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Gerar Senha
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
              >
                Salvar Usuário
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-8">Carregando usuários...</p>
          ) : users.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">Nenhum usuário cadastrado.</p>
          ) : (
            users.map((u) => (
              <div key={u.id} className="p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{u.name}</span>
                      {u.isSuperAdmin && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-anavel-goldDark text-[10px] font-bold">
                          SuperAdmin
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.isActive ? 'bg-anavel-greenSoft text-anavel-green' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {u.isActive ? 'Ativo' : 'Desativado'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {u.email} · Último acesso: {formatDateTime(u.lastLogin)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPassId(editingPassId === u.id ? null : u.id);
                        setPassDraft('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-anavel-blueSoft text-anavel-blue text-xs font-semibold"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Redefinir Senha
                    </button>
                    {!u.isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                          u.isActive
                            ? 'bg-red-50 text-red-600 hover:bg-red-100'
                            : 'bg-anavel-greenSoft text-anavel-green'
                        }`}
                      >
                        {u.isActive ? <ShieldAlert className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                        {u.isActive ? 'Desativar' : 'Reativar'}
                      </button>
                    )}
                  </div>
                </div>

                {editingPassId === u.id && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showEditPass ? 'text' : 'password'}
                        value={passDraft}
                        onChange={(e) => setPassDraft(e.target.value)}
                        placeholder="Nova senha (mín. 6 caracteres)"
                        autoComplete="new-password"
                        className="w-full pl-8 pr-9 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {showEditPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPassDraft(generateStrongPassword());
                        setShowEditPass(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Gerar
                    </button>
                    {passDraft && (
                      <button
                        type="button"
                        onClick={() => copyText(`E-mail: ${u.email}\nSenha: ${passDraft}`, u.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === u.id ? <Check className="w-3.5 h-3.5 text-anavel-green" /> : <Copy className="w-3.5 h-3.5" />}
                        Copiar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdatePassword(u)}
                      className="px-4 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
                    >
                      Salvar Senha
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
