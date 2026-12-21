import React, { useEffect, useState } from 'react';
import { CreditCard, ExternalLink, Wallet, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/masks';

export default function MinhaAssinatura() {
  const [summary, setSummary] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/api/payment/summary')
      .then(({ data }) => {
        if (data?.success) setSummary(data);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCheckout = async (invoiceId?: string) => {
    if (!invoiceId && (!amount || Number(amount) <= 0)) {
      toast.error('Informe o valor da recarga.');
      return;
    }
    setCreating(true);
    try {
      const { data } = await api.post('/api/payment/checkout', {
        ...(invoiceId ? { invoiceId } : { amount: Number(amount) }),
      });
      if (data?.checkoutUrl) {
        window.open(data.checkoutUrl, '_blank', 'noopener,noreferrer');
        toast.success('Link de pagamento gerado. Conclua na aba aberta.');
        load();
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível gerar o pagamento.');
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Carregando dados financeiros...</div>;
  }

  const presetAmounts: number[] = Array.isArray(summary?.presetAmounts)
    ? summary.presetAmounts.filter((n: any) => Number(n) > 0)
    : [];
  const minCreditPurchase = Number(summary?.minCreditPurchase || 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Minha Assinatura & Créditos
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Recargas via Pix ou cartão, faturas pós-pagas e extrato financeiro.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card de Saldo */}
        <div className="bg-white border border-anavel-border rounded-3xl p-6 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Saldo Atual</span>
            <Wallet className="w-4 h-4 text-anavel-green" />
          </div>
          <p className="text-3xl font-extrabold text-anavel-blueDark font-mono tabular-nums mt-2">
            {summary?.company?.isUnlimited ? 'Ilimitado' : formatCurrency(summary?.company?.creditsBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Modalidade:{' '}
            <strong className="text-slate-700">
              {summary?.company?.accountType === 'POST_PAID'
                ? `Pós-pago${summary?.company?.billingDueDate ? ` (venc. dia ${summary.company.billingDueDate})` : ''}`
                : summary?.company?.accountType === 'PRE_PAID'
                ? 'Pré-pago'
                : summary?.company?.accountType === 'TRIAL'
                ? 'Período de Teste'
                : 'Não definida'}
            </strong>
          </p>
        </div>

        {/* Recarga Pix / Cartão */}
        <div className="lg:col-span-2 bg-white border border-anavel-border rounded-3xl p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="w-4 h-4 text-anavel-green" />
            <h2 className="text-sm font-bold text-anavel-blueDark">Recarregar Créditos via Pix / Cartão</h2>
          </div>
          <p className="text-xs text-slate-600 mb-4">
            {minCreditPurchase > 0 ? (
              <>
                Valor mínimo de recarga:{' '}
                <strong className="font-mono">{formatCurrency(minCreditPurchase)}</strong>. O crédito entra
                automaticamente após confirmação.
              </>
            ) : (
              'Informe o valor desejado para gerar o link de pagamento. O crédito entra automaticamente após confirmação.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {presetAmounts.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border transition-colors ${
                  Number(amount) === preset
                    ? 'bg-anavel-greenSoft border-anavel-green text-anavel-green'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {formatCurrency(preset)}
              </button>
            ))}
            <input
              type="number"
              min={minCreditPurchase > 0 ? minCreditPurchase : 1}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Valor (R$)"
              className="w-36 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:border-anavel-blue outline-none"
            />
            <button
              type="button"
              disabled={creating || !amount}
              onClick={() => handleCheckout()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{creating ? 'Gerando...' : 'Gerar Pagamento'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Faturas Pós-pagas (se houver) */}
      {summary?.invoices?.length > 0 && (
        <div className="bg-white border border-anavel-border rounded-3xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-anavel-blue" />
            <h2 className="text-sm font-bold text-anavel-blueDark">Faturas Pós-pagas</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="px-5 py-3">Vencimento</th>
                  <th className="px-5 py-3">Consultas</th>
                  <th className="px-5 py-3">Valor</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.invoices.map((inv: any) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-3 font-mono">{formatDateTime(inv.dueDate)}</td>
                    <td className="px-5 py-3 font-mono">{inv.totalQueries}</td>
                    <td className="px-5 py-3 font-mono font-bold">{formatCurrency(inv.totalAmount)}</td>
                    <td className="px-5 py-3 font-semibold">{inv.status}</td>
                    <td className="px-5 py-3 text-right">
                      {inv.status !== 'PAID' && (
                        <button
                          type="button"
                          onClick={() => handleCheckout(inv.id)}
                          className="px-3 py-1.5 rounded-lg bg-anavel-blue text-white font-semibold hover:bg-anavel-blueHover"
                        >
                          Pagar Fatura
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Extrato de Movimentações */}
      <div className="bg-white border border-anavel-border rounded-3xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-anavel-blueDark">Extrato de Movimentações</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
              <tr>
                <th className="px-5 py-3">Data</th>
                <th className="px-5 py-3">Descrição</th>
                <th className="px-5 py-3 text-right">Valor</th>
                <th className="px-5 py-3 text-right">Saldo Após</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(summary?.transactions || []).length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    Nenhuma movimentação registrada.
                  </td>
                </tr>
              ) : (
                summary.transactions.map((tx: any) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-3 font-mono text-slate-600">{formatDateTime(tx.createdAt)}</td>
                    <td className="px-5 py-3 text-slate-800">{tx.description}</td>
                    <td
                      className={`px-5 py-3 text-right font-mono font-bold tabular-nums ${
                        tx.amount >= 0 ? 'text-anavel-green' : 'text-red-600'
                      }`}
                    >
                      {tx.amount >= 0 ? '+' : ''}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(tx.balance)}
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
