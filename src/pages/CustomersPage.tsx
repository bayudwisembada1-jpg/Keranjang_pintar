import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Phone, MapPin, FileSpreadsheet, Award, X } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Customer } from '../types/pos';
import { exportToExcel, formatDateLongID, formatDateShortID, formatPaymentMethodLabel, formatRupiah } from '../utils/format';

export const CustomersPage: React.FC = () => {
  const { state, addCustomer, updateCustomer, deleteCustomer } = usePos();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');

  const customerStats = useMemo(() => {
    const map: Record<string, { count: number; totalSpent: number }> = {};
    state.transactions.forEach((tx) => {
      if (!tx.customerId || tx.status !== 'selesai') return;
      const cur = map[tx.customerId] ?? { count: 0, totalSpent: 0 };
      cur.count += 1;
      cur.totalSpent += tx.total;
      map[tx.customerId] = cur;
    });
    return map;
  }, [state.transactions]);

  const topCustomer = useMemo(() => {
    let best: { c: Customer; total: number; count: number } | null = null;
    state.customers.forEach((c) => {
      const s = customerStats[c.id];
      if (s && (!best || s.totalSpent > best.total)) {
        best = { c, total: s.totalSpent, count: s.count };
      }
    });
    return best as { c: Customer; total: number; count: number } | null;
  }, [state.customers, customerStats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [state.customers, search]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address);
    setNote(c.note ?? '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      note: note.trim() || undefined,
    };
    if (editing) updateCustomer(editing.id, payload);
    else addCustomer(payload);
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('laporan-pelanggan-keranjang-pintar.xlsx', [
      {
        name: 'Pelanggan',
        headers: ['Nama', 'No. HP', 'Email', 'Alamat', 'Jumlah Transaksi', 'Total Belanja (Rp)', 'Bergabung'],
        rows: state.customers.map((c) => {
          const s = customerStats[c.id] ?? { count: 0, totalSpent: 0 };
          return [c.name, c.phone, c.email, c.address, s.count, s.totalSpent, c.joinedAt];
        }),
      },
    ]);
  };

  const historyTxs = useMemo(() => {
    if (!historyCustomer) return [];
    return state.transactions.filter((t) => t.customerId === historyCustomer.id);
  }, [historyCustomer, state.transactions]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Data Pelanggan
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {state.customers.length} pelanggan terdaftar · Pantau riwayat & pelanggan paling aktif
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button onClick={handleExport} className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
            <FileSpreadsheet className="w-4 h-4" />
            Laporan Excel
          </button>
          <button onClick={openAdd} className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold">
            <Plus className="w-4 h-4" />
            Tambah Pelanggan
          </button>
        </div>
      </div>

      {topCustomer && (
        <div className="rounded-2xl bg-[#051B57] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-400/20 flex items-center justify-center text-amber-300 shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs text-amber-300 font-medium">Pelanggan Paling Aktif</div>
              <div className="text-lg font-bold">{topCustomer.c.name}</div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-xl font-bold font-mono tabular-nums text-amber-300">
              {formatRupiah(topCustomer.total)}
            </div>
            <div className="text-xs text-slate-300">{topCustomer.count} transaksi berhasil</div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nomor HP, atau email pelanggan..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((c) => {
          const stat = customerStats[c.id] ?? { count: 0, totalSpent: 0 };
          return (
            <div key={c.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold truncate">{c.name}</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">Bergabung {formatDateShortID(c.joinedAt)}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => openEdit(c)} aria-label="Edit" className="p-1.5 rounded-lg text-slate-400 hover:text-[#0066FF]"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteCustomer(c.id)} aria-label="Hapus" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono">{c.phone || '-'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{c.address || '-'}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <button
                  onClick={() => setHistoryCustomer(c)}
                  className="text-[#0066FF] font-semibold hover:underline"
                >
                  {stat.count} transaksi (riwayat)
                </button>
                <span className="font-mono font-bold tabular-nums text-[#0D9459] dark:text-emerald-400">
                  {formatRupiah(stat.totalSpent)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Customer Purchase History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold">Riwayat Pembelian</h2>
                <p className="text-xs text-slate-500">{historyCustomer.name} · {historyCustomer.phone}</p>
              </div>
              <button onClick={() => setHistoryCustomer(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {historyTxs.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">Belum ada riwayat pembelian.</div>
              ) : (
                historyTxs.map((tx) => (
                  <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-mono font-bold">{tx.invoiceNo}</div>
                      <div className="text-slate-500">{formatDateLongID(tx.date)} · {formatPaymentMethodLabel(tx.paymentMethod)}</div>
                    </div>
                    <div className="text-right font-mono font-bold">{formatRupiah(tx.total)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <h2 className="text-lg font-bold mb-4">{editing ? 'Edit Pelanggan' : 'Tambah Pelanggan Baru'}</h2>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Nama Lengkap</label>
                <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">No. Telepon</label>
                  <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Alamat</label>
                <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Catatan</label>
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
