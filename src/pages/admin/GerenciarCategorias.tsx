import React, { useEffect, useState } from 'react';
import { Edit2, FolderTree, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api';

const EMPTY_FORM = { id: '', name: '', slug: '', description: '' };

export default function GerenciarCategorias() {
  const [categories, setCategories] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/api/admin/categories')
      .then(({ data }) => {
        if (data?.success) setCategories(data.categories || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (c: any) => {
    setForm({
      id: c.id,
      name: c.name || '',
      slug: c.slug || '',
      description: c.description || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (form.id) {
        await api.put(`/api/admin/categories/${form.id}`, {
          name: form.name,
          slug: form.slug,
          description: form.description || null,
        });
        toast.success('Categoria atualizada.');
      } else {
        await api.post('/api/admin/categories', {
          name: form.name,
          slug: form.slug,
          description: form.description || null,
        });
        toast.success('Categoria cadastrada.');
      }
      setShowModal(false);
      setForm(EMPTY_FORM);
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
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-anavel-blueDark tracking-tight flex items-center gap-2.5">
            <FolderTree className="w-7 h-7 text-anavel-blue" />
            Categorias de Produtos
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Organize as categorias do catálogo exibido aos associados.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-anavel-green hover:bg-anavel-greenHover text-white text-xs font-bold shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Adicionar Categoria
        </button>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] border-b border-slate-200">
            <tr>
              <th className="px-5 py-3.5">Categoria</th>
              <th className="px-4 py-3.5">Slug</th>
              <th className="px-4 py-3.5">Descrição</th>
              <th className="px-4 py-3.5 text-center">Produtos</th>
              <th className="px-5 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  Carregando categorias...
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  Nenhuma categoria cadastrada ainda. Clique em <strong>Adicionar Categoria</strong>.
                </td>
              </tr>
            ) : (
              categories.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-bold text-slate-800 flex items-center gap-2">
                    <FolderTree className="w-3.5 h-3.5 text-anavel-blue" /> {c.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600">{c.slug}</td>
                  <td className="px-4 py-3.5 text-slate-600">{c.description || '—'}</td>
                  <td className="px-4 py-3.5 text-center font-mono">{c._count?.products || 0}</td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-anavel-blueSoft text-anavel-blue font-semibold"
                    >
                      <Edit2 className="w-3 h-3" /> Editar
                    </button>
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

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-anavel-blueDark">
                {form.id ? 'Editar Categoria' : 'Adicionar Categoria'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Fechar">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      name: e.target.value,
                      slug: f.id
                        ? f.slug
                        : e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, ''),
                    }))
                  }
                  placeholder="Nome da categoria"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Slug *</label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                  placeholder="slug-da-categoria"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Descrição opcional"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-anavel-blue hover:bg-anavel-blueHover text-white text-xs font-bold"
                >
                  {form.id ? 'Salvar Alterações' : 'Cadastrar Categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
