import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, DollarSign, Package, Plug, TrendingUp, Users } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

export default function DashboardAdmin() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/admin/dashboard')
      .then((res) => {
        if (res.data?.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Carregando indicadores gerenciais...</div>;
  }

  const m = data?.metrics || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Painel Gerencial ANAVEL
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Receita, custo real de integrações, margem líquida e eficiência do Banco Compartilhado (últimos 30 dias).
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/provedores"
            className="px-3.5 py-2 rounded-xl border border-anavel-border bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Provedores ({m.totalProviders || 0})
          </Link>
          <Link
            to="/admin/produtos"
            className="px-3.5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
          >
            Produtos ({m.totalProducts || 0})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Receita Bruta (30d)</span>
            <DollarSign className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
            {formatCurrency(m.grossRevenue30d)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{m.totalQueries30d || 0} consultas concluídas</p>
        </div>

        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Custo Real de Fontes (30d)</span>
            <Plug className="w-4 h-4 text-anavel-goldDark" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-2">
            {formatCurrency(m.providerCost30d)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Visível apenas ao SuperAdmin</p>
        </div>

        <div className="bg-anavel-greenSoft border border-green-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-anavel-green">
            <span>Margem Líquida (30d)</span>
            <TrendingUp className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-anavel-green mt-2">
            {formatCurrency(m.netMargin30d)}
          </p>
          <p className="text-[11px] text-green-800 mt-1">Receita menos custo de origem</p>
        </div>

        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Banco Compartilhado</span>
            <Database className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-anavel-blue mt-2">
            {m.reuseRatePct || 0}%
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {m.totalSharedRecords || 0} registros no acervo · {m.activeCompanies || 0} associados ativos
          </p>
        </div>
      </div>

      {/* Últimas Consultas com Visão de Custo x Tarifa */}
      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-anavel-blueDark flex items-center gap-2">
            <Users className="w-4 h-4 text-anavel-blue" />
            Monitoramento Recente (Tarifa x Custo Real)
          </h2>
          <Link to="/admin/logs" className="text-xs font-semibold text-anavel-blue hover:underline">
            Ver logs de API
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Associado</th>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Parâmetro</th>
                <th className="px-4 py-3">Reuso</th>
                <th className="px-4 py-3 text-right">Custo Fonte</th>
                <th className="px-4 py-3 text-right">Tarifado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.recentQueries || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Nenhuma consulta executada ainda.
                  </td>
                </tr>
              ) : (
                data.recentQueries.map((q: any) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600">{formatDateTime(q.createdAt)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{q.company?.razaoSocial}</td>
                    <td className="px-4 py-3 font-mono font-bold text-anavel-blue">{q.productCode}</td>
                    <td className="px-4 py-3 font-mono">{q.identifier}</td>
                    <td className="px-4 py-3">
                      {q.reusedFromSharedDb ? (
                        <span className="px-2 py-0.5 rounded bg-anavel-greenSoft text-anavel-green font-semibold text-[11px]">
                          Compartilhado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]">Online</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700">{formatCurrency(q.providerCost)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{formatCurrency(q.cost)}</td>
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
