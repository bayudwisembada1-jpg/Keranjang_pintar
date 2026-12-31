import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FileSpreadsheet,
  Truck,
  CheckCircle2,
  XCircle,
  Lock,
  X,
  Trash2,
  Printer,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { PurchaseItem, PurchaseStatus } from '../types/pos';
import { exportToExcel, formatDateLongID, formatRupiah, todayISO } from '../utils/format';

export const PurchasesPage: React.FC = () => {
  const { state, canAccess, createPurchase, receivePurchase, cancelPurchase, addSupplier, notify } = usePos();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseStatus>('all');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  // Create PO Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [quickSupplierName, setQuickSupplierName] = useState('');
  const [poDate, setPoDate] = useState(() => todayISO());
  const [paymentMethod, setPaymentMethod] = useState<'tunai' | 'transfer' | 'tempo'>('transfer');
  const [receiveNow, setReceiveNow] = useState(true);
  const [updateCostPrice, setUpdateCostPrice] = useState(true);
  const [discount, setDiscount] = useState('0');
  const [shippingCost, setShippingCost] = useState('0');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<PurchaseItem[]>([]);

  // Line builder
  const [pickProductId, setPickProductId] = useState('');
  const [pickQty, setPickQty] = useState('10');
  const [pickCost, setPickCost] = useState('');

  if (!canAccess('purchases')) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Akses Dibatasi</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Menu Pembelian Barang hanya dapat diakses oleh peran <strong>Admin</strong>, <strong>Owner</strong>, atau <strong>Gudang</strong>.
        </p>
      </div>
    );
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.purchases.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (dateStart && po.date < dateStart) return false;
      if (dateEnd && po.date > dateEnd) return false;
      if (!q) return true;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [state.purchases, search, statusFilter, dateStart, dateEnd]);

  const totalReceived = useMemo(
    () => filtered.filter((p) => p.status === 'diterima').reduce((s, p) => s + p.total, 0),
    [filtered]
  );

  const openModal = () => {
    setSupplierId(state.suppliers[0]?.id ?? '');
    setQuickSupplierName('');
    setPoDate(todayISO());
    setPaymentMethod('transfer');
    setReceiveNow(true);
    setUpdateCostPrice(true);
    setDiscount('0');
    setShippingCost('0');
    setNote('');
    setLines([]);
    const firstProd = state.products[0];
    setPickProductId(firstProd?.id ?? '');
    setPickQty('10');
    setPickCost(firstProd ? String(firstProd.costPrice) : '');
    setModalOpen(true);
  };

  const handleProductPick = (prodId: string) => {
    setPickProductId(prodId);
    const prod = state.products.find((p) => p.id === prodId);
    if (prod) setPickCost(String(prod.costPrice));
  };

  const addLineItem = () => {
    const prod = state.products.find((p) => p.id === pickProductId);
    if (!prod) return;
    const qtyNum = Math.max(1, Math.round(Number(pickQty) || 1));
    const costNum = Math.max(0, Math.round(Number(pickCost) || prod.costPrice));
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === prod.id);
      if (existing) {
        const nextQty = existing.qty + qtyNum;
        return prev.map((l) =>
          l.productId === prod.id
            ? { ...l, qty: nextQty, costPrice: costNum, subtotal: nextQty * costNum }
            : l
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          qty: qtyNum,
          costPrice: costNum,
          subtotal: qtyNum * costNum,
        },
      ];
    });
    setPickQty('10');
  };

  const subtotalLines = lines.reduce((s, l) => s + l.subtotal, 0);
  const discNum = Math.max(0, Math.round(Number(discount) || 0));
  const shipNum = Math.max(0, Math.round(Number(shippingCost) || 0));
  const grandTotal = Math.max(0, subtotalLines - discNum + shipNum);

  const handleSubmitPO = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      notify('Tambahkan minimal 1 barang pembelian.', 'error');
      return;
    }
    let resolvedSupplierId = supplierId;
    if (!resolvedSupplierId && quickSupplierName.trim()) {
      const created = addSupplier({
        name: quickSupplierName.trim(),
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
      });
      resolvedSupplierId = created.id;
    }
    createPurchase({
      supplierId: resolvedSupplierId,
      date: poDate,
      items: lines,
      discount: discNum,
      shippingCost: shipNum,
      paymentMethod,
      receiveNow,
      updateCostPrice,
      note,
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToExcel('laporan-pembelian-keranjang-pintar.xlsx', [
      {
        name: 'Pembelian Barang',
        headers: ['No. PO', 'Tanggal', 'Supplier', 'Jumlah Item', 'Subtotal', 'Diskon', 'Ongkir', 'Total', 'Metode', 'Status', 'Catatan'],
        rows: filtered.map((p) => [
          p.poNumber,
          p.date,
          p.supplierName,
          p.items.reduce((s, i) => s + i.qty, 0),
          p.subtotal,
          p.discount,
          p.shippingCost,
          p.total,
          p.paymentMethod.toUpperCase(),
          p.status === 'diterima' ? 'Diterima' : p.status === 'dipesan' ? 'Dipesan' : 'Dibatalkan',
          p.note ?? '',
        ]),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Pembelian Barang (PO)
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} transaksi · Total diterima {formatRupiah(totalReceived)} · Stok bertambah otomatis saat diterima
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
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
            onClick={openModal}
            className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Pembelian Baru
          </button>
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
            placeholder="Cari no. PO, supplier, atau nama barang..."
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            <option value="all">Semua Status</option>
            <option value="dipesan">Dipesan</option>
            <option value="diterima">Diterima</option>
            <option value="dibatalkan">Dibatalkan</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Truck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Belum ada catatan pembelian barang
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Catat pembelian stok dari supplier di sini. Saat status ditandai <strong>Diterima</strong>, stok produk akan bertambah otomatis dan tercatat di kartu stok.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="px-5 py-3.5">No. PO / Tanggal</th>
                  <th className="px-4 py-3.5">Supplier</th>
                  <th className="px-4 py-3.5">Rincian Barang</th>
                  <th className="px-4 py-3.5">Metode</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {po.poNumber}
                      </div>
                      <div className="text-[11px] text-slate-400">{formatDateLongID(po.date)}</div>
                    </td>
                    <td className="px-4 py-3 text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                      {po.supplierName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {po.items.map((i) => `${i.name} (×${i.qty})`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-xs uppercase font-semibold text-slate-600 dark:text-slate-300">
                      {po.paymentMethod}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[13px] font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatRupiah(po.total)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold ${
                          po.status === 'diterima'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : po.status === 'dipesan'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {po.status === 'diterima'
                          ? 'Diterima'
                          : po.status === 'dipesan'
                            ? 'Dipesan'
                            : 'Dibatalkan'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right no-print">
                      {po.status === 'dipesan' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => receivePurchase(po.id, true)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terima
                          </button>
                          <button
                            onClick={() => cancelPurchase(po.id)}
                            aria-label="Batalkan PO"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {po.stockAdded ? 'Stok masuk' : '-'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Purchase Order Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmitPO}
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Catat Pembelian Barang Baru
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Supplier
                  </label>
                  {state.suppliers.length > 0 ? (
                    <select
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    >
                      <option value="">Supplier Umum / Baru</option>
                      {state.suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={quickSupplierName}
                      onChange={(e) => setQuickSupplierName(e.target.value)}
                      placeholder="Nama supplier baru (opsional)"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={poDate}
                    onChange={(e) => setPoDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Product Line Adder */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Tambah Item Barang
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={pickProductId}
                    onChange={(e) => handleProductPick(e.target.value)}
                    className="sm:col-span-5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok: {p.stock})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={pickQty}
                    onChange={(e) => setPickQty(e.target.value)}
                    placeholder="Qty"
                    className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    value={pickCost}
                    onChange={(e) => setPickCost(e.target.value)}
                    placeholder="Harga beli"
                    className="sm:col-span-3 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="sm:col-span-2 h-9 rounded-lg bg-[#051B57] hover:bg-[#0A2E8A] text-white text-xs font-semibold cursor-pointer"
                  >
                    + Tambah
                  </button>
                </div>

                {lines.length > 0 && (
                  <div className="divide-y divide-slate-200 dark:divide-slate-700 pt-1">
                    {lines.map((l) => (
                      <div key={l.productId} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">{l.name}</div>
                          <div className="font-mono text-slate-500">
                            {l.qty} × {formatRupiah(l.costPrice)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold tabular-nums">{formatRupiah(l.subtotal)}</span>
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((x) => x.productId !== l.productId))}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Diskon Supplier (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Ongkos Kirim (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Pembayaran
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="transfer">Transfer Bank</option>
                    <option value="tunai">Tunai</option>
                    <option value="tempo">Tempo / Hutang</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={receiveNow}
                    onChange={(e) => setReceiveNow(e.target.checked)}
                    className="w-4 h-4 accent-[#0066FF]"
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Barang sudah diterima (tambah stok otomatis sekarang)
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateCostPrice}
                    onChange={(e) => setUpdateCostPrice(e.target.checked)}
                    className="w-4 h-4 accent-[#0066FF]"
                  />
                  <span className="text-slate-600 dark:text-slate-300">
                    Perbarui harga beli / HPP produk sesuai nota pembelian ini
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Catatan / No. Faktur Supplier
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Faktur INV-SUP-001"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-slate-900">
              <div className="text-xs">
                <span className="text-slate-500">Total Pembelian:</span>{' '}
                <span className="font-mono text-base font-extrabold tabular-nums text-[#0066FF]">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
                >
                  Simpan Pembelian
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
