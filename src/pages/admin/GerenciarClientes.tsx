import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  KeyRound,
  LogIn,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/masks';
import { CompanyUsersModal } from '../../components/admin/CompanyUsersModal';
import { CompanyApiKeysModal } from '../../components/admin/CompanyApiKeysModal';
import { CompanyStatementModal } from '../../components/admin/CompanyStatementModal';

export default function GerenciarClientes() {
  const navigate = useNavigate();
  const { startImpersonation } = useAuth();

  const [companies, setCompanies] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Modal Novo Associado
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{
    razaoSocial: string;
    email: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [newCompany, setNewCompany] = useState({
    razaoSocial: '',
    nomeFantasia: '',
    cnpjCpf: '',
    email: '',
    telefone: '',
    cidade: '',
    estado: '',
    accountType: '',
    creditsBalance: '',
    creditLimit: '',
    billingDueDate: '',
    adminName: '',
    adminPassword: '',
  });

  // Modal Editar Associado (3 Abas: Cadastro | Produtos & Tarifas | Cobrança & Limites)
  const [editing, setEditing] = useState<any | null>(null);
  const [editTab, setEditTab] = useState<'cadastro' | 'products' | 'billing'>('cadastro');
  const [editRazaoSocial, setEditRazaoSocial] = useState('');
  const [editNomeFantasia, setEditNomeFantasia] = useState('');
  const [editCnpjCpf, setEditCnpjCpf] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTelefone, setEditTelefone] = useState('');
  const [editCidade, setEditCidade] = useState('');
  const [editEstado, setEditEstado] = useState('');
  const [editAccountType, setEditAccountType] = useState('');
  const [editCreditLimit, setEditCreditLimit] = useState('');
  const [editBillingDueDate, setEditBillingDueDate] = useState('');
  const [editIsUnlimited, setEditIsUnlimited] = useState(false);
  const [editIsActive, setEditIsActive] = useState(true);
  const [editAllowedProducts, setEditAllowedProducts] = useState<string[]>(['ALL']);
  const [editCustomPrices, setEditCustomPrices] = useState<Record<string, string>>({});

  // Modal Ajuste de Saldo
  const [creditCompany, setCreditCompany] = useState<any | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditDesc, setCreditDesc] = useState('');

  // Modais Avançados (paridade Renacred)
  const [usersModalCompany, setUsersModalCompany] = useState<any | null>(null);
  const [apiKeysModalCompany, setApiKeysModalCompany] = useState<any | null>(null);
  const [statementModalCompany, setStatementModalCompany] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/api/admin/companies'), api.get('/api/admin/products')])
      .then(([cRes, pRes]) => {
        if (cRes.data?.success) setCompanies(cRes.data.companies || []);
        if (pRes.data?.success) setProducts(pRes.data.products || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const closeMenu = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.actions-menu-root')) {
        setOpenMenuId(null);
      }
    };
    if (openMenuId) document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, [openMenuId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/companies', {
        ...newCompany,
        accountType: newCompany.accountType || null,
        creditsBalance: newCompany.creditsBalance ? Number(newCompany.creditsBalance) : 0,
        creditLimit: newCompany.creditLimit ? Number(newCompany.creditLimit) : 0,
        billingDueDate: newCompany.billingDueDate ? Number(newCompany.billingDueDate) : null,
      });
      toast.success('Associado cadastrado com sucesso.');
      setCreatedCredentials({
        razaoSocial: newCompany.razaoSocial,
        email: newCompany.email,
        password: newCompany.adminPassword,
      });
      setShowCreateModal(false);
      setNewCompany({
        razaoSocial: '',
        nomeFantasia: '',
        cnpjCpf: '',
        email: '',
        telefone: '',
        cidade: '',
        estado: '',
        accountType: '',
        creditsBalance: '',
        creditLimit: '',
        billingDueDate: '',
        adminName: '',
        adminPassword: '',
      });
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao cadastrar associado.');
    }
  };

  const openEdit = (c: any) => {
    setOpenMenuId(null);
    setEditing(c);
    setEditTab('cadastro');
    setEditRazaoSocial(c.razaoSocial || '');
    setEditNomeFantasia(c.nomeFantasia || '');
    setEditCnpjCpf(c.cnpjCpf || '');
    setEditEmail(c.email || '');
    setEditTelefone(c.telefone || '');
    setEditCidade(c.cidade || '');
    setEditEstado(c.estado || '');
    setEditAccountType(c.accountType || '');
    setEditCreditLimit(c.creditLimit ? String(c.creditLimit) : '');
    setEditBillingDueDate(c.billingDueDate ? String(c.billingDueDate) : '');
    setEditIsUnlimited(Boolean(c.isUnlimited));
    setEditIsActive(c.isActive !== false);
    setEditAllowedProducts(Array.isArray(c.allowedProducts) ? c.allowedProducts : ['ALL']);
    const prices: Record<string, string> = {};
    if (c.customPrices && typeof c.customPrices === 'object') {
      for (const [k, v] of Object.entries(c.customPrices)) {
        prices[k] = String(v);
      }
    }
    setEditCustomPrices(prices);
  };

  const toggleProductPermission = (code: string) => {
    setEditAllowedProducts((prev) => {
      if (prev.includes('ALL')) {
        return products.map((p) => p.code).filter((c) => c !== code);
      }
      if (prev.includes(code)) {
        return prev.filter((c) => c !== code);
      }
      return [...prev, code];
    });
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const cleanPrices: Record<string, number> = {};
    for (const [k, v] of Object.entries(editCustomPrices)) {
      if (v !== '' && !isNaN(Number(v))) cleanPrices[k] = Number(v);
    }

    try {
      await api.put(`/api/admin/companies/${editing.id}`, {
        razaoSocial: editRazaoSocial,
        nomeFantasia: editNomeFantasia || null,
        cnpjCpf: editCnpjCpf,
        email: editEmail,
        telefone: editTelefone || null,
        cidade: editCidade || null,
        estado: editEstado || null,
        accountType: editAccountType || null,
        creditLimit: Number(editCreditLimit || 0),
        billingDueDate: editBillingDueDate ? Number(editBillingDueDate) : null,
        isUnlimited: editIsUnlimited,
        isActive: editIsActive,
        allowedProducts: editAllowedProducts.length > 0 ? editAllowedProducts : ['ALL'],
        customPrices: Object.keys(cleanPrices).length > 0 ? cleanPrices : null,
      });
      toast.success('Parâmetros do associado atualizados.');
      setEditing(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao atualizar associado.');
    }
  };

  const handleAdjustCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditCompany) return;
    try {
      await api.post(`/api/admin/companies/${creditCompany.id}/credits`, {
        amount: Number(creditAmount),
        description: creditDesc,
      });
      toast.success('Saldo atualizado.');
      setCreditCompany(null);
      setCreditAmount('');
      setCreditDesc('');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao ajustar saldo.');
    }
  };

  const handleImpersonate = async (c: any) => {
    setOpenMenuId(null);
    try {
      const { data } = await api.post(`/api/admin/companies/${c.id}/impersonate`);
      if (data?.success && data.token && data.user) {
        startImpersonation(data.token, data.user);
        toast.success(`Acessando portal como ${c.razaoSocial}.`);
        navigate('/dashboard', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível acessar como este associado.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/api/admin/companies/${deleteTarget.id}`);
      toast.success('Associado excluído.');
      setDeleteTarget(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao excluir associado.');
    }
  };

  const filtered = companies.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.razaoSocial?.toLowerCase().includes(q) ||
      c.cnpjCpf?.includes(q.replace(/\D/g, '')) ||
      c.email?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Users className="w-7 h-7 text-anavel-blue" />
            Associados & Tarifas
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Gerencie lojistas associados, usuários, chaves de API, extratos, tarifas customizadas e créditos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar empresa, CNPJ ou e-mail..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-64 focus:border-anavel-blue outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Novo Associado
          </button>
        </div>
      </div>

      {/* Tabela de Associados */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs">
        <div className="overflow-x-visible">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Associado</th>
                <th className="px-4 py-3.5">Cidade/UF</th>
                <th className="px-4 py-3.5">Modalidade</th>
                <th className="px-4 py-3.5 text-right">Saldo / Limite</th>
                <th className="px-4 py-3.5 text-right">Consultas</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Carregando associados...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Nenhum associado encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-anavel-blue shrink-0" />
                        {c.razaoSocial}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {c.cnpjCpf} · {c.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {c.cidade && c.estado ? `${c.cidade}/${c.estado}` : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.isUnlimited
                            ? 'bg-slate-100 text-slate-700'
                            : c.accountType === 'POST_PAID'
                            ? 'bg-anavel-blueSoft text-anavel-blue'
                            : c.accountType === 'TRIAL'
                            ? 'bg-amber-50 text-anavel-goldDark'
                            : c.accountType === 'PRE_PAID'
                            ? 'bg-anavel-greenSoft text-anavel-green'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {c.isUnlimited
                          ? 'Matriz Ilimitada'
                          : c.accountType === 'POST_PAID'
                          ? `Pós-pago${c.billingDueDate ? ` (dia ${c.billingDueDate})` : ''}`
                          : c.accountType === 'TRIAL'
                          ? 'Teste Grátis'
                          : c.accountType === 'PRE_PAID'
                          ? 'Pré-pago'
                          : 'Não definida'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                      {c.isUnlimited ? 'Ilimitado' : formatCurrency(c.creditsBalance)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono">{c._count?.queries || 0}</td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          c.isActive ? 'bg-anavel-greenSoft text-anavel-green' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {c.isActive ? 'Ativo' : 'Bloqueado'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5 relative actions-menu-root">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold hover:bg-blue-100"
                        >
                          <SlidersHorizontal className="w-3 h-3" /> Configurar
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                        >
                          Mais <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {openMenuId === c.id && (
                          <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-40 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setCreditCompany(c);
                                setCreditAmount('');
                                setCreditDesc('');
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Wallet className="w-3.5 h-3.5 text-anavel-green" /> Ajustar Saldo / Crédito
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setUsersModalCompany(c);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <UserCog className="w-3.5 h-3.5 text-anavel-blue" /> Usuários & Senhas
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setApiKeysModalCompany(c);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-anavel-blue" /> Chaves de API B2B
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setStatementModalCompany(c);
                              }}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" /> Extrato de Consumo
                            </button>
                            {!c.isUnlimited && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleImpersonate(c)}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50"
                                >
                                  <LogIn className="w-3.5 h-3.5" /> Acessar como Associado
                                </button>
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(c);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Excluir Associado
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar Novo Associado */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-anavel-blueDark">Cadastrar Novo Associado</h2>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                placeholder="Razão Social *"
                value={newCompany.razaoSocial}
                onChange={(e) => setNewCompany((f) => ({ ...f, razaoSocial: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
                required
              />
              <input
                type="text"
                placeholder="Nome Fantasia"
                value={newCompany.nomeFantasia}
                onChange={(e) => setNewCompany((f) => ({ ...f, nomeFantasia: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                placeholder="CNPJ / CPF *"
                value={newCompany.cnpjCpf}
                onChange={(e) => setNewCompany((f) => ({ ...f, cnpjCpf: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
                required
              />
              <input
                type="email"
                placeholder="E-mail de acesso *"
                value={newCompany.email}
                onChange={(e) => setNewCompany((f) => ({ ...f, email: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
                required
              />
              <input
                type="text"
                placeholder="Telefone / WhatsApp"
                value={newCompany.telefone}
                onChange={(e) => setNewCompany((f) => ({ ...f, telefone: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Cidade"
                  value={newCompany.cidade}
                  onChange={(e) => setNewCompany((f) => ({ ...f, cidade: e.target.value }))}
                  className="col-span-2 px-3 py-2 rounded-xl border border-slate-300"
                />
                <input
                  type="text"
                  maxLength={2}
                  placeholder="UF"
                  value={newCompany.estado}
                  onChange={(e) => setNewCompany((f) => ({ ...f, estado: e.target.value.toUpperCase() }))}
                  className="px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase"
                />
              </div>
              <select
                value={newCompany.accountType}
                onChange={(e) => setNewCompany((f) => ({ ...f, accountType: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Modalidade (opcional)...</option>
                <option value="PRE_PAID">Pré-pago</option>
                <option value="POST_PAID">Pós-pago</option>
                <option value="TRIAL">Teste Grátis</option>
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Saldo inicial (R$)"
                value={newCompany.creditsBalance}
                onChange={(e) => setNewCompany((f) => ({ ...f, creditsBalance: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
              <input
                type="text"
                placeholder="Nome do responsável"
                value={newCompany.adminName}
                onChange={(e) => setNewCompany((f) => ({ ...f, adminName: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="password"
                placeholder="Senha inicial (mín. 6 caracteres) *"
                minLength={6}
                autoComplete="new-password"
                value={newCompany.adminPassword}
                onChange={(e) => setNewCompany((f) => ({ ...f, adminPassword: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
                required
              />
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white font-bold"
                >
                  Cadastrar Associado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Credenciais Geradas */}
      {createdCredentials && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-anavel-blueDark">Associado Criado com Sucesso</h2>
              <button type="button" onClick={() => setCreatedCredentials(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Copie as credenciais iniciais abaixo para enviar para <strong>{createdCredentials.razaoSocial}</strong>:
            </p>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs space-y-1.5">
              <p>
                <span className="text-slate-500">Portal:</span> https://anavel.com.br/login
              </p>
              <p>
                <span className="text-slate-500">E-mail:</span> {createdCredentials.email}
              </p>
              <p>
                <span className="text-slate-500">Senha:</span> {createdCredentials.password}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const txt = `Acesso ANAVEL\nPortal: https://anavel.com.br/login\nE-mail: ${createdCredentials.email}\nSenha: ${createdCredentials.password}`;
                  navigator.clipboard.writeText(txt);
                  setCopiedCreds(true);
                  toast.success('Credenciais copiadas.');
                  setTimeout(() => setCopiedCreds(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue text-white text-xs font-bold"
              >
                {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCreds ? 'Copiado!' : 'Copiar Credenciais'}
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Configurar Associado (3 Abas: Cadastro | Produtos & Tarifas | Cobrança & Limites) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-anavel-blueDark">{editing.razaoSocial}</h2>
                <p className="text-xs text-slate-500 font-mono">{editing.cnpjCpf}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Abas */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
              {[
                { id: 'cadastro', label: '1. Dados Cadastrais' },
                { id: 'products', label: '2. Produtos & Tarifas' },
                { id: 'billing', label: '3. Cobrança & Limites' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEditTab(t.id as any)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    editTab === t.id
                      ? 'bg-anavel-blue text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Aba 1: Cadastro */}
            {editTab === 'cadastro' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Razão Social</label>
                  <input
                    type="text"
                    value={editRazaoSocial}
                    onChange={(e) => setEditRazaoSocial(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Nome Fantasia</label>
                  <input
                    type="text"
                    value={editNomeFantasia}
                    onChange={(e) => setEditNomeFantasia(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">CNPJ / CPF</label>
                  <input
                    type="text"
                    value={editCnpjCpf}
                    onChange={(e) => setEditCnpjCpf(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    value={editTelefone}
                    onChange={(e) => setEditTelefone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block font-semibold text-slate-600 mb-1">Cidade</label>
                    <input
                      type="text"
                      value={editCidade}
                      onChange={(e) => setEditCidade(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">UF</label>
                    <input
                      type="text"
                      maxLength={2}
                      value={editEstado}
                      onChange={(e) => setEditEstado(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 pt-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editIsActive}
                      onChange={(e) => setEditIsActive(e.target.checked)}
                      className="w-4 h-4 accent-anavel-green"
                    />
                    Empresa Ativa (desmarque para bloquear acesso)
                  </label>
                </div>
              </div>
            )}

            {/* Aba 2: Produtos & Tarifas Customizadas (100% dinâmico do banco) */}
            {editTab === 'products' && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-700">Produtos Liberados & Preços Customizados</p>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-anavel-blue">
                    <input
                      type="checkbox"
                      checked={editAllowedProducts.includes('ALL')}
                      onChange={(e) =>
                        setEditAllowedProducts(e.target.checked ? ['ALL'] : products.map((p) => p.code))
                      }
                      className="accent-anavel-blue"
                    />
                    Liberar todos os produtos
                  </label>
                </div>

                {products.length === 0 ? (
                  <p className="text-slate-500 p-4 rounded-xl bg-slate-50 text-center">
                    Nenhum produto cadastrado ainda em Produtos & Custos.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {products.map((p) => {
                      const allowed = editAllowedProducts.includes('ALL') || editAllowedProducts.includes(p.code);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200"
                        >
                          <label className="flex items-center gap-2 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allowed}
                              onChange={() => toggleProductPermission(p.code)}
                              className="w-4 h-4 accent-anavel-green"
                            />
                            <span className="font-mono font-bold text-anavel-blue">[{p.code}]</span>
                            <span className="font-semibold text-slate-800">{p.name}</span>
                            <span className="text-slate-400">(Padrão: {formatCurrency(p.salePrice)})</span>
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Tarifa padrão"
                            value={editCustomPrices[p.code] || ''}
                            onChange={(e) =>
                              setEditCustomPrices((prev) => ({ ...prev, [p.code]: e.target.value }))
                            }
                            className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Aba 3: Cobrança & Limites */}
            {editTab === 'billing' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Modalidade</label>
                  <select
                    value={editAccountType}
                    onChange={(e) => setEditAccountType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Não definida</option>
                    <option value="PRE_PAID">Pré-pago</option>
                    <option value="POST_PAID">Pós-pago</option>
                    <option value="TRIAL">Teste Grátis</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Limite Pós-pago (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editCreditLimit}
                    onChange={(e) => setEditCreditLimit(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Dia Vencimento</label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={editBillingDueDate}
                    onChange={(e) => setEditBillingDueDate(e.target.value)}
                    placeholder="Ex: 10"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div className="sm:col-span-3 pt-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editIsUnlimited}
                      onChange={(e) => setEditIsUnlimited(e.target.checked)}
                      className="w-4 h-4 accent-anavel-blue"
                    />
                    Conta Ilimitada (não debita saldo nas consultas)
                  </label>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
              >
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajuste de Saldo */}
      {creditCompany && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-anavel-blueDark">
                Ajustar Saldo — {creditCompany.razaoSocial}
              </h2>
              <button type="button" onClick={() => setCreditCompany(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleAdjustCredit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Valor (positivo credita, negativo debita)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="Ex: 100.00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Descrição</label>
                <input
                  type="text"
                  value={creditDesc}
                  onChange={(e) => setCreditDesc(e.target.value)}
                  placeholder="Motivo do ajuste"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreditCompany(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white font-bold"
                >
                  Aplicar Ajuste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Exclusão */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-extrabold text-red-700">Excluir Associado</h2>
            <p className="text-xs text-slate-600">
              Tem certeza que deseja excluir permanentemente <strong>{deleteTarget.razaoSocial}</strong> (
              {deleteTarget.cnpjCpf})? Esta ação remove os usuários e chaves de API da empresa.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modais Avançados */}
      <CompanyUsersModal
        company={usersModalCompany}
        onClose={() => setUsersModalCompany(null)}
        onUpdated={load}
      />
      <CompanyApiKeysModal company={apiKeysModalCompany} onClose={() => setApiKeysModalCompany(null)} />
      <CompanyStatementModal company={statementModalCompany} onClose={() => setStatementModalCompany(null)} />
    </div>
  );
}
