import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Building2, FileSpreadsheet, Lock, X, Phone, Mail, MapPin } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Supplier } from '../types/pos';
import { exportToExcel, formatRupiah } from '../utils/format';

export const SuppliersPage: React.FC = () => {
  const { state, canAccess, addSupplier, updateSupplier, deleteSupplier } = usePos();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');

  if (!canAccess('suppliers')) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Akses Dibatasi</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Menu Supplier hanya dapat diakses oleh peran <strong>Admin</strong>, <strong>Owner</strong>, atau <strong>Gudang</strong>.
        </p>
      </div>
    );
  }

  const purchaseStats = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    state.purchases
      .filter((po) => po.status !== 'dibatalkan')
      .forEach((po) => {
        const cur = map[po.supplierId] ?? { count: 0, total: 0 };
        cur.count += 1;
        cur.total += po.total;
        map[po.supplierId] = cur;
      });
    return map;
  }, [state.purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.suppliers;
    return state.suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [state.suppliers, search]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setName(s.name);
    setContactPerson(s.contactPerson);
    setPhone(s.phone);
    setEmail(s.email);
    setAddress(s.address);
    setNote(s.note ?? '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      note: note.trim() || undefined,
    };
    if (editing) {
      updateSupplier(editing.id, payload);
    } else {
      addSupplier(payload);
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('data-supplier-keranjang-pintar.xlsx', [
      {
        name: 'Supplier',
        headers: ['Nama Supplier', 'PIC', 'Telepon / WA', 'Email', 'Alamat', 'Jumlah PO', 'Total Pembelian', 'Catatan'],
        rows: filtered.map((s) => {
          const stat = purchaseStats[s.id] ?? { count: 0, total: 0 };
          return [s.name, s.contactPerson, s.phone, s.email, s.address, stat.count, stat.total, s.note ?? ''];
        }),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Data Supplier
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {state.suppliers.length} supplier terdaftar · Terintegrasi dengan pembelian barang &amp; stok
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            onClick={handleExport}
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button
            onClick={openAdd}
            className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Supplier
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama supplier, PIC, nomor HP, atau email..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-12 text-center space-y-3">
          <Building2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {state.suppliers.length === 0 ? 'Belum ada data supplier' : 'Supplier tidak ditemukan'}
          </div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Tambahkan pemasok barang Anda agar pencatatan pembelian (PO) dan riwayat pasokan stok lebih terstruktur.
          </p>
          {state.suppliers.length === 0 && (
            <button
              onClick={openAdd}
              className="h-9 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Supplier Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const stat = purchaseStats[s.id] ?? { count: 0, total: 0 };
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {s.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      PIC: {s.contactPerson || '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 no-print">
                    {confirmDeleteId === s.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            deleteSupplier(s.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                        >
                          Hapus
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => openEdit(s)}
                          aria-label="Edit supplier"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0066FF] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(s.id)}
                          aria-label="Hapus supplier"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {s.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono">{s.phone}</span>
                    </div>
                  )}
                  {s.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{s.email}</span>
                    </div>
                  )}
                  {s.address && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{s.address}</span>
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">{stat.count} transaksi PO</span>
                  <span className="font-mono font-bold tabular-nums text-[#0066FF] dark:text-blue-400">
                    {formatRupiah(stat.total)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit Supplier' : 'Tambah Supplier Baru'}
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
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Supplier / Perusahaan *
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: PT Sumber Makmur"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nama PIC / Sales
                  </label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Contoh: Pak Hendra"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sales@supplier.id"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Alamat gudang / kantor"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Catatan (Termin pembayaran, dll.)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Opsional"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
              >
                {editing ? 'Simpan Perubahan' : 'Simpan Supplier'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
