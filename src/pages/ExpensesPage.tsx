import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil, FileSpreadsheet, Lock } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { EXPENSE_CATEGORIES } from '../config/seedData';
import type { Expense, ExpenseCategory } from '../types/pos';
import { exportToExcel, formatDateLongID, formatRupiah, todayISO } from '../utils/format';

export const ExpensesPage: React.FC = () => {
  const { state, addExpense, updateExpense, deleteExpense, selectedDate, canAccess } = usePos();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>('Listrik');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptRef, setReceiptRef] = useState('');
  const [note, setNote] = useState('');

  if (!canAccess('expenses')) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold">Akses Dibatasi</h2>
        <p className="text-sm text-slate-500">Pengelolaan biaya operasional hanya tersedia untuk Admin, Owner, dan Administrator.</p>
      </div>
    );
  }

  const totalAll = useMemo(() => state.expenses.reduce((s, e) => s + e.amount, 0), [state.expenses]);
  const totalSelectedDay = useMemo(
    () => state.expenses.filter((e) => e.date === selectedDate).reduce((s, e) => s + e.amount, 0),
    [state.expenses, selectedDate]
  );

  const openAdd = () => {
    setEditing(null);
    setDate(todayISO());
    setCategory('Listrik');
    setDescription('');
    setAmount('');
    setReceiptRef('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setDate(e.date);
    setCategory(e.category);
    setDescription(e.description);
    setAmount(String(e.amount));
    setReceiptRef(e.receiptRef ?? '');
    setNote(e.note ?? '');
    setModalOpen(true);
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const numeric = Math.max(0, Math.round(Number(amount) || 0));
    if (!description.trim() || numeric <= 0) return;
    const payload = {
      date,
      category,
      description: description.trim(),
      amount: numeric,
      receiptRef: receiptRef.trim() || undefined,
      note: note.trim() || undefined,
    };
    if (editing) updateExpense(editing.id, payload);
    else addExpense(payload);
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('pengeluaran-keranjang-pintar.xlsx', [
      {
        name: 'Pengeluaran',
        headers: ['Tanggal', 'Kategori', 'Deskripsi', 'Nominal', 'Bukti Transaksi', 'Catatan'],
        rows: state.expenses.map((e) => [e.date, e.category, e.description, e.amount, e.receiptRef ?? '-', e.note ?? '-']),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Pengeluaran Operasional
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Terhubung langsung ke laporan laba rugi Dashboard & Laporan Keuangan
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            onClick={handleExport}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Excel
          </button>
          <button
            onClick={openAdd}
            className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Catat Pengeluaran
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500">Pengeluaran ({formatDateLongID(selectedDate)})</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">{formatRupiah(totalSelectedDay)}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500">Total Pengeluaran ({state.expenses.length} item)</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {formatRupiah(totalAll)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5">Deskripsi</th>
                <th className="px-4 py-3.5">Bukti Transaksi</th>
                <th className="px-4 py-3.5 text-right">Nominal</th>
                <th className="px-5 py-3.5 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.expenses.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {formatDateLongID(e.date)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {e.category}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white">{e.description}</div>
                    {e.note && <div className="text-[11px] text-slate-500">{e.note}</div>}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{e.receiptRef || '-'}</td>
                  <td className="px-4 py-3 text-right font-mono text-[13px] font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {formatRupiah(e.amount)}
                  </td>
                  <td className="px-5 py-3 text-right no-print">
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => openEdit(e)} aria-label="Edit" className="p-1.5 rounded-lg text-slate-400 hover:text-[#0066FF]">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteExpense(e.id)} aria-label="Hapus" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <h2 className="text-lg font-bold mb-4">{editing ? 'Edit Pengeluaran' : 'Catat Pengeluaran Baru'}</h2>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Tanggal</label>
                  <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Kategori</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm">
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Deskripsi</label>
                <input required type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Nominal (Rp)</label>
                  <input required type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">No. Bukti / Nota</label>
                  <input type="text" value={receiptRef} onChange={(e) => setReceiptRef(e.target.value)} placeholder="Nota #001" className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Keterangan (Opsional)</label>
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold">Batal</button>
                <button type="submit" className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-sm font-semibold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
