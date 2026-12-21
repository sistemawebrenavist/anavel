import React, { useEffect, useState } from 'react';
import { Activity, Clock, DollarSign, RefreshCw, Search, Shield } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

export default function LogsApi() {
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/api/admin/logs?limit=150')
      .then(({ data }) => {
        if (data?.success) setLogs(data.logs || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (l.endpoint || '').toLowerCase().includes(q) ||
      (l.productCode || '').toLowerCase().includes(q) ||
      (l.ipAddress || '').includes(q)
    );
  });

  const avgMs =
    filtered.length > 0
      ? Math.round(filtered.reduce((acc, l) => acc + Number(l.responseTimeMs || 0), 0) / filtered.length)
      : 0;
  const totalBilled = filtered.reduce((acc, l) => acc + Number(l.creditsUsed || 0), 0);
  const totalCost = filtered.reduce((acc, l) => acc + Number(l.providerCost || 0), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <Activity className="w-7 h-7 text-anavel-blue" />
            Auditoria de API B2B
          </h2>
          <p className="text-slate-500 text-xs mt-1">
            Monitoramento completo de chamadas externas, latência, IP de origem, custo de fonte e valor tarifado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar endpoint, produto ou IP..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs w-60 focus:border-anavel-blue outline-none"
            />
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-anavel-blue text-white text-xs font-bold hover:bg-anavel-blueHover"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Atualizar
          </button>
        </div>
      </div>

      {/* Cards de Resumo (Padrão Renacred) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Chamadas Registradas</span>
            <Shield className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1.5">{filtered.length}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Latência Média</span>
            <Clock className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-1.5">{avgMs} ms</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Tarifado vs Custo</span>
            <DollarSign className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-2xl font-bold font-mono text-anavel-green mt-1.5">
            {formatCurrency(totalBilled)}{' '}
            <span className="text-xs font-normal text-amber-700">({formatCurrency(totalCost)} custo)</span>
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Data/Hora</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3 text-right">Latência</th>
                <th className="px-4 py-3 text-right">Custo Fonte</th>
                <th className="px-4 py-3 text-right">Tarifado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Carregando logs...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Nenhuma chamada B2B registrada.</td></tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800">{l.method} {l.endpoint}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                          l.statusCode < 400 ? 'bg-anavel-greenSoft text-anavel-green' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {l.statusCode}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{l.ipAddress || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono">{l.responseTimeMs}ms</td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700">{formatCurrency(l.providerCost)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{formatCurrency(l.creditsUsed)}</td>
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
