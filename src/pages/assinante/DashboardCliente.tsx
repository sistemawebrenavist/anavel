import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Database, Search, Wallet, FileCheck2, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

export default function DashboardCliente() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({ totalQueries: 0, totalSpent: 0, reusedFreeQueries: 0 });
  const [recent, setRecent] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/api/consultas/historico?limit=8'),
      api.get('/api/consultas/catalogo'),
    ])
      .then(([histRes, catRes]) => {
        if (histRes.data?.success) {
          setSummary(histRes.data.summary);
          setRecent(histRes.data.items || []);
        }
        if (catRes.data?.success) {
          setProducts((catRes.data.products || []).slice(0, 6));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const company = user?.company;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Visão Geral
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Acompanhe seu saldo, economia no banco compartilhado e consultas recentes.
          </p>
        </div>
        <Link
          to="/consultar"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-sm font-bold transition-colors"
        >
          <Search className="w-4 h-4" />
          Nova Consulta
        </Link>
      </div>

      {/* Cards de Métricas (Layout Renacred + Cores ANAVEL) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Saldo Disponível</span>
            <Wallet className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {company?.isUnlimited ? 'Ilimitado' : formatCurrency(company?.creditsBalance)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Modalidade:{' '}
            {company?.accountType === 'POST_PAID'
              ? 'Pós-pago'
              : company?.accountType === 'PRE_PAID'
              ? 'Pré-pago'
              : company?.accountType === 'TRIAL'
              ? 'Teste Grátis'
              : 'Não definida'}
          </p>
        </div>

        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Consultas Realizadas</span>
            <FileCheck2 className="w-4 h-4 text-anavel-blue" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {summary.totalQueries}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Histórico acumulado da conta</p>
        </div>

        <div className="bg-anavel-greenSoft border border-green-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-anavel-green">
            <span>Gratuitas (Banco Compartilhado)</span>
            <Database className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-2xl font-extrabold text-anavel-green font-mono tabular-nums mt-2">
            {summary.reusedFreeQueries}
          </p>
          <p className="text-[11px] text-green-800 mt-1">Consultas reaproveitadas sem tarifa</p>
        </div>

        <div className="bg-white border border-anavel-border rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Tarifado</span>
            <Sparkles className="w-4 h-4 text-anavel-goldDark" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
            {formatCurrency(summary.totalSpent)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Consumo consolidado</p>
        </div>
      </div>

      {/* Atalhos Rápidos de Produtos */}
      <div className="bg-white border border-anavel-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-anavel-blueDark">Produtos Disponíveis</h2>
          <Link to="/produtos" className="text-xs font-semibold text-anavel-blue hover:underline inline-flex items-center gap-1">
            Ver catálogo completo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="h-24 flex items-center justify-center text-xs text-slate-500">Carregando...</div>
        ) : products.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Nenhum produto publicado ainda. Assim que a administração cadastrar os produtos, eles aparecerão aqui.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {products.map((p) => (
              <Link
                key={p.id}
                to={`/consultar?produto=${encodeURIComponent(p.slug)}`}
                className="p-4 rounded-xl border border-slate-200 hover:border-anavel-blue hover:bg-anavel-blueSoft/40 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-anavel-blueSoft text-anavel-blue text-[10px] font-mono font-bold">
                      {p.code}
                    </span>
                    <span className="text-xs font-mono font-bold text-anavel-green tabular-nums">
                      {formatCurrency(p.price)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-2">{p.name}</p>
                  {p.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>}
                </div>
                <span className="text-[11px] font-semibold text-anavel-blue mt-3 inline-flex items-center gap-1">
                  Consultar agora <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Últimas Consultas */}
      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-anavel-blueDark">Consultas Recentes</h2>
          <Link to="/relatorio-consumo" className="text-xs font-semibold text-anavel-blue hover:underline">
            Ver extrato completo
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-5 py-3">Data</th>
                <th className="px-5 py-3">Produto</th>
                <th className="px-5 py-3">Parâmetro</th>
                <th className="px-5 py-3">Origem</th>
                <th className="px-5 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    Você ainda não realizou nenhuma consulta.
                  </td>
                </tr>
              ) : (
                recent.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-slate-600">{formatDateTime(q.createdAt)}</td>
                    <td className="px-5 py-3 font-semibold text-slate-800">{q.product?.name || q.productCode}</td>
                    <td className="px-5 py-3 font-mono font-bold text-slate-900">{q.identifier}</td>
                    <td className="px-5 py-3">
                      {q.reusedFromSharedDb ? (
                        <span className="px-2 py-0.5 rounded-md bg-anavel-greenSoft text-anavel-green font-semibold text-[11px]">
                          Banco Compartilhado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-anavel-blueSoft text-anavel-blue font-semibold text-[11px]">
                          Consulta Online
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold tabular-nums">
                      {q.cost === 0 ? (
                        <span className="text-anavel-green">R$ 0,00</span>
                      ) : (
                        formatCurrency(q.cost)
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
