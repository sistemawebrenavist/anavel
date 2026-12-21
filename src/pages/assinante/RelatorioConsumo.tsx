import React, { useEffect, useState } from 'react';
import { Search, Eye } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';
import { LaudoResult, LaudoUniversal } from '../../components/consultas/LaudoUniversal';

export default function RelatorioConsumo() {
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalQueries: 0, totalSpent: 0, reusedFreeQueries: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedLaudo, setSelectedLaudo] = useState<LaudoResult | null>(null);

  const load = (q = '') => {
    setLoading(true);
    api
      .get(`/api/consultas/historico?limit=50&search=${encodeURIComponent(q)}`)
      .then(({ data }) => {
        if (data?.success) {
          setItems(data.items || []);
          setSummary(data.summary);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleViewDetails = async (id: string) => {
    const { data } = await api.get(`/api/consultas/${id}`);
    if (data?.success && data.query) {
      setSelectedLaudo({
        queryId: data.query.id,
        pericialHash: data.query.pericialHash || '',
        product: data.query.product || { code: data.query.productCode, name: data.query.productCode },
        identifier: data.query.identifier,
        executionMode: data.query.executionMode,
        reusedFromSharedDb: data.query.reusedFromSharedDb,
        sharedBanner: data.query.sharedBanner,
        billedAmount: data.query.billedAmount,
        consultedAt: data.query.consultedAt,
        sections: data.query.resultData?.sections || [],
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Relatório de Consumo
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Histórico completo de consultas realizadas via portal web e API B2B.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(search);
          }}
          className="flex gap-2"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Placa, CPF, produto ou hash..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs w-64 focus:border-anavel-blue outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-anavel-blue text-white text-xs font-semibold hover:bg-anavel-blueHover"
          >
            Filtrar
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-anavel-border rounded-2xl p-4">
          <p className="text-xs text-slate-500">Total de Consultas</p>
          <p className="text-xl font-extrabold font-mono tabular-nums mt-1">{summary.totalQueries}</p>
        </div>
        <div className="bg-anavel-greenSoft border border-green-200 rounded-2xl p-4">
          <p className="text-xs text-anavel-green font-semibold">Reaproveitadas (R$ 0,00)</p>
          <p className="text-xl font-extrabold font-mono tabular-nums text-anavel-green mt-1">
            {summary.reusedFreeQueries}
          </p>
        </div>
        <div className="bg-white border border-anavel-border rounded-2xl p-4">
          <p className="text-xs text-slate-500">Valor Total Tarifado</p>
          <p className="text-xl font-extrabold font-mono tabular-nums mt-1">
            {formatCurrency(summary.totalSpent)}
          </p>
        </div>
      </div>

      {selectedLaudo && (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedLaudo(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Fechar visualização do laudo
            </button>
          </div>
          <LaudoUniversal result={selectedLaudo} />
        </div>
      )}

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Produto</th>
                <th className="px-4 py-3">Parâmetro</th>
                <th className="px-4 py-3">Canal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Tarifa</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Carregando histórico...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600">{formatDateTime(item.createdAt)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{item.product?.name || item.productCode}</td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{item.identifier}</td>
                    <td className="px-4 py-3 text-slate-600">{item.source}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          item.status === 'COMPLETED'
                            ? 'bg-anavel-greenSoft text-anavel-green'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {item.status === 'COMPLETED' ? 'Concluída' : 'Erro'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {item.cost === 0 ? <span className="text-anavel-green">R$ 0,00</span> : formatCurrency(item.cost)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.status === 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => handleViewDetails(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold hover:bg-blue-100"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Laudo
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
    </div>
  );
}
