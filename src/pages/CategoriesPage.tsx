import React, { useState } from 'react';
import { Plus, Pencil, Trash2, FolderOpen } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Category } from '../types/pos';

const COLOR_OPTIONS = ['#0066FF', '#D97706', '#16A34A', '#0E7490', '#DC2626', '#7C3AED'];

export const CategoriesPage: React.FC = () => {
  const { state, addCategory, updateCategory, deleteCategory, notify } = usePos();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setColor(COLOR_OPTIONS[0]);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setColor(cat.color);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      updateCategory(editing.id, { name: name.trim(), description: description.trim(), color });
    } else {
      addCategory({ name: name.trim(), description: description.trim(), color });
    }
    setModalOpen(false);
  };

  const handleDelete = (cat: Category) => {
    const usedCount = state.products.filter((p) => p.categoryId === cat.id).length;
    if (usedCount > 0) {
      notify(`Kategori "${cat.name}" masih digunakan oleh ${usedCount} produk.`, 'error');
      return;
    }
    deleteCategory(cat.id);
    notify(`Kategori "${cat.name}" dihapus.`, 'info');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Kategori Produk
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Kelompokkan katalog barang agar kasir lebih cepat mencari produk
          </p>
        </div>
        <button
          onClick={openAdd}
          className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Tambah Kategori
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.categories.map((cat) => {
          const count = state.products.filter((p) => p.categoryId === cat.id).length;
          const totalStock = state.products
            .filter((p) => p.categoryId === cat.id)
            .reduce((s, p) => s + p.stock, 0);
          return (
            <div
              key={cat.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {cat.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {count} produk · {totalStock} unit stok
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(cat)}
                    aria-label="Edit kategori"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#0066FF] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(cat)}
                    aria-label="Hapus kategori"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {cat.description || 'Belum ada deskripsi kategori.'}
              </p>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editing ? 'Edit Kategori' : 'Tambah Kategori Baru'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Kategori
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Minuman Dingin"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deskripsi jenis produk dalam kategori ini"
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Warna Label
                </label>
                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      className={`w-8 h-8 rounded-lg transition-transform ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-sm font-semibold"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
