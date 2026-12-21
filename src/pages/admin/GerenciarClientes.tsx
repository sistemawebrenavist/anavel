import React, { useEffect, useState } from 'react';
import { Plus, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

export default function GerenciarClientes() {
  const [companies, setCompanies] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    cnpjCpf: '',
    razaoSocial: '',
    nomeFantasia: '',
    email: '',
    cidade: '',
    estado: '',
    accountType: 'PRE_PAID',
    creditsBalance: '0',
    adminPassword: '',
  });

  const load = () => {
    api.get('/api/admin/companies').then(({ data }) => {
      if (data?.success) setCompanies(data.companies || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/companies', {
        ...form,
        creditsBalance: Number(form.creditsBalance || 0),
      });
      toast.success('Associado cadastrado.');
      setShowNew(false);
      setForm({
        cnpjCpf: '',
        razaoSocial: '',
        nomeFantasia: '',
        email: '',
        cidade: '',
        estado: '',
        accountType: 'PRE_PAID',
        creditsBalance: '0',
        adminPassword: '',
      });
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao criar associado.');
    }
  };

  const handleAddCredit = async (companyId: string, razaoSocial: string) => {
    const raw = window.prompt(`Valor de ajuste de crédito para ${razaoSocial} (ex: 100 ou -50):`);
    if (!raw) return;
    const amount = Number(raw.replace(',', '.'));
    if (isNaN(amount) || amount === 0) return;
    await api.post(`/api/admin/companies/${companyId}/credits`, { amount, description: 'Ajuste administrativo' });
    toast.success('Saldo atualizado.');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Associados & Tarifas
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Gerencie lojistas associados, modalidades (Pré-pago, Pós-pago, Trial) e ajustes de crédito.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" /> Novo Associado
        </button>
      </div>

      {showNew && (
        <form onSubmit={handleCreate} className="bg-white border border-anavel-border rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="CNPJ ou CPF"
            value={form.cnpjCpf}
            onChange={(e) => setForm((f) => ({ ...f, cnpjCpf: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            required
          />
          <input
            type="text"
            placeholder="Razão Social"
            value={form.razaoSocial}
            onChange={(e) => setForm((f) => ({ ...f, razaoSocial: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            required
          />
          <input
            type="email"
            placeholder="E-mail de acesso"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            required
          />
          <input
            type="text"
            placeholder="Cidade (ex: Joinville)"
            value={form.cidade}
            onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            maxLength={2}
            placeholder="UF (ex: SC)"
            value={form.estado}
            onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value.toUpperCase() }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono uppercase"
          />
          <select
            value={form.accountType}
            onChange={(e) => setForm((f) => ({ ...f, accountType: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            <option value="PRE_PAID">Pré-pago</option>
            <option value="POST_PAID">Pós-pago</option>
            <option value="TRIAL">Trial (Teste Grátis)</option>
          </select>
          <input
            type="number"
            step="0.01"
            placeholder="Saldo inicial (R$)"
            value={form.creditsBalance}
            onChange={(e) => setForm((f) => ({ ...f, creditsBalance: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
          />
          <input
            type="password"
            placeholder="Senha inicial do usuário"
            value={form.adminPassword}
            onChange={(e) => setForm((f) => ({ ...f, adminPassword: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
          >
            Criar Associado
          </button>
        </form>
      )}

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Associado</th>
                <th className="px-4 py-3">Cidade/UF</th>
                <th className="px-4 py-3">Modalidade</th>
                <th className="px-4 py-3 text-right">Saldo</th>
                <th className="px-4 py-3 text-right">Consultas</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {companies.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-anavel-blue" /> {c.razaoSocial}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">{c.cnpjCpf} · {c.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.cidade && c.estado ? `${c.cidade}/${c.estado}` : '—'}</td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{c.isUnlimited ? 'ILIMITADA' : c.accountType}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatCurrency(c.creditsBalance)}</td>
                  <td className="px-4 py-3 text-right font-mono">{c._count?.queries || 0}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleAddCredit(c.id, c.razaoSocial)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-greenSoft text-anavel-green font-semibold"
                    >
                      <Wallet className="w-3 h-3" /> Ajustar Saldo
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
