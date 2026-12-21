import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

export default function GerenciarClientes() {
  const [companies, setCompanies] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal Novo Associado
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    cnpjCpf: '',
    razaoSocial: '',
    nomeFantasia: '',
    email: '',
    telefone: '',
    cidade: '',
    estado: '',
    accountType: '',
    creditsBalance: '',
    creditLimit: '',
    billingDueDate: '',
    adminPassword: '',
  });

  // Modal Edição 3 Abas (Padrão Renacred: Cadastro | Produtos & Preços | Faturamento)
  const [editing, setEditing] = useState<any | null>(null);
  const [editTab, setEditTab] = useState<'cadastro' | 'products' | 'billing'>('cadastro');
  const [editData, setEditData] = useState<any>({});
  const [selectedProducts, setSelectedProducts] = useState<string[]>(['ALL']);
  const [customPrices, setCustomPrices] = useState<Record<string, string>>({});

  // Modal Ajuste de Crédito
  const [creditTarget, setCreditTarget] = useState<any | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditDesc, setCreditDesc] = useState('');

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

  const filtered = companies.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.razaoSocial.toLowerCase().includes(q) ||
      (c.nomeFantasia || '').toLowerCase().includes(q) ||
      c.cnpjCpf.includes(q.replace(/\D/g, '')) ||
      c.email.toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/companies', {
        ...form,
        creditsBalance: Number(form.creditsBalance || 0),
        creditLimit: Number(form.creditLimit || 0),
        billingDueDate: Number(form.billingDueDate || 10),
      });
      toast.success('Associado cadastrado com sucesso.');
      setShowCreate(false);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar associado.');
    }
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setEditTab('cadastro');
    setEditData({
      razaoSocial: c.razaoSocial,
      nomeFantasia: c.nomeFantasia || '',
      telefone: c.telefone || '',
      cidade: c.cidade || '',
      estado: c.estado || '',
      accountType: c.accountType,
      creditLimit: String(c.creditLimit || 0),
      billingDueDate: String(c.billingDueDate || 10),
      monthlyRequestLimit: String(c.monthlyRequestLimit || 0),
      rateLimitPerMinute: String(c.rateLimitPerMinute || 60),
      isUnlimited: Boolean(c.isUnlimited),
      isActive: c.isActive !== false,
    });
    setSelectedProducts(Array.isArray(c.allowedProducts) && c.allowedProducts.length > 0 ? c.allowedProducts : ['ALL']);
    const cp: Record<string, string> = {};
    if (c.customPrices && typeof c.customPrices === 'object') {
      Object.entries(c.customPrices).forEach(([k, v]) => {
        cp[k] = String(v);
      });
    }
    setCustomPrices(cp);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const numericPrices: Record<string, number> = {};
    Object.entries(customPrices).forEach(([k, v]) => {
      const n = Number(String(v).replace(',', '.'));
      if (!isNaN(n) && v !== '') numericPrices[k] = n;
    });

    try {
      await api.put(`/api/admin/companies/${editing.id}`, {
        ...editData,
        creditLimit: Number(editData.creditLimit || 0),
        billingDueDate: Number(editData.billingDueDate || 10),
        monthlyRequestLimit: Number(editData.monthlyRequestLimit || 0),
        rateLimitPerMinute: Number(editData.rateLimitPerMinute || 60),
        allowedProducts: selectedProducts,
        customPrices: Object.keys(numericPrices).length > 0 ? numericPrices : null,
      });
      toast.success('Associado atualizado.');
      setEditing(null);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao atualizar associado.');
    }
  };

  const handleAdjustCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditTarget) return;
    const val = Number(creditAmount.replace(',', '.'));
    if (isNaN(val) || val === 0) {
      toast.error('Informe um valor diferente de zero.');
      return;
    }
    await api.post(`/api/admin/companies/${creditTarget.id}/credits`, {
      amount: val,
      description: creditDesc,
    });
    toast.success('Saldo ajustado com sucesso.');
    setCreditTarget(null);
    setCreditAmount('');
    load();
  };

  const handleDelete = async (c: any) => {
    if (!window.confirm(`Excluir o associado "${c.razaoSocial}" permanentemente?`)) return;
    try {
      await api.delete(`/api/admin/companies/${c.id}`);
      toast.success('Associado excluído.');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível excluir.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho (Layout Renacred + Design System ANAVEL) */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Users className="w-7 h-7 text-anavel-blue" />
            Associados & Tarifas
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Gerencie lojistas associados, produtos liberados, preços customizados, créditos pré-pagos e limites pós-pagos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar empresa, CNPJ ou e-mail..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-64 focus:border-anavel-blue outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Novo Associado
          </button>
        </div>
      </div>

      {/* Tabela de Associados */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Associado</th>
                <th className="px-4 py-3.5">Cidade/UF</th>
                <th className="px-4 py-3.5">Modalidade</th>
                <th className="px-4 py-3.5 text-right">Saldo / Limite</th>
                <th className="px-4 py-3.5 text-center">Consultas</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Carregando associados...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Nenhum associado encontrado.</td></tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-anavel-blue shrink-0" />
                        {c.razaoSocial}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {c.cnpjCpf} · {c.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {c.cidade && c.estado ? `${c.cidade}/${c.estado}` : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {c.isUnlimited
                          ? 'Matriz Ilimitada'
                          : c.accountType === 'POST_PAID'
                          ? `Pós-pago (dia ${c.billingDueDate})`
                          : c.accountType === 'TRIAL'
                          ? 'Trial Grátis'
                          : 'Pré-pago'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      {c.isUnlimited
                        ? 'Ilimitado'
                        : c.accountType === 'POST_PAID'
                        ? formatCurrency(c.creditLimit)
                        : formatCurrency(c.creditsBalance)}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono text-slate-700">
                      {c._count?.queries || 0}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          c.isActive ? 'bg-anavel-greenSoft text-anavel-green' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {c.isActive ? 'Ativo' : 'Bloqueado'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold hover:bg-blue-100"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Configurar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreditTarget(c);
                          setCreditAmount('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-anavel-greenSoft text-anavel-green font-semibold hover:bg-green-100"
                      >
                        <Wallet className="w-3.5 h-3.5" /> Saldo
                      </button>
                      {!c.isUnlimited && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="inline-flex items-center p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                          aria-label="Excluir associado"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Criar Associado */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-anavel-blueDark">Cadastrar Novo Associado</h3>
              <button type="button" onClick={() => setShowCreate(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" placeholder="CNPJ ou CPF" value={form.cnpjCpf} onChange={(e) => setForm((f) => ({ ...f, cnpjCpf: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" required />
              <input type="text" placeholder="Razão Social" value={form.razaoSocial} onChange={(e) => setForm((f) => ({ ...f, razaoSocial: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
              <input type="email" placeholder="E-mail de acesso" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
              <input type="text" placeholder="WhatsApp / Telefone" value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input type="text" placeholder="Cidade (ex: Joinville)" value={form.cidade} onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input type="text" maxLength={2} placeholder="UF (ex: SC)" value={form.estado} onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value.toUpperCase() }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono uppercase" />
              <select value={form.accountType} onChange={(e) => setForm((f) => ({ ...f, accountType: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
                <option value="">Modalidade (opcional)...</option>
                <option value="PRE_PAID">Pré-pago</option>
                <option value="POST_PAID">Pós-pago</option>
                <option value="TRIAL">Trial</option>
              </select>
              <input type="number" step="0.01" placeholder="Saldo inicial (R$)" value={form.creditsBalance} onChange={(e) => setForm((f) => ({ ...f, creditsBalance: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
              <input type="password" minLength={8} placeholder="Senha inicial do usuário (mín. 8)" value={form.adminPassword} onChange={(e) => setForm((f) => ({ ...f, adminPassword: e.target.value }))} className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
              <button type="submit" className="sm:col-span-2 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold">
                Criar Associado
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Configurar Associado (3 Abas — Padrão Renacred) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-anavel-blueDark">{editing.razaoSocial}</h3>
                <p className="text-xs font-mono text-slate-500">{editing.cnpjCpf}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>

            <div className="flex gap-2 border-b border-slate-200 pb-3">
              {[
                { id: 'cadastro', label: 'Cadastro' },
                { id: 'products', label: `Produtos & Preços (${products.length})` },
                { id: 'billing', label: 'Faturamento & Limites' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEditTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                    editTab === t.id ? 'bg-anavel-blue text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {editTab === 'cadastro' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Razão Social</label>
                  <input type="text" value={editData.razaoSocial} onChange={(e) => setEditData((d: any) => ({ ...d, razaoSocial: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Telefone</label>
                  <input type="text" value={editData.telefone} onChange={(e) => setEditData((d: any) => ({ ...d, telefone: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Cidade</label>
                  <input type="text" value={editData.cidade} onChange={(e) => setEditData((d: any) => ({ ...d, cidade: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">UF</label>
                  <input type="text" maxLength={2} value={editData.estado} onChange={(e) => setEditData((d: any) => ({ ...d, estado: e.target.value.toUpperCase() }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase" />
                </div>
                <label className="sm:col-span-2 inline-flex items-center gap-2 font-semibold text-slate-700 pt-1">
                  <input type="checkbox" checked={editData.isActive} onChange={(e) => setEditData((d: any) => ({ ...d, isActive: e.target.checked }))} className="w-4 h-4 accent-anavel-green" />
                  Conta ativa para acesso ao portal e API
                </label>
              </div>
            )}

            {editTab === 'products' && (
              <div className="space-y-3 text-xs">
                <label className="inline-flex items-center gap-2 font-bold text-anavel-blueDark">
                  <input
                    type="checkbox"
                    checked={selectedProducts.includes('ALL')}
                    onChange={(e) => setSelectedProducts(e.target.checked ? ['ALL'] : [])}
                    className="w-4 h-4 accent-anavel-blue"
                  />
                  Liberar todos os produtos ativos
                </label>
                {products.length === 0 ? (
                  <p className="text-slate-500 py-4">Nenhum produto cadastrado no catálogo ainda.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-64 overflow-y-auto">
                    {products.map((p) => {
                      const allowed = selectedProducts.includes('ALL') || selectedProducts.includes(p.code);
                      return (
                        <div key={p.id} className="p-2.5 flex items-center justify-between gap-3">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              disabled={selectedProducts.includes('ALL')}
                              checked={allowed}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedProducts((prev) => [...prev, p.code]);
                                else setSelectedProducts((prev) => prev.filter((x) => x !== p.code));
                              }}
                              className="w-4 h-4 accent-anavel-green"
                            />
                            <span className="font-mono font-bold text-anavel-blue">{p.code}</span>
                            <span className="font-semibold text-slate-800">{p.name}</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400 font-mono">Padrão: {formatCurrency(p.salePrice)}</span>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="Preço custom"
                              value={customPrices[p.code] ?? ''}
                              onChange={(e) => setCustomPrices((prev) => ({ ...prev, [p.code]: e.target.value }))}
                              className="w-24 px-2 py-1 rounded-lg border border-slate-300 font-mono text-xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {editTab === 'billing' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Modalidade</label>
                  <select value={editData.accountType} onChange={(e) => setEditData((d: any) => ({ ...d, accountType: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">
                    <option value="PRE_PAID">Pré-pago</option>
                    <option value="POST_PAID">Pós-pago</option>
                    <option value="TRIAL">Trial</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Limite Pós-pago (R$)</label>
                  <input type="number" step="0.01" value={editData.creditLimit} onChange={(e) => setEditData((d: any) => ({ ...d, creditLimit: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Dia de Vencimento</label>
                  <input type="number" min={1} max={31} value={editData.billingDueDate} onChange={(e) => setEditData((d: any) => ({ ...d, billingDueDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Cota Mensal (0 = ilimitado)</label>
                  <input type="number" min={0} value={editData.monthlyRequestLimit} onChange={(e) => setEditData((d: any) => ({ ...d, monthlyRequestLimit: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600">
                Cancelar
              </button>
              <button type="button" onClick={handleSaveEdit} className="px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold">
                Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajuste de Saldo */}
      {creditTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-anavel-blueDark">Ajustar Saldo — {creditTarget.razaoSocial}</h3>
              <button type="button" onClick={() => setCreditTarget(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Saldo atual: <strong className="font-mono text-slate-800">{formatCurrency(creditTarget.creditsBalance)}</strong>. Use valor positivo para creditar ou negativo para debitar.
            </p>
            <form onSubmit={handleAdjustCredit} className="space-y-3">
              <input type="number" step="0.01" placeholder="Ex: 100.00 ou -25.00" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono" required />
              <input type="text" placeholder="Motivo / Descrição" value={creditDesc} onChange={(e) => setCreditDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold">
                Confirmar Ajuste
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
