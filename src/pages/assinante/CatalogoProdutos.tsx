import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Search, Database, Wifi } from 'lucide-react';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/masks';

export default function CatalogoProdutos() {
  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/consultas/catalogo')
      .then(({ data }) => {
        if (data?.success) {
          setCategories(data.categories || []);
          setProducts(data.products || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = products.filter((p) => {
    const matchCat = selectedCat === 'ALL' || p.category?.id === selectedCat;
    const term = search.trim().toLowerCase();
    const matchSearch =
      !term ||
      p.name.toLowerCase().includes(term) ||
      p.code.toLowerCase().includes(term) ||
      (p.description || '').toLowerCase().includes(term);
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">
            Catálogo de Produtos
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Consultas veiculares, cadastrais e de crédito disponíveis para sua conta.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto ou código..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:border-anavel-blue outline-none"
          />
        </div>
      </div>

      {/* Filtro de Categorias */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              selectedCat === 'ALL'
                ? 'bg-anavel-blue text-white'
                : 'bg-white border border-anavel-border text-slate-600 hover:bg-slate-50'
            }`}
          >
            Todas ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                selectedCat === cat.id
                  ? 'bg-anavel-blue text-white'
                  : 'bg-white border border-anavel-border text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-anavel-border rounded-2xl p-12 text-center text-sm text-slate-500">
          Carregando catálogo...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-anavel-border rounded-2xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-800">Nenhum produto encontrado</p>
          <p className="text-xs text-slate-500 mt-1">
            {products.length === 0
              ? 'Ainda não há produtos publicados no catálogo.'
              : 'Ajuste o filtro ou o termo de busca.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-anavel-border rounded-2xl p-5 flex flex-col justify-between hover:border-anavel-blue/60 hover:shadow-sm transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-0.5 rounded-lg bg-anavel-blueSoft text-anavel-blue text-xs font-mono font-bold">
                    {p.code}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-anavel-greenSoft text-anavel-green">
                    {p.executionMode === 'OFFLINE_INTERNAL' ? (
                      <>
                        <Database className="w-3 h-3" /> Base Compartilhada
                      </>
                    ) : (
                      <>
                        <Wifi className="w-3 h-3" /> {p.executionMode === 'HYBRID' ? 'Compartilhado + Online' : 'Online'}
                      </>
                    )}
                  </span>
                </div>

                <h2 className="text-base font-bold text-anavel-blueDark">{p.name}</h2>
                {p.description && <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{p.description}</p>}

                {Array.isArray(p.features) && p.features.length > 0 && (
                  <ul className="mt-4 space-y-1.5">
                    {p.features.map((feat: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="w-3.5 h-3.5 text-anavel-green shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] text-slate-500">Valor por consulta</p>
                  <p className="text-lg font-extrabold text-anavel-green font-mono tabular-nums">
                    {formatCurrency(p.price)}
                  </p>
                </div>
                <Link
                  to={`/consultar?produto=${encodeURIComponent(p.slug)}`}
                  className="px-4 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold transition-colors"
                >
                  Consultar
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
