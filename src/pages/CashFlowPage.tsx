import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Printer,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Lock,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { exportToExcel, formatDateLongID, formatRupiah, startOfMonthISO, todayISO } from '../utils/format';

interface UnifiedCashRow {
  id: string;
  date: string;
  type: 'masuk' | 'keluar';
  source: 'Penjualan' | 'Pembelian' | 'Pengeluaran' | 'Manual';
  category: string;
  description: string;
  reference: string;
  amount: number;
  deletableManualId?: string;
}

export const CashFlowPage: React.FC = () => {
  const { state, canAccess, addCashEntry, deleteCashEntry } = usePos();
  const [dateStart, setDateStart] = useState(() => startOfMonthISO(todayISO()));
  const [dateEnd, setDateEnd] = useState(() => todayISO());
  const [typeFilter, setTypeFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [entryType, setEntryType] = useState<'masuk' | 'keluar'>('masuk');
  const [category, setCategory] = useState('Modal Tambahan');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => todayISO());
  const [reference, setReference] = useState('');

  if (!canAccess('cashflow')) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Akses Dibatasi</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Menu Kas Masuk &amp; Keluar hanya dapat diakses oleh peran <strong>Admin</strong> atau <strong>Owner</strong>.
        </p>
      </div>
    );
  }

  const allRows = useMemo<UnifiedCashRow[]>(() => {
    const rows: UnifiedCashRow[] = [];

    state.transactions
      .filter((t) => t.status === 'selesai')
      .forEach((t) => {
        rows.push({
          id: `tx_${t.id}`,
          date: t.date,
          type: 'masuk',
          source: 'Penjualan',
          category: `Penjualan (${t.paymentMethod.toUpperCase()})`,
          description: `${t.customerName} — ${t.items.length} item`,
          reference: t.invoiceNo,
          amount: t.total,
        });
      });

    state.purchases
      .filter((p) => p.status === 'diterima' && p.paymentMethod !== 'tempo')
      .forEach((p) => {
        rows.push({
          id: `po_${p.id}`,
          date: p.date,
          type: 'keluar',
          source: 'Pembelian',
          category: `Pembelian (${p.paymentMethod.toUpperCase()})`,
          description: `Dari ${p.supplierName}`,
          reference: p.poNumber,
          amount: p.total,
        });
      });

    state.expenses.forEach((e) => {
      rows.push({
        id: `exp_${e.id}`,
        date: e.date,
        type: 'keluar',
        source: 'Pengeluaran',
        category: e.category,
        description: e.description,
        reference: e.receiptRef || '-',
        amount: e.amount,
      });
    });

    state.cashEntries.forEach((c) => {
      rows.push({
        id: `cf_${c.id}`,
        date: c.date,
        type: c.type,
        source: 'Manual',
        category: c.category,
        description: c.description,
        reference: c.reference || '-',
        amount: c.amount,
        deletableManualId: c.id,
      });
    });

    return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [state.transactions, state.purchases, state.expenses, state.cashEntries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (dateStart && r.date < dateStart) return false;
      if (dateEnd && r.date > dateEnd) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q)
      );
    });
  }, [allRows, dateStart, dateEnd, typeFilter, search]);

  const summary = useMemo(() => {
    const totalMasuk = filtered.filter((r) => r.type === 'masuk').reduce((s, r) => s + r.amount, 0);
    const totalKeluar = filtered.filter((r) => r.type === 'keluar').reduce((s, r) => s + r.amount, 0);
    return { totalMasuk, totalKeluar, saldo: totalMasuk - totalKeluar };
  }, [filtered]);

  const openAdd = (t: 'masuk' | 'keluar') => {
    setEntryType(t);
    setCategory(t === 'masuk' ? 'Modal Tambahan' : 'Pengambilan / Prive');
    setDescription('');
    setAmount('');
    setDate(todayISO());
    setReference('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Math.max(0, Math.round(Number(amount) || 0));
    if (!description.trim() || numAmount <= 0) return;
    addCashEntry({
      date,
      type: entryType,
      category: category.trim() || (entryType === 'masuk' ? 'Kas Masuk Lain' : 'Kas Keluar Lain'),
      description: description.trim(),
      amount: numAmount,
      reference: reference.trim() || undefined,
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel(`arus-kas-${dateStart}-sd-${dateEnd}.xlsx`, [
      {
        name: 'Kas Masuk & Keluar',
        headers: ['Tanggal', 'Jenis', 'Sumber', 'Kategori', 'Keterangan', 'Referensi', 'Nominal'],
        rows: filtered.map((r) => [
          r.date,
          r.type === 'masuk' ? 'Kas Masuk' : 'Kas Keluar',
          r.source,
          r.category,
          r.description,
          r.reference,
          r.type === 'masuk' ? r.amount : -r.amount,
        ]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Kas Masuk &amp; Kas Keluar
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Terintegrasi otomatis dengan penjualan, pembelian lunas, pengeluaran operasional &amp; catatan manual
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            onClick={() => window.print()}
            className="h-10 inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            onClick={handleExport}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button
            onClick={() => openAdd('masuk')}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Kas Masuk
          </button>
          <button
            onClick={() => openAdd('keluar')}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Kas Keluar
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
            Total Kas Masuk
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatRupiah(summary.totalMasuk)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
            Total Kas Keluar
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {formatRupiah(summary.totalKeluar)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500">Arus Kas Bersih (Periode)</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              summary.saldo >= 0 ? 'text-[#0066FF] dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatRupiah(summary.saldo)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan, kategori, sumber, atau referensi..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateStart}
            onChange={(e) => setDateStart(e.target.value)}
            className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
          />
          <input
            type="date"
            value={dateEnd}
            onChange={(e) => setDateEnd(e.target.value)}
            className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="all">Semua Arus Kas</option>
            <option value="masuk">Kas Masuk</option>
            <option value="keluar">Kas Keluar</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Sumber</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Keterangan</th>
                <th className="px-4 py-3.5">Referensi</th>
                <th className="px-4 py-3.5 text-right">Nominal</th>
                <th className="px-5 py-3.5 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {formatDateLongID(r.date)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {r.source}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{r.category}</td>
                  <td className="px-4 py-3 text-[13px] text-slate-800 dark:text-slate-200">{r.description}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{r.reference}</td>
                  <td
                    className={`px-4 py-3 text-right font-mono text-[13px] font-bold tabular-nums whitespace-nowrap ${
                      r.type === 'masuk' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {r.type === 'masuk' ? '+' : '-'}
                    {formatRupiah(r.amount)}
                  </td>
                  <td className="px-5 py-3 text-right no-print">
                    {r.deletableManualId ? (
                      <button
                        onClick={() => deleteCashEntry(r.deletableManualId!)}
                        aria-label="Hapus catatan kas"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Otomatis</span>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                    Belum ada catatan arus kas pada rentang ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Catat {entryType === 'masuk' ? 'Kas Masuk' : 'Kas Keluar'} Manual
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tanggal
                  </label>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nominal (Rp) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="100000"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <input
                  required
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Keterangan *
                </label>
                <input
                  required
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Tambahan modal kasir pagi"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  No. Referensi / Bukti
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Opsional"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`h-10 px-5 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                  entryType === 'masuk' ? 'bg-[#0066FF] hover:bg-[#0050CC]' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
