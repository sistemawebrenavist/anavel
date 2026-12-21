import React, { useEffect, useState } from 'react';
import { Code2, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

export default function PortalDevDocs() {
  const [products, setProducts] = useState<any[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const apiBase = import.meta.env.VITE_API_URL || 'https://api.anavel.com.br';

  useEffect(() => {
    api.get('/api/consultas/catalogo').then(({ data }) => {
      if (data?.success && data.products?.length > 0) {
        setProducts(data.products);
        setSelectedSlug(data.products[0].slug);
      }
    });
  }, []);

  const current = products.find((p) => p.slug === selectedSlug);
  const endpoint = `${apiBase}/v1/consulta/${current?.slug || 'SLUG_DO_PRODUTO'}`;

  const queryPlaceholder =
    current?.inputType === 'PLACA'
      ? '<PLACA>'
      : current?.inputType === 'CHASSI'
      ? '<CHASSI>'
      : current?.inputType === 'CPF'
      ? '<CPF>'
      : current?.inputType === 'CNPJ'
      ? '<CNPJ>'
      : current?.inputType === 'CPF_CNPJ'
      ? '<CPF_OU_CNPJ>'
      : current?.inputType === 'RENAVAM'
      ? '<RENAVAM>'
      : '<PARAMETRO>';

  const curlSnippet = `curl -X POST "${endpoint}" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: SUA_CHAVE_ANAVEL" \\
  -d '{
    "query": "${queryPlaceholder}",
    "mode": "AUTO"
  }'`;

  const copyCode = () => {
    navigator.clipboard.writeText(curlSnippet);
    toast.success('Exemplo cURL copiado.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
          Guia de Integração B2B
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Documentação gerada automaticamente com base nos produtos ativos liberados para sua conta.
        </p>
      </div>

      <div className="bg-white border border-anavel-border rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-anavel-blue" />
            <h2 className="text-sm font-bold text-anavel-blueDark">Endpoint Dinâmico por Produto</h2>
          </div>
          {products.length > 0 && (
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.slug}>
                  [{p.code}] {p.name} ({formatCurrency(p.price)})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 break-all">
          <span className="px-2 py-0.5 rounded bg-anavel-green text-white font-bold mr-2">POST</span>
          {endpoint}
        </div>

        <div className="relative">
          <pre className="p-4 rounded-xl bg-anavel-navy text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {curlSnippet}
          </pre>
          <button
            type="button"
            onClick={copyCode}
            className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold"
          >
            <Copy className="w-3 h-3" />
            Copiar
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-bold text-slate-800">mode: "AUTO"</p>
            <p className="text-slate-600 mt-1">Verifica primeiro o Banco Compartilhado (sem tarifa se aplicável) e consulta online se não houver.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-bold text-slate-800">mode: "OFFLINE_INTERNAL"</p>
            <p className="text-slate-600 mt-1">Consulta exclusivamente o acervo interno compartilhado.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="font-bold text-slate-800">mode: "ONLINE"</p>
            <p className="text-slate-600 mt-1">Executa consulta oficial em tempo real com tarifa padrão do produto.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
