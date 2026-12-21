import React, { useEffect, useState } from 'react';
import { FolderTree, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

export default function GerenciarCategorias() {
  const [categories, setCategories] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');

  const load = () => {
    api.get('/api/admin/categories').then(({ data }) => {
      if (data?.success) setCategories(data.categories || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/categories', { name, slug, description });
      toast.success('Categoria cadastrada.');
      setName('');
      setSlug('');
      setDescription('');
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar categoria.');
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/api/admin/categories/${id}`);
    toast.success('Categoria removida.');
    load();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-anavel-blueDark tracking-tight">Categorias de Produtos</h1>
        <p className="text-sm text-slate-600 mt-0.5">Organize o catálogo exibido aos associados.</p>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-anavel-border rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Nome</label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
            }}
            placeholder="Ex: Consultas Veiculares"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Slug</label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="veiculares"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Opcional"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-anavel-blue text-white text-xs font-bold hover:bg-anavel-blueHover"
        >
          <Plus className="w-4 h-4" /> Adicionar
        </button>
      </form>

      <div className="bg-white border border-anavel-border rounded-2xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Categoria</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Produtos</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Nenhuma categoria cadastrada.</td></tr>
            ) : (
              categories.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold text-slate-800 flex items-center gap-2">
                    <FolderTree className="w-3.5 h-3.5 text-anavel-blue" /> {c.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">{c.slug}</td>
                  <td className="px-4 py-3 font-mono">{c._count?.products || 0}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 font-semibold"
                    >
                      <Trash2 className="w-3 h-3" /> Excluir
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
