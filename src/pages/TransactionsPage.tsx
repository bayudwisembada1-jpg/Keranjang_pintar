import React, { useMemo, useState } from 'react';
import {
  Search,
  FileSpreadsheet,
  ReceiptText,
  CheckCircle,
  XCircle,
  AlertOctagon,
  ShieldAlert,
  Loader2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Transaction, TransactionStatus } from '../types/pos';
import {
  exportToExcel,
  formatDateLongID,
  formatPaymentMethodLabel,
  formatRupiah,
  formatTimeID,
  formatTxStatusLabel,
} from '../utils/format';

export const TransactionsPage: React.FC = () => {
  const { state, authToken, setReceiptTx, updateTransactionStatus, cancelTransaction, currentUser } = usePos();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'tunai' | 'qris' | 'transfer' | 'kombinasi'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  // Authorized cancellation modal state
  const [cancelTarget, setCancelTarget] = useState<Transaction | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authorizing, setAuthorizing] = useState(false);

  const isPrivileged =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.transactions.filter((t) => {
      if (methodFilter !== 'all' && t.paymentMethod !== methodFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (dateStart && t.date < dateStart) return false;
      if (dateEnd && t.date > dateEnd) return false;
      if (!q) return true;
      return (
        t.invoiceNo.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.cashier.toLowerCase().includes(q)
      );
    });
  }, [state.transactions, search, methodFilter, statusFilter, dateStart, dateEnd]);

  const totalSuccess = useMemo(
    () => filtered.filter((t) => t.status === 'selesai').reduce((s, t) => s + t.total, 0),
    [filtered]
  );

  const openCancelDialog = (tx: Transaction) => {
    setCancelTarget(tx);
    setCancelReason('');
    setAuthUsername('');
    setAuthPassword('');
    setAuthError('');
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    if (cancelReason.trim().length < 3) {
      setAuthError('Masukkan alasan pembatalan (min. 3 karakter).');
      return;
    }

    if (isPrivileged) {
      cancelTransaction(cancelTarget.id, cancelReason.trim(), currentUser?.fullName);
      setCancelTarget(null);
      return;
    }

    // Kasir requires real server-side Admin/Owner authorization
    setAuthorizing(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/verify-override', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword,
          reason: `Batal ${cancelTarget.invoiceNo}: ${cancelReason.trim()}`,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; approverName?: string; error?: string };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Otorisasi ditolak.');
        return;
      }
      cancelTransaction(cancelTarget.id, cancelReason.trim(), data.approverName);
      setCancelTarget(null);
    } catch {
      setAuthError('Gagal terhubung ke server untuk verifikasi otorisasi.');
    } finally {
      setAuthorizing(false);
    }
  };

  const handleExportExcel = () => {
    exportToExcel('riwayat-transaksi-keranjang-pintar.xlsx', [
      {
        name: 'Transaksi',
        headers: ['Invoice', 'Tanggal', 'Kasir', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'PPN', 'Total', 'Laba Kotor', 'Status', 'Alasan Batal', 'Otorisasi'],
        rows: filtered.map((t) => [
          t.invoiceNo,
          t.date,
          t.cashier,
          t.customerName,
          formatPaymentMethodLabel(t.paymentMethod),
          t.subtotal,
          t.discount + (t.itemDiscountTotal ?? 0),
          t.tax,
          t.total,
          t.grossProfit,
          formatTxStatusLabel(t.status),
          t.cancelReason ?? '',
          t.authorizedBy ?? '',
        ]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Riwayat Transaksi
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} transaksi · Total berhasil {formatRupiah(totalSuccess)}
          </p>
        </div>
        <button
          onClick={handleExportExcel}
          className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold self-start sm:self-auto no-print cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Ekspor Excel
        </button>
      </div>

      {/* Filters including Date Range */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col xl:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari invoice, pelanggan, atau kasir..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateStart}
            onChange={(e) => setDateStart(e.target.value)}
            aria-label="Tanggal mulai"
            className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
          />
          <input
            type="date"
            value={dateEnd}
            onChange={(e) => setDateEnd(e.target.value)}
            aria-label="Tanggal akhir"
            className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
          />
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as typeof methodFilter)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="all">Semua Metode</option>
            <option value="tunai">Tunai</option>
            <option value="qris">QRIS</option>
            <option value="transfer">Transfer Bank</option>
            <option value="kombinasi">Kombinasi</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="all">Semua Status</option>
            <option value="selesai">Berhasil</option>
            <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
            <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
            <option value="gagal">Gagal</option>
            <option value="dibatalkan">Dibatalkan</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5">Invoice &amp; Waktu</th>
                <th className="px-4 py-3.5">Pelanggan / Kasir</th>
                <th className="px-4 py-3.5">Metode</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right no-print">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((tx) => {
                const isPending =
                  tx.status === 'menunggu_pembayaran' || tx.status === 'menunggu_verifikasi';
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {tx.invoiceNo}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatDateLongID(tx.date)} · {formatTimeID(tx.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[13px] text-slate-800 dark:text-slate-200 font-medium">
                        {tx.customerName}
                      </div>
                      <div className="text-[11px] text-slate-400">Kasir: {tx.cashier}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {formatPaymentMethodLabel(tx.paymentMethod)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] font-bold tabular-nums">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span
                        className={
                          tx.status === 'selesai'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isPending
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }
                      >
                        {formatTxStatusLabel(tx.status)}
                      </span>
                      {tx.cancelReason && (
                        <div className="text-[10px] font-normal text-slate-400 mt-0.5 max-w-[180px] truncate" title={tx.cancelReason}>
                          {tx.cancelReason}
                          {tx.authorizedBy ? ` (${tx.authorizedBy})` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      <div className="inline-flex items-center gap-1">
                        {isPending && isPrivileged && (
                          <>
                            <button
                              onClick={() => updateTransactionStatus(tx.id, 'selesai')}
                              title="Verifikasi Berhasil & Kurangi Stok"
                              aria-label="Verifikasi Berhasil"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => updateTransactionStatus(tx.id, 'gagal')}
                              title="Tandai Gagal"
                              aria-label="Tandai Gagal"
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                            >
                              <AlertOctagon className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setReceiptTx(tx)}
                          title="Cetak / Unduh Struk"
                          aria-label="Cetak Struk"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0066FF] hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                        >
                          <ReceiptText className="w-4 h-4" />
                        </button>
                        {tx.status !== 'dibatalkan' && tx.status !== 'gagal' && (
                          <button
                            onClick={() => openCancelDialog(tx)}
                            title={isPrivileged ? 'Batalkan Transaksi' : 'Batalkan Transaksi (Perlu Otorisasi Admin)'}
                            aria-label="Batalkan Transaksi"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    Tidak ada transaksi sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Authorized Transaction Cancellation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[1px]">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-600">
                <ShieldAlert className="w-4 h-4" />
                Batalkan Transaksi {cancelTarget.invoiceNo}
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Total: <strong className="font-mono">{formatRupiah(cancelTarget.total)}</strong>. Jika stok sudah terpotong, stok akan dikembalikan otomatis ke inventaris.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Alasan Pembatalan *
                </label>
                <input
                  required
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Contoh: Salah input jumlah barang / retur pelanggan"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              {!isPrivileged && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 space-y-2.5">
                  <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                    Otorisasi Diperlukan — Masukkan akun Admin / Owner untuk menyetujui pembatalan ini.
                  </div>
                  <input
                    required
                    type="text"
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value)}
                    placeholder="Username Admin / Owner"
                    autoComplete="off"
                    className="w-full h-9 px-3 rounded-lg border border-amber-200 bg-white dark:bg-slate-900 text-xs"
                  />
                  <input
                    required
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Password Admin / Owner"
                    autoComplete="new-password"
                    className="w-full h-9 px-3 rounded-lg border border-amber-200 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              )}

              {authError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {authError}
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={authorizing}
                className="h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {authorizing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Konfirmasi Batal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
