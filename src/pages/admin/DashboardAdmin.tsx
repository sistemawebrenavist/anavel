import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Clock,
  Database,
  DollarSign,
  Eye,
  KeyRound,
  Package,
  Plug,
  Users,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';
import { LaudoResult, LaudoUniversal } from '../../components/consultas/LaudoUniversal';

export default function DashboardAdmin() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedLaudo, setSelectedLaudo] = useState<LaudoResult | null>(null);
  const [loadingLaudo, setLoadingLaudo] = useState(false);

  useEffect(() => {
    api
      .get('/api/admin/dashboard')
      .then((res) => {
        if (res.data?.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleOpenLaudo = async (queryId: string) => {
    setLoadingLaudo(true);
    try {
      const { data: res } = await api.get(`/api/consultas/${queryId}`);
      if (res?.success && res.query) {
        setSelectedLaudo({
          queryId: res.query.id,
          pericialHash: res.query.pericialHash || '',
          product: res.query.product || { code: res.query.productCode, name: res.query.productCode },
          identifier: res.query.identifier,
          executionMode: res.query.executionMode,
          reusedFromSharedDb: res.query.reusedFromSharedDb,
          sharedBanner: res.query.sharedBanner,
          billedAmount: res.query.billedAmount,
          consultedAt: res.query.consultedAt,
          sections: res.query.resultData?.sections || [],
        });
      }
    } finally {
      setLoadingLaudo(false);
    }
  };

  const m = data?.metrics || {};

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Cabeçalho (Layout Renacred + Design System ANAVEL) */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight">
            Visão Geral da Plataforma
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Acompanhamento em tempo real de associados, faturamento, custo de fontes e banco compartilhado ANAVEL.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/provedores"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
          >
            <Plug className="w-3.5 h-3.5 text-anavel-blue" />
            Provedores ({m.totalProviders || 0})
          </Link>
          <Link
            to="/admin/produtos"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold transition-colors"
          >
            <Package className="w-3.5 h-3.5" />
            Produtos ({m.totalProducts || 0})
          </Link>
        </div>
      </div>

      {/* Cards de Indicadores (4 colunas — padrão Renacred) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase mb-2">
            <span>Associados Cadastrados</span>
            <Users className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {loading ? '...' : m.totalCompanies || 0}
          </p>
          <span className="text-xs text-anavel-blue mt-2 block font-medium">
            {m.activeCompanies || 0} contas ativas
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase mb-2">
            <span>Consultas Hoje</span>
            <Clock className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {loading ? '...' : m.queriesToday || 0}
          </p>
          <span className="text-xs text-slate-500 mt-2 block">Portal Web e API B2B hoje</span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase mb-2">
            <span>Consultas no Mês</span>
            <Activity className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {loading ? '...' : m.queriesMonth || 0}
          </p>
          <span className="text-xs text-anavel-green mt-2 block font-medium">
            <Database className="w-3 h-3 inline mr-1" />
            {m.reuseRatePct || 0}% reaproveitadas ({m.totalSharedRecords || 0} no acervo)
          </span>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase mb-2">
            <span>Faturamento (30d)</span>
            <DollarSign className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-3xl font-bold text-anavel-green font-mono tabular-nums">
            {loading ? '...' : formatCurrency(m.grossRevenue30d)}
          </p>
          <span className="text-xs text-slate-500 mt-2 block font-mono">
            Custo: {formatCurrency(m.providerCost30d)} · Margem: {formatCurrency(m.netMargin30d)}
          </span>
        </div>
      </div>

      {/* Tabela de Consultas em Tempo Real (Padrão Renacred) */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-anavel-blueDark flex items-center">
              <KeyRound className="w-4 h-4 mr-2 text-anavel-blue" />
              Consultas dos Associados (Em Tempo Real)
            </h3>
            <p className="text-slate-500 text-xs mt-0.5">
              Acompanhamento de consultas efetuadas via Portal e API B2B, com custo real de origem e tarifa aplicada.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Carregando consultas...</div>
        ) : !data?.recentQueries || data.recentQueries.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Nenhuma consulta registrada recentemente.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500 uppercase tracking-wider border-b border-slate-200 bg-slate-50/50">
                <tr>
                  <th className="py-3 px-4">Empresa (Associado)</th>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Plano</th>
                  <th className="py-3 px-4">Documento / Placa</th>
                  <th className="py-3 px-4">Origem</th>
                  <th className="py-3 px-4 text-right">Custo Fonte</th>
                  <th className="py-3 px-4 text-right">Tarifa</th>
                  <th className="py-3 px-4 text-right">Data/Hora</th>
                  <th className="py-3 px-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentQueries.map((q: any) => (
                  <tr key={q.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{q.company?.razaoSocial}</div>
                      {q.company?.cnpjCpf && (
                        <div className="text-[11px] text-slate-400 font-mono">{q.company.cnpjCpf}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold font-mono border bg-anavel-blueSoft text-anavel-blue border-blue-200">
                          {q.productCode}
                        </span>
                        <span className="font-medium text-slate-700 text-xs truncate max-w-[160px]">
                          {q.product?.name || q.productCode}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {q.company?.accountType === 'PRE_PAID'
                          ? 'Pré-pago'
                          : q.company?.accountType === 'POST_PAID'
                          ? 'Pós-pago'
                          : q.company?.accountType === 'TRIAL'
                          ? 'Trial'
                          : 'Não definido'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">{q.identifier}</td>
                    <td className="py-3 px-4">
                      {q.reusedFromSharedDb ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-anavel-greenSoft text-anavel-green border border-green-200">
                          Banco Compartilhado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          Online ({q.source})
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-amber-700 tabular-nums">
                      {formatCurrency(q.providerCost)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-anavel-green font-mono tabular-nums">
                      {formatCurrency(q.cost)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-500 font-mono">
                      {formatDateTime(q.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenLaudo(q.id)}
                        disabled={loadingLaudo}
                        className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-anavel-blue bg-anavel-blueSoft hover:bg-blue-100 rounded-lg transition"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Visualizar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Visualização de Laudo */}
      {selectedLaudo && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-slate-50 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-4 shadow-2xl">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setSelectedLaudo(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" /> Fechar
              </button>
            </div>
            <LaudoUniversal result={selectedLaudo} />
          </div>
        </div>
      )}
    </div>
  );
}
