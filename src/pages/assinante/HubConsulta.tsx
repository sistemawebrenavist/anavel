import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Loader2, Database, Wifi } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, getInputPlaceholder, maskInputByType } from '../../utils/masks';
import { LaudoResult, LaudoUniversal } from '../../components/consultas/LaudoUniversal';

export default function HubConsulta() {
  const { refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [mode, setMode] = useState<'AUTO' | 'ONLINE' | 'OFFLINE_INTERNAL'>('AUTO');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LaudoResult | null>(null);

  useEffect(() => {
    api.get('/api/consultas/catalogo').then(({ data }) => {
      if (data?.success && Array.isArray(data.products)) {
        setProducts(data.products);
        const fromUrl = searchParams.get('produto');
        const found = data.products.find(
          (p: any) => p.slug === fromUrl || p.code.toLowerCase() === fromUrl?.toLowerCase()
        );
        if (found) {
          setSelectedSlug(found.slug);
        }
      }
    });
  }, [searchParams]);

  const currentProduct = products.find((p) => p.slug === selectedSlug) || null;

  const handleSelectProduct = (slug: string) => {
    setSelectedSlug(slug);
    setQueryInput('');
    setResult(null);
    setSearchParams({ produto: slug });
  };

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProduct) {
      toast.error('Selecione um produto antes de consultar.');
      return;
    }
    if (!queryInput.trim()) {
      toast.error('Informe o parâmetro da consulta.');
      return;
    }

    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post(`/api/consultas/${encodeURIComponent(currentProduct.slug)}`, {
        query: queryInput.trim(),
        mode,
      });

      if (data?.success) {
        setResult(data);
        refreshUser();
        if (data.reusedFromSharedDb && data.billedAmount === 0) {
          toast.success('Consulta localizada no Banco Compartilhado sem tarifa.');
        } else {
          toast.success('Consulta concluída com sucesso.');
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Não foi possível concluir a consulta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Hub de Consulta
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Selecione o produto, informe o parâmetro e gere o laudo oficial ANAVEL.
        </p>
      </div>

      {/* Formulário de Consulta */}
      <form
        onSubmit={handleExecute}
        className="bg-white border border-anavel-border rounded-2xl p-6 shadow-xs space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="produto-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Produto da Consulta
            </label>
            <select
              id="produto-select"
              value={selectedSlug}
              onChange={(e) => handleSelectProduct(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:border-anavel-blue outline-none"
            >
              {products.length === 0 ? (
                <option value="">Nenhum produto disponível</option>
              ) : (
                <option value="">Selecione um produto...</option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.slug}>
                  [{p.code}] {p.name} — {formatCurrency(p.price)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="parametro-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Parâmetro ({currentProduct?.inputType || 'Texto'})
            </label>
            <input
              id="parametro-input"
              type="text"
              value={queryInput}
              onChange={(e) =>
                setQueryInput(
                  currentProduct ? maskInputByType(currentProduct.inputType, e.target.value) : e.target.value
                )
              }
              placeholder={getInputPlaceholder(currentProduct?.inputType || 'CUSTOM')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:border-anavel-blue outline-none"
              required
            />
          </div>
        </div>

        {/* Seletor de Modo (quando o produto é HYBRID) */}
        {currentProduct?.executionMode === 'HYBRID' && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-xs font-semibold text-slate-600">Modo de pesquisa:</span>
            <button
              type="button"
              onClick={() => setMode('AUTO')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                mode === 'AUTO'
                  ? 'bg-anavel-greenSoft border-anavel-green text-anavel-green'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Inteligente (Banco Compartilhado primeiro)
            </button>
            <button
              type="button"
              onClick={() => setMode('ONLINE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                mode === 'ONLINE'
                  ? 'bg-anavel-blueSoft border-anavel-blue text-anavel-blue'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              Forçar Consulta Online em Tempo Real ({formatCurrency(currentProduct.price)})
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-500">
            {currentProduct ? (
              <span>
                Tarifa online: <strong className="font-mono text-slate-800">{formatCurrency(currentProduct.price)}</strong>
                {currentProduct.executionMode !== 'ONLINE' && (
                  <> · <span className="text-anavel-green font-semibold">Reuso no banco compartilhado pode zerar a tarifa</span></>
                )}
              </span>
            ) : (
              'Cadastre produtos no Painel Admin para iniciar consultas.'
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !currentProduct}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-sm font-bold transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>{loading ? 'Consultando...' : 'Executar Consulta'}</span>
          </button>
        </div>
      </form>

      {/* Resultado / Laudo Universal */}
      {result && <LaudoUniversal result={result} />}
    </div>
  );
}
