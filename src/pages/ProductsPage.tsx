import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Download, Lock, Upload, Package } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { ProductVisual } from '../components/ProductVisual';
import { ImportProductsModal } from '../components/ImportProductsModal';
import { exportToExcel, formatRupiah } from '../utils/format';

export const ProductsPage: React.FC = () => {
  const {
    state,
    currentUser,
    openAddProduct,
    openEditProduct,
    deleteProduct,
    clearAllProducts,
    updateProduct,
  } = usePos();
  const canManageProducts =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator' ||
    currentUser?.role === 'Gudang';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const categoryMap = useMemo(() => {
    const map: Record<string, string> = {};
    state.categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [state.categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q) ||
        (categoryMap[p.categoryId] ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.products, search, categoryFilter, categoryMap]);

  const handleExport = () => {
    exportToExcel('katalog-produk-keranjang-pintar.xlsx', [
      {
        name: 'Produk',
        headers: [
          'SKU',
          'Barcode',
          'Nama Produk',
          'Kategori',
          'HPP',
          'Harga Jual',
          'Margin (Rp)',
          'Stok',
          'Min Stok',
          'Satuan',
          'Status',
        ],
        rows: filtered.map((p) => [
          p.sku,
          p.barcode ?? '-',
          p.name,
          categoryMap[p.categoryId] ?? '-',
          p.costPrice,
          p.sellPrice,
          p.sellPrice - p.costPrice,
          p.stock,
          p.minStock,
          p.unit,
          p.active ? 'Aktif' : 'Nonaktif',
        ]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen Produk
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {state.products.length} produk terdaftar · Kelola barcode, harga modal (HPP), harga jual, dan ketersediaan
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            onClick={handleExport}
            disabled={state.products.length === 0}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
          {canManageProducts ? (
            <>
              <button
                onClick={() => setImportOpen(true)}
                className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Import Excel / CSV
              </button>
              {state.products.length > 0 && (
                confirmClearAll ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        clearAllProducts();
                        setConfirmClearAll(false);
                      }}
                      className="h-10 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Ya, Kosongkan
                    </button>
                    <button
                      onClick={() => setConfirmClearAll(false)}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmClearAll(true)}
                    className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Kosongkan Produk
                  </button>
                )
              )}
              <button
                onClick={openAddProduct}
                className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Produk
              </button>
            </>
          ) : (
            <span className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5" />
              Akses Baca Saja
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, atau barcode..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200"
        >
          <option value="all">Semua Kategori</option>
          {state.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5">Produk</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5 text-right">HPP</th>
                <th className="px-4 py-3.5 text-right">Harga Jual</th>
                <th className="px-4 py-3.5 text-right">Margin</th>
                <th className="px-4 py-3.5 text-right">Stok</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => {
                const margin = p.sellPrice - p.costPrice;
                const marginPct = p.sellPrice > 0 ? Math.round((margin / p.sellPrice) * 100) : 0;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <ProductVisual
                          product={p}
                          compact
                          className="w-10 h-10 rounded-xl shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {p.sku}
                            {p.barcode ? ` · ${p.barcode}` : ''} · {p.unit}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-slate-600 dark:text-slate-300">
                      {categoryMap[p.categoryId] ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] tabular-nums text-slate-600 dark:text-slate-300">
                      {formatRupiah(p.costPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatRupiah(p.sellPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[12px] tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{marginPct}% ({formatRupiah(margin)})
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums">
                      <span
                        className={
                          p.stock === 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : p.stock <= p.minStock
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-white'
                        }
                      >
                        {p.stock}
                      </span>
                      <span className="text-[11px] font-sans font-normal text-slate-400 ml-1">
                        {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {canManageProducts ? (
                        <button
                          onClick={() => updateProduct(p.id, { active: !p.active })}
                          className={`text-xs font-medium transition-colors ${
                            p.active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {p.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      ) : (
                        <span
                          className={`text-xs font-medium ${
                            p.active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {p.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      {!canManageProducts ? (
                        <span className="text-[11px] text-slate-400">Hanya lihat</span>
                      ) : confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              deleteProduct(p.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            Hapus
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditProduct(p)}
                            title="Edit Produk"
                            aria-label="Edit Produk"
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0066FF] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(p.id)}
                            title="Hapus Produk"
                            aria-label="Hapus Produk"
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center">
                    <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {state.products.length === 0
                        ? 'Katalog produk saat ini kosong.'
                        : 'Tidak ada produk ditemukan sesuai pencarian.'}
                    </p>
                    {state.products.length === 0 && canManageProducts && (
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 no-print">
                        <button
                          onClick={() => setImportOpen(true)}
                          className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Import Excel / CSV Shopee
                        </button>
                        <button
                          onClick={openAddProduct}
                          className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Produk Manual
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ImportProductsModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};

