import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

export default function LogsApi() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/admin/logs?limit=100')
      .then(({ data }) => {
        if (data?.success) setLogs(data.logs || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Auditoria de API B2B
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Registro de chamadas externas com latência, IP, custo de origem e valor tarifado.
        </p>
      </div>

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Data</th>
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
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Carregando...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Nenhuma chamada B2B registrada ainda.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-mono text-slate-600">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-3 font-mono text-slate-800">{l.method} {l.endpoint}</td>
                    <td className="px-4 py-3 font-mono font-bold text-anavel-green">{l.statusCode}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{l.ipAddress || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono">{l.responseTimeMs}ms</td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700">{formatCurrency(l.providerCost)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{formatCurrency(l.creditsUsed)}</td>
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
