import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Plus, FileSpreadsheet } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Product } from '../types/pos';
import { exportToExcel, formatDateShortID, formatRupiah, formatTimeID } from '../utils/format';

type StockFilter = 'all' | 'low' | 'empty' | 'safe';

export const StockPage: React.FC = () => {
  const { state, currentUser, adjustStock, lowStockProducts, outOfStockProducts } = usePos();
  const [filter, setFilter] = useState<StockFilter>('all');
  const [targetProduct, setTargetProduct] = useState<Product | null>(null);
  const [moveType, setMoveType] = useState<'masuk' | 'keluar' | 'penyesuaian'>('masuk');
  const [qty, setQty] = useState('10');
  const [note, setNote] = useState('');
  const [allowNegative, setAllowNegative] = useState(false);
  const [adjustError, setAdjustError] = useState('');

  const canApproveNegative =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator';

  const filtered = useMemo(() => {
    return state.products.filter((p) => {
      if (filter === 'empty') return p.stock === 0;
      if (filter === 'low') return p.stock > 0 && p.stock <= p.minStock;
      if (filter === 'safe') return p.stock > p.minStock;
      return true;
    });
  }, [state.products, filter]);

  const inventoryValue = useMemo(
    () => state.products.reduce((s, p) => s + p.stock * p.costPrice, 0),
    [state.products]
  );

  const openAdjust = (product: Product) => {
    setTargetProduct(product);
    setMoveType('masuk');
    setQty(product.stock === 0 ? '15' : '10');
    setNote('');
    setAllowNegative(false);
    setAdjustError('');
  };

  const handleSaveAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProduct) return;
    setAdjustError('');
    const numericQty = Math.round(Number(qty) || 0);
    const res = adjustStock(
      targetProduct.id,
      moveType,
      numericQty,
      note,
      canApproveNegative && allowNegative
    );
    if (!res.ok) {
      setAdjustError(res.error || 'Gagal memperbarui stok.');
      return;
    }
    setTargetProduct(null);
  };

  const handleExportInventory = () => {
    exportToExcel('laporan-persediaan-keranjang-pintar.xlsx', [
      {
        name: 'Persediaan Stok',
        headers: ['SKU', 'Barcode', 'Nama Produk', 'Stok', 'Min. Stok', 'Satuan', 'HPP', 'Nilai Stok (HPP)', 'Status'],
        rows: state.products.map((p) => [
          p.sku,
          p.barcode ?? '-',
          p.name,
          p.stock,
          p.minStock,
          p.unit,
          p.costPrice,
          p.stock * p.costPrice,
          p.stock === 0 ? 'Habis' : p.stock <= p.minStock ? 'Menipis' : 'Aman',
        ]),
      },
      {
        name: 'Riwayat Mutasi',
        headers: ['Tanggal', 'Produk', 'Jenis', 'Perubahan', 'Stok Awal', 'Stok Akhir', 'Keterangan'],
        rows: state.stockMovements.map((m) => [m.date, m.productName, m.type, m.qtyChange, m.stockBefore, m.stockAfter, m.note]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Stok Barang & Laporan Persediaan
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {lowStockProducts.length} menipis · {outOfStockProducts.length} habis · Nilai aset stok (HPP): {formatRupiah(inventoryValue)}
          </p>
        </div>
        <button
          onClick={handleExportInventory}
          className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold self-start sm:self-auto no-print"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Ekspor Persediaan (.xlsx)
        </button>
      </div>

      <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
        {(
          [
            { id: 'all', label: `Semua (${state.products.length})` },
            { id: 'low', label: `Menipis (${lowStockProducts.length})` },
            { id: 'empty', label: `Habis (${outOfStockProducts.length})` },
            { id: 'safe', label: 'Aman' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === tab.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5">Produk</th>
                <th className="px-4 py-3.5 text-right">Stok Saat Ini</th>
                <th className="px-4 py-3.5 text-right">Min. Stok</th>
                <th className="px-4 py-3.5 text-right">Nilai Aset (HPP)</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => {
                const isEmpty = p.stock === 0;
                const isLow = p.stock > 0 && p.stock <= p.minStock;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="text-[13px] font-semibold">{p.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{p.sku}{p.barcode ? ` · ${p.barcode}` : ''}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{p.stock} <span className="text-xs font-sans font-normal text-slate-400">{p.unit}</span></td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] tabular-nums text-slate-500">{p.minStock} {p.unit}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">{formatRupiah(p.stock * p.costPrice)}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={isEmpty ? 'text-rose-600 dark:text-rose-400' : isLow ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                        {isEmpty ? 'Stok Habis' : isLow ? 'Stok Menipis' : 'Aman'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      <button onClick={() => openAdjust(p)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold">
                        {isEmpty || isLow ? <Plus className="w-3.5 h-3.5" /> : <ArrowUpDown className="w-3.5 h-3.5" />}
                        {isEmpty || isLow ? 'Restok' : 'Sesuaikan'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-[15px] font-bold">Riwayat Mutasi Stok</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3">Waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3 text-right">Perubahan</th>
                <th className="px-4 py-3 text-right">Sisa</th>
                <th className="px-5 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.stockMovements.slice(0, 20).map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-2.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">{formatDateShortID(m.date)} · {formatTimeID(m.createdAt)}</td>
                  <td className="px-4 py-2.5 text-[13px] font-medium">{m.productName}</td>
                  <td className="px-4 py-2.5 text-xs capitalize text-slate-600 dark:text-slate-300">{m.type}</td>
                  <td className={`px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums ${m.qtyChange >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{m.qtyChange >= 0 ? `+${m.qtyChange}` : m.qtyChange}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{m.stockAfter}</td>
                  <td className="px-5 py-2.5 text-xs text-slate-500">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {targetProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <h2 className="text-lg font-bold">Sesuaikan Stok</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">{targetProduct.name} · Saat ini {targetProduct.stock} {targetProduct.unit}</p>
            <form onSubmit={handleSaveAdjust} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {([{ id: 'masuk', label: 'Stok Masuk' }, { id: 'keluar', label: 'Stok Keluar' }, { id: 'penyesuaian', label: 'Opname Set' }] as const).map((t) => (
                  <button key={t.id} type="button" onClick={() => setMoveType(t.id)} className={`py-2 rounded-xl border text-xs font-semibold ${moveType === t.id ? 'border-[#0066FF] bg-blue-50 text-[#0066FF]' : 'border-slate-200 dark:border-slate-700'}`}>{t.label}</button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{moveType === 'penyesuaian' ? 'Stok Akhir' : 'Jumlah Unit'}</label>
                <input required type="number" min={canApproveNegative && allowNegative ? undefined : 0} value={qty} onChange={(e) => setQty(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Keterangan</label>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Restok supplier atau opname" className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
              </div>
              {canApproveNegative && moveType !== 'masuk' && (
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} className="mt-0.5 w-4 h-4 accent-amber-500" />
                  <span>Izinkan stok negatif (persetujuan khusus Admin/Owner)</span>
                </label>
              )}
              {adjustError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {adjustError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTargetProduct(null)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Batal</button>
                <button type="submit" className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
