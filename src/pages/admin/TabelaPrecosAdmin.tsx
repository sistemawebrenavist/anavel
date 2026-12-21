import React, { useEffect, useMemo, useState } from 'react';
import { Coins, RotateCcw, Save, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

interface DraftEdit {
  primaryCost?: string;
  salePrice?: string;
  sharedReusePrice?: string;
  isActive?: boolean;
}

export default function TabelaPrecosAdmin() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [drafts, setDrafts] = useState<Record<string, DraftEdit>>({});

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/api/admin/products'), api.get('/api/admin/categories')])
      .then(([pRes, cRes]) => {
        if (pRes.data?.success) setProducts(pRes.data.products || []);
        if (cRes.data?.success) setCategories(cRes.data.categories || []);
        setDrafts({});
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const updateDraft = (id: string, patch: DraftEdit) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const modifiedItems = useMemo(() => {
    const list: Array<{
      id: string;
      primaryCost?: number;
      salePrice?: number;
      sharedReusePrice?: number;
      isActive?: boolean;
    }> = [];

    for (const p of products) {
      const d = drafts[p.id];
      if (!d) continue;
      const baseCost = Number(p.pricingSummary?.primaryCost ?? 0);
      const baseSale = Number(p.salePrice ?? 0);
      const baseReuse = Number(p.sharedReusePrice ?? 0);

      const nextCost = d.primaryCost !== undefined && d.primaryCost !== '' ? Number(d.primaryCost) : baseCost;
      const nextSale = d.salePrice !== undefined && d.salePrice !== '' ? Number(d.salePrice) : baseSale;
      const nextReuse =
        d.sharedReusePrice !== undefined && d.sharedReusePrice !== '' ? Number(d.sharedReusePrice) : baseReuse;
      const nextActive = d.isActive !== undefined ? d.isActive : p.isActive;

      const changed =
        Math.abs(nextCost - baseCost) > 0.0001 ||
        Math.abs(nextSale - baseSale) > 0.0001 ||
        Math.abs(nextReuse - baseReuse) > 0.0001 ||
        nextActive !== p.isActive;

      if (changed) {
        list.push({
          id: p.id,
          primaryCost: nextCost,
          salePrice: nextSale,
          sharedReusePrice: nextReuse,
          isActive: nextActive,
        });
      }
    }
    return list;
  }, [products, drafts]);

  const handleSaveAll = async () => {
    if (modifiedItems.length === 0) return;
    setSaving(true);
    try {
      await api.put('/api/admin/products/pricing-batch', { items: modifiedItems });
      toast.success(`${modifiedItems.length} produto(s) atualizado(s) com sucesso.`);
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar tabela de preços.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryId !== selectedCategory) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.code?.toLowerCase().includes(q) ||
        p.slug?.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, search]);

  const summary = useMemo(() => {
    const total = products.length;
    const ativos = products.filter((p) => (drafts[p.id]?.isActive ?? p.isActive) === true).length;
    const avgSale =
      total > 0
        ? products.reduce((acc, p) => acc + Number(drafts[p.id]?.salePrice ?? p.salePrice ?? 0), 0) / total
        : 0;
    const avgCost =
      total > 0
        ? products.reduce(
            (acc, p) => acc + Number(drafts[p.id]?.primaryCost ?? p.pricingSummary?.primaryCost ?? 0),
            0
          ) / total
        : 0;
    const avgMargin = avgSale - avgCost;
    return { total, ativos, avgSale, avgCost, avgMargin };
  }, [products, drafts]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Coins className="w-7 h-7 text-anavel-blue" />
            Tabela de Preços & Margens
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Edite custo, preço de venda, tarifa de reuso compartilhado e status ativo de vários produtos em lote.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {modifiedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setDrafts({})}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 text-xs font-bold hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Descartar ({modifiedItems.length})
            </button>
          )}
          <button
            type="button"
            disabled={modifiedItems.length === 0 || saving}
            onClick={handleSaveAll}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs disabled:opacity-40"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : `Salvar Alterações (${modifiedItems.length})`}
          </button>
        </div>
      </div>

      {/* KPIs Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Produtos Cadastrados</p>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1">{summary.total}</p>
          <p className="text-[11px] text-anavel-green mt-0.5">{summary.ativos} ativo(s)</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Ticket Médio (Venda)</p>
          <p className="text-2xl font-extrabold font-mono text-anavel-blueDark mt-1">
            {formatCurrency(summary.avgSale)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Custo Médio (Primária)</p>
          <p className="text-2xl font-extrabold font-mono text-amber-700 mt-1">
            {formatCurrency(summary.avgCost)}
          </p>
        </div>
        <div className="bg-anavel-greenSoft border border-green-200 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold text-anavel-green">Margem Média</p>
          <p className="text-2xl font-extrabold font-mono text-anavel-green mt-1">
            {formatCurrency(summary.avgMargin)}
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por código, nome ou slug..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:border-anavel-blue outline-none"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
        >
          <option value="ALL">Todas as Categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Tabela Editável em Lote */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Produto</th>
                <th className="px-4 py-3.5">Categoria</th>
                <th className="px-4 py-3.5 text-right">Custo Primária (R$)</th>
                <th className="px-4 py-3.5 text-right">Preço Venda (R$)</th>
                <th className="px-4 py-3.5 text-right">Reuso Compart. (R$)</th>
                <th className="px-4 py-3.5 text-right">Margem</th>
                <th className="px-5 py-3.5 text-center">Ativo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Carregando produtos...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Nenhum produto cadastrado ainda. Cadastre em <strong>Produtos & Custos</strong> para gerenciar os preços aqui.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const d = drafts[p.id] || {};
                  const costVal = d.primaryCost ?? String(p.pricingSummary?.primaryCost ?? 0);
                  const saleVal = d.salePrice ?? String(p.salePrice ?? 0);
                  const reuseVal = d.sharedReusePrice ?? String(p.sharedReusePrice ?? 0);
                  const activeVal = d.isActive ?? p.isActive;
                  const margin = Number(saleVal || 0) - Number(costVal || 0);
                  const isDirty = modifiedItems.some((m) => m.id === p.id);

                  return (
                    <tr key={p.id} className={isDirty ? 'bg-amber-50/50' : 'hover:bg-slate-50/70'}>
                      <td className="px-5 py-3">
                        <span className="font-mono font-bold text-anavel-blue mr-1.5">[{p.code}]</span>
                        <span className="font-semibold text-slate-900">{p.name}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{p.category?.name || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={costVal}
                          onChange={(e) => updateDraft(p.id, { primaryCost: e.target.value })}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 text-right font-mono bg-white"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={saleVal}
                          onChange={(e) => updateDraft(p.id, { salePrice: e.target.value })}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 text-right font-mono font-bold bg-white"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={reuseVal}
                          onChange={(e) => updateDraft(p.id, { sharedReusePrice: e.target.value })}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 text-right font-mono bg-white"
                        />
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          margin >= 0 ? 'text-anavel-green' : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(margin)}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={activeVal}
                          onChange={(e) => updateDraft(p.id, { isActive: e.target.checked })}
                          className="w-4 h-4 accent-anavel-green cursor-pointer"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
