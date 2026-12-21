import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, X } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

interface CompanyStatementModalProps {
  company: any | null;
  onClose: () => void;
}

export const CompanyStatementModal: React.FC<CompanyStatementModalProps> = ({ company, onClose }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!company?.id) return;
    setLoading(true);
    api
      .get(`/api/admin/companies/${company.id}/statement`)
      .then((res) => {
        if (res.data?.success) setData(res.data);
      })
      .finally(() => setLoading(false));
  }, [company?.id]);

  if (!company) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-4xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-anavel-blueSoft flex items-center justify-center text-anavel-blue">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-anavel-blueDark">Extrato de Consumo Analítico</h2>
              <p className="text-xs text-slate-500">
                {company.razaoSocial} · <span className="font-mono">{company.cnpjCpf}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading || !data ? (
          <p className="text-center text-xs text-slate-500 py-10">Carregando extrato...</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Consultas</p>
                <p className="text-xl font-extrabold font-mono text-slate-900 mt-1">{data.summary.totalQueries}</p>
                <p className="text-[11px] text-anavel-green">{data.summary.reusedCount} gratuitas (reuso)</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Faturado</p>
                <p className="text-xl font-extrabold font-mono text-anavel-blueDark mt-1">
                  {formatCurrency(data.summary.totalBilled)}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Custo Fontes</p>
                <p className="text-xl font-extrabold font-mono text-amber-700 mt-1">
                  {formatCurrency(data.summary.totalProviderCost)}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-anavel-greenSoft border border-green-200">
                <p className="text-[11px] font-semibold text-anavel-green">Margem Líquida</p>
                <p className="text-xl font-extrabold font-mono text-anavel-green mt-1">
                  {formatCurrency(data.summary.netMargin)}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] sticky top-0">
                    <tr>
                      <th className="px-4 py-3">Data</th>
                      <th className="px-4 py-3">Produto</th>
                      <th className="px-4 py-3">Parâmetro</th>
                      <th className="px-4 py-3">Origem</th>
                      <th className="px-4 py-3 text-right">Cobrado</th>
                      <th className="px-4 py-3 text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.queries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          Nenhuma consulta realizada por este associado.
                        </td>
                      </tr>
                    ) : (
                      data.queries.map((q: any) => (
                        <tr key={q.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono text-slate-500">{formatDateTime(q.createdAt)}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            [{q.productCode}] {q.product?.name}
                          </td>
                          <td className="px-4 py-2.5 font-mono">{q.identifier}</td>
                          <td className="px-4 py-2.5">
                            {q.reusedFromSharedDb ? (
                              <span className="px-2 py-0.5 rounded-full bg-anavel-greenSoft text-anavel-green text-[10px] font-bold">
                                Compartilhado
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-anavel-blueSoft text-anavel-blue text-[10px] font-bold">
                                Online
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold">{formatCurrency(q.cost)}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-amber-700">
                            {formatCurrency(q.providerCost)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
