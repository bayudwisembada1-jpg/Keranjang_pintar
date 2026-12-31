import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Lock,
  TrendingUp,
  Truck,
  Boxes,
  Award,
  UserCheck,
  ArrowLeftRight,
  Search,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import {
  exportToExcel,
  formatDateLongID,
  formatPaymentMethodLabel,
  formatRupiah,
  formatTxStatusLabel,
  startOfMonthISO,
  startOfWeekISO,
  startOfYearISO,
  todayISO,
} from '../utils/format';

type ReportPeriod = 'harian' | 'mingguan' | 'bulanan' | 'tahunan' | 'kustom';
type ReportTab = 'pnl' | 'purchases' | 'stock' | 'bestsellers' | 'cashiers' | 'cashflow';

interface UnifiedCashRow {
  id: string;
  date: string;
  type: 'masuk' | 'keluar';
  source: 'Penjualan' | 'Pembelian' | 'Pengeluaran' | 'Manual';
  category: string;
  description: string;
  amount: number;
  refNo?: string;
}

const REPORT_TABS: { id: ReportTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'pnl', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'purchases', label: 'Pembelian', icon: Truck },
  { id: 'stock', label: 'Stok Barang', icon: Boxes },
  { id: 'bestsellers', label: 'Produk Terlaris', icon: Award },
  { id: 'cashiers', label: 'Transaksi Kasir', icon: UserCheck },
  { id: 'cashflow', label: 'Kas Masuk/Keluar', icon: ArrowLeftRight },
];

export const ReportsPage: React.FC = () => {
  const { state, canAccess, logActivity, notify } = usePos();
  const [activeTab, setActiveTab] = useState<ReportTab>('pnl');
  const [period, setPeriod] = useState<ReportPeriod>('bulanan');
  const [customStart, setCustomStart] = useState(() => startOfMonthISO(todayISO()));
  const [customEnd, setCustomEnd] = useState(() => todayISO());
  const [cashierFilter, setCashierFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState<'all' | 'tunai' | 'qris' | 'transfer' | 'kombinasi'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  const { startDate, endDate } = useMemo(() => {
    const today = todayISO();
    if (period === 'harian') return { startDate: today, endDate: today };
    if (period === 'mingguan') return { startDate: startOfWeekISO(today), endDate: today };
    if (period === 'bulanan') return { startDate: startOfMonthISO(today), endDate: today };
    if (period === 'tahunan') return { startDate: startOfYearISO(today), endDate: today };
    return { startDate: customStart, endDate: customEnd };
  }, [period, customStart, customEnd]);

  const cashiers = useMemo(() => {
    const set = new Set<string>();
    state.transactions.forEach((t) => set.add(t.cashier));
    return Array.from(set);
  }, [state.transactions]);

  const categoryMap = useMemo(() => {
    const map: Record<string, string> = {};
    state.categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [state.categories]);

  const filteredAllTxs = useMemo(() => {
    return state.transactions.filter((t) => {
      if (t.date < startDate || t.date > endDate) return false;
      if (cashierFilter !== 'all' && t.cashier !== cashierFilter) return false;
      if (methodFilter !== 'all' && t.paymentMethod !== methodFilter) return false;
      return true;
    });
  }, [state.transactions, startDate, endDate, cashierFilter, methodFilter]);

  const successTxs = useMemo(
    () => filteredAllTxs.filter((t) => t.status === 'selesai'),
    [filteredAllTxs]
  );

  const cancelledTxs = useMemo(
    () => filteredAllTxs.filter((t) => t.status === 'dibatalkan'),
    [filteredAllTxs]
  );

  const periodExpenses = useMemo(
    () => state.expenses.filter((e) => e.date >= startDate && e.date <= endDate),
    [state.expenses, startDate, endDate]
  );

  // P&L summary
  const summary = useMemo(() => {
    const penjualanKotor = successTxs.reduce((s, t) => s + t.subtotal, 0);
    const totalDiskon = successTxs.reduce(
      (s, t) => s + t.discount + (t.itemDiscountTotal ?? 0),
      0
    );
    const totalRetur = cancelledTxs.reduce((s, t) => s + t.total, 0);
    const penjualanBersih = Math.max(0, penjualanKotor - totalDiskon);
    const totalHPP = successTxs.reduce((s, t) => s + t.totalCost, 0);
    const labaKotor = penjualanBersih - totalHPP;
    const biayaOperasional = periodExpenses.reduce((s, e) => s + e.amount, 0);
    const labaBersih = labaKotor - biayaOperasional;
    const pajakTerkumpul = successTxs.reduce((s, t) => s + t.tax, 0);

    const tunai = successTxs.filter((t) => t.paymentMethod === 'tunai').reduce((s, t) => s + t.total, 0);
    const qris = successTxs.filter((t) => t.paymentMethod === 'qris').reduce((s, t) => s + t.total, 0);
    const transfer = successTxs.filter((t) => t.paymentMethod === 'transfer').reduce((s, t) => s + t.total, 0);
    const kombinasi = successTxs.filter((t) => t.paymentMethod === 'kombinasi').reduce((s, t) => s + t.total, 0);

    return {
      penjualanKotor,
      totalDiskon,
      totalRetur,
      penjualanBersih,
      totalHPP,
      labaKotor,
      biayaOperasional,
      labaBersih,
      pajakTerkumpul,
      totalTransaksi: successTxs.length,
      tunai,
      qris,
      transfer,
      kombinasi,
    };
  }, [successTxs, cancelledTxs, periodExpenses]);

  // Purchases report
  const periodPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (state.purchases ?? []).filter((p) => {
      if (p.date < startDate || p.date > endDate) return false;
      if (!q) return true;
      return (
        p.poNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q)
      );
    });
  }, [state.purchases, startDate, endDate, searchQuery]);

  const purchaseStats = useMemo(() => {
    const received = periodPurchases.filter((p) => p.status === 'diterima');
    const pending = periodPurchases.filter((p) => p.status === 'dipesan');
    const totalReceived = received.reduce((s, p) => s + p.total, 0);
    const totalItemsReceived = received.reduce(
      (s, p) => s + p.items.reduce((is, it) => is + it.qty, 0),
      0
    );
    return {
      count: periodPurchases.length,
      receivedCount: received.length,
      pendingCount: pending.length,
      totalReceived,
      totalItemsReceived,
    };
  }, [periodPurchases]);

  // Stock report
  const stockRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.products.filter((p) => {
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (stockFilter === 'low' && (p.stock === 0 || p.stock > p.minStock)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (categoryMap[p.categoryId] ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.products, stockFilter, searchQuery, categoryMap]);

  const stockStats = useMemo(() => {
    const totalUnits = state.products.reduce((s, p) => s + p.stock, 0);
    const hppValue = state.products.reduce((s, p) => s + Math.max(0, p.stock) * p.costPrice, 0);
    const sellValue = state.products.reduce((s, p) => s + Math.max(0, p.stock) * p.sellPrice, 0);
    const lowCount = state.products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
    const outCount = state.products.filter((p) => p.stock <= 0).length;
    return { totalUnits, hppValue, sellValue, lowCount, outCount };
  }, [state.products]);

  // Best sellers report
  const bestsellerRows = useMemo(() => {
    const map: Record<string, { sku: string; name: string; qty: number; revenue: number; cost: number; profit: number }> = {};
    successTxs.forEach((tx) => {
      tx.items.forEach((it) => {
        const key = it.productId || it.sku;
        const cur = map[key] ?? { sku: it.sku, name: it.name, qty: 0, revenue: 0, cost: 0, profit: 0 };
        const itemCost = it.costPrice * it.qty;
        cur.qty += it.qty;
        cur.revenue += it.subtotal;
        cur.cost += itemCost;
        cur.profit += it.subtotal - itemCost;
        map[key] = cur;
      });
    });
    const q = searchQuery.trim().toLowerCase();
    return Object.values(map)
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q))
      .sort((a, b) => b.qty - a.qty);
  }, [successTxs, searchQuery]);

  // Cashier performance report
  const cashierRows = useMemo(() => {
    const map: Record<
      string,
      { name: string; txSuccess: number; txCancelled: number; gross: number; discount: number; net: number; profit: number }
    > = {};
    state.transactions.forEach((t) => {
      if (t.date < startDate || t.date > endDate) return;
      const cur = map[t.cashier] ?? {
        name: t.cashier,
        txSuccess: 0,
        txCancelled: 0,
        gross: 0,
        discount: 0,
        net: 0,
        profit: 0,
      };
      if (t.status === 'selesai') {
        const disc = t.discount + (t.itemDiscountTotal ?? 0);
        cur.txSuccess += 1;
        cur.gross += t.subtotal;
        cur.discount += disc;
        cur.net += Math.max(0, t.subtotal - disc);
        cur.profit += t.grossProfit;
      } else if (t.status === 'dibatalkan') {
        cur.txCancelled += 1;
      }
      map[t.cashier] = cur;
    });
    return Object.values(map).sort((a, b) => b.net - a.net);
  }, [state.transactions, startDate, endDate]);

  // Unified cash flow report
  const cashFlowRows = useMemo(() => {
    const rows: UnifiedCashRow[] = [];
    state.transactions
      .filter((t) => t.status === 'selesai' && t.date >= startDate && t.date <= endDate)
      .forEach((t) => {
        rows.push({
          id: `tx-${t.id}`,
          date: t.date,
          type: 'masuk',
          source: 'Penjualan',
          category: formatPaymentMethodLabel(t.paymentMethod),
          description: `Penjualan ${t.invoiceNo} (${t.customerName})`,
          amount: t.total,
          refNo: t.invoiceNo,
        });
      });
    (state.purchases ?? [])
      .filter(
        (p) =>
          p.status === 'diterima' &&
          p.paymentMethod !== 'tempo' &&
          p.date >= startDate &&
          p.date <= endDate
      )
      .forEach((p) => {
        rows.push({
          id: `po-${p.id}`,
          date: p.date,
          type: 'keluar',
          source: 'Pembelian',
          category: p.paymentMethod === 'transfer' ? 'Transfer Bank' : 'Tunai',
          description: `Pembelian ${p.poNumber} (${p.supplierName})`,
          amount: p.total,
          refNo: p.poNumber,
        });
      });
    state.expenses
      .filter((e) => e.date >= startDate && e.date <= endDate)
      .forEach((e) => {
        rows.push({
          id: `exp-${e.id}`,
          date: e.date,
          type: 'keluar',
          source: 'Pengeluaran',
          category: e.category,
          description: e.description,
          amount: e.amount,
          refNo: e.receiptRef,
        });
      });
    (state.cashEntries ?? [])
      .filter((c) => c.date >= startDate && c.date <= endDate)
      .forEach((c) => {
        rows.push({
          id: `ce-${c.id}`,
          date: c.date,
          type: c.type,
          source: 'Manual',
          category: c.category,
          description: c.description,
          amount: c.amount,
          refNo: c.reference,
        });
      });

    const q = searchQuery.trim().toLowerCase();
    return rows
      .filter(
        (r) =>
          !q ||
          r.description.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          (r.refNo ?? '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.transactions, state.purchases, state.expenses, state.cashEntries, startDate, endDate, searchQuery]);

  const cashFlowSummary = useMemo(() => {
    const masuk = cashFlowRows.filter((r) => r.type === 'masuk').reduce((s, r) => s + r.amount, 0);
    const keluar = cashFlowRows.filter((r) => r.type === 'keluar').reduce((s, r) => s + r.amount, 0);
    return { masuk, keluar, saldo: masuk - keluar };
  }, [cashFlowRows]);

  if (!canAccess('reports')) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Akses Dibatasi</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Halaman Laporan Keuangan hanya dapat diakses oleh akun <strong>Admin</strong>, <strong>Owner</strong>, atau <strong>Administrator</strong>.
        </p>
      </div>
    );
  }

  const handleExportExcel = () => {
    const sheets = [
      {
        name: 'Laba Rugi',
        headers: ['Komponen', 'Nilai (Rp)'],
        rows: [
          ['Periode', `${startDate} s/d ${endDate}`],
          ['Penjualan Kotor', summary.penjualanKotor],
          ['Total Diskon', summary.totalDiskon],
          ['Penjualan Bersih', summary.penjualanBersih],
          ['Total HPP', summary.totalHPP],
          ['Laba Kotor', summary.labaKotor],
          ['Biaya Operasional', summary.biayaOperasional],
          ['Laba Bersih', summary.labaBersih],
          ['Pajak (PPN) Terkumpul', summary.pajakTerkumpul],
          ['Total Retur / Dibatalkan', summary.totalRetur],
          ['Total Transaksi Berhasil', summary.totalTransaksi],
          ['Tunai', summary.tunai],
          ['QRIS', summary.qris],
          ['Transfer Bank', summary.transfer],
          ['Kombinasi', summary.kombinasi],
        ],
      },
      {
        name: 'Transaksi Penjualan',
        headers: ['Invoice', 'Tanggal', 'Kasir', 'Pelanggan', 'Metode', 'Subtotal', 'Diskon', 'PPN', 'Total', 'HPP', 'Laba Kotor', 'Status'],
        rows: filteredAllTxs.map((t) => [
          t.invoiceNo,
          t.date,
          t.cashier,
          t.customerName,
          formatPaymentMethodLabel(t.paymentMethod),
          t.subtotal,
          t.discount + (t.itemDiscountTotal ?? 0),
          t.tax,
          t.total,
          t.totalCost,
          t.grossProfit,
          formatTxStatusLabel(t.status),
        ]),
      },
      {
        name: 'Pembelian (PO)',
        headers: ['No. PO', 'Tanggal', 'Supplier', 'Metode', 'Jumlah Item', 'Total (Rp)', 'Status'],
        rows: periodPurchases.map((p) => [
          p.poNumber,
          p.date,
          p.supplierName,
          p.paymentMethod,
          p.items.reduce((s, it) => s + it.qty, 0),
          p.total,
          p.status,
        ]),
      },
      {
        name: 'Stok Barang',
        headers: ['SKU', 'Nama Produk', 'Kategori', 'Stok', 'Min Stok', 'HPP (Rp)', 'Harga Jual (Rp)', 'Nilai Modal (Rp)', 'Nilai Jual (Rp)'],
        rows: stockRows.map((p) => [
          p.sku,
          p.name,
          categoryMap[p.categoryId] ?? '-',
          p.stock,
          p.minStock,
          p.costPrice,
          p.sellPrice,
          Math.max(0, p.stock) * p.costPrice,
          Math.max(0, p.stock) * p.sellPrice,
        ]),
      },
      {
        name: 'Produk Terlaris',
        headers: ['SKU', 'Nama Produk', 'Unit Terjual', 'Omzet (Rp)', 'HPP (Rp)', 'Laba Kotor (Rp)'],
        rows: bestsellerRows.map((r) => [r.sku, r.name, r.qty, r.revenue, r.cost, r.profit]),
      },
      {
        name: 'Performa Kasir',
        headers: ['Kasir', 'Trx Berhasil', 'Trx Dibatalkan', 'Penjualan Kotor', 'Diskon', 'Penjualan Bersih', 'Laba Kotor'],
        rows: cashierRows.map((c) => [c.name, c.txSuccess, c.txCancelled, c.gross, c.discount, c.net, c.profit]),
      },
      {
        name: 'Kas Masuk & Keluar',
        headers: ['Tanggal', 'Jenis', 'Sumber', 'Kategori', 'Keterangan', 'Referensi', 'Nominal (Rp)'],
        rows: cashFlowRows.map((r) => [r.date, r.type, r.source, r.category, r.description, r.refNo ?? '-', r.amount]),
      },
    ];

    exportToExcel(`laporan-lengkap-keranjang-pintar-${startDate}-sd-${endDate}.xlsx`, sheets);
    logActivity('Ekspor Laporan', `Ekspor Excel lengkap periode ${startDate} s/d ${endDate}`);
    notify('Laporan Excel lengkap (7 sheet) berhasil diunduh.');
  };

  const handlePrintPdf = () => {
    logActivity('Cetak / PDF Laporan', `Cetak laporan (${activeTab}) periode ${startDate} s/d ${endDate}`);
    window.print();
  };

  return (
    <div className="space-y-5 print-area">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Laporan Keuangan &amp; Operasional
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            Periode: {formatDateLongID(startDate)} s/d {formatDateLongID(endDate)} · {state.storeSettings.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            onClick={handleExportExcel}
            className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Excel (Lengkap)
          </button>
          <button
            onClick={handlePrintPdf}
            className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#051B57] hover:bg-[#0A2E8A] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full no-print">
        {REPORT_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setActiveTab(t.id);
                setSearchQuery('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-[#051B57] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Period & Filter Controls */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3 no-print">
        {activeTab !== 'stock' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'harian', label: 'Harian' },
                { id: 'mingguan', label: 'Mingguan' },
                { id: 'bulanan', label: 'Bulanan' },
                { id: 'tahunan', label: 'Tahunan' },
                { id: 'kustom', label: 'Rentang Khusus' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  period === p.id
                    ? 'bg-[#0066FF] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {activeTab !== 'stock' && period === 'kustom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </>
          )}

          {activeTab === 'pnl' && (
            <>
              <select
                value={cashierFilter}
                onChange={(e) => setCashierFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all">Semua Kasir</option>
                {cashiers.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as typeof methodFilter)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all">Semua Metode Pembayaran</option>
                <option value="tunai">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="transfer">Transfer Bank</option>
                <option value="kombinasi">Kombinasi</option>
              </select>
            </>
          )}

          {activeTab === 'stock' && (
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="all">Semua Kondisi Stok</option>
              <option value="low">Stok Menipis</option>
              <option value="out">Stok Habis</option>
            </select>
          )}

          {(activeTab === 'purchases' ||
            activeTab === 'stock' ||
            activeTab === 'bestsellers' ||
            activeTab === 'cashflow') && (
            <div className="relative sm:col-span-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari data pada tabel laporan..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: Laba Rugi & Penjualan */}
      {activeTab === 'pnl' && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-3">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                Laporan Laba Rugi (Profit &amp; Loss)
              </h2>
              <ReportLine label="Total Penjualan Kotor" value={formatRupiah(summary.penjualanKotor)} />
              <ReportLine label="Total Diskon (Item & Nota)" value={`-${formatRupiah(summary.totalDiskon)}`} muted />
              <ReportLine label="Retur / Transaksi Dibatalkan (info)" value={formatRupiah(summary.totalRetur)} muted />
              <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5">
                <ReportLine label="Penjualan Bersih" value={formatRupiah(summary.penjualanBersih)} bold />
              </div>
              <ReportLine label="Total HPP Barang Terjual" value={`-${formatRupiah(summary.totalHPP)}`} muted />
              <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5">
                <ReportLine label="Laba Kotor (Penjualan Bersih − HPP)" value={formatRupiah(summary.labaKotor)} bold accent="blue" />
              </div>
              <ReportLine label="Biaya Operasional" value={`-${formatRupiah(summary.biayaOperasional)}`} muted />
              <div className="border-t-2 border-slate-900 dark:border-slate-200 pt-3">
                <ReportLine
                  label="LABA BERSIH"
                  value={formatRupiah(summary.labaBersih)}
                  bold
                  large
                  accent={summary.labaBersih >= 0 ? 'green' : 'red'}
                />
              </div>
              <div className="pt-2 text-[11px] text-slate-400">
                Catatan: Transaksi berstatus Dibatalkan, Gagal, atau Menunggu Pembayaran tidak dihitung sebagai penjualan berhasil.
              </div>
            </div>

            <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-3">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
                Rekap Transaksi &amp; Metode Bayar
              </h2>
              <ReportLine label="Total Transaksi Berhasil" value={`${summary.totalTransaksi} transaksi`} bold />
              <ReportLine label="Pembayaran Tunai" value={formatRupiah(summary.tunai)} />
              <ReportLine label="Pembayaran QRIS" value={formatRupiah(summary.qris)} />
              <ReportLine label="Transfer Bank" value={formatRupiah(summary.transfer)} />
              <ReportLine label="Pembayaran Kombinasi" value={formatRupiah(summary.kombinasi)} />
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <ReportLine label="Pajak (PPN) Terkumpul" value={formatRupiah(summary.pajakTerkumpul)} muted />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Rincian Transaksi Penjualan ({filteredAllTxs.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-5 py-3">Invoice</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Kasir</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Laba Kotor</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAllTxs.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-2.5 font-mono text-xs font-semibold">{t.invoiceNo}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 tabular-nums">{t.date}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300">{t.cashier}</td>
                      <td className="px-4 py-2.5 text-xs">{formatPaymentMethodLabel(t.paymentMethod)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatRupiah(t.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-emerald-600 dark:text-emerald-400">
                        {t.status === 'selesai' ? formatRupiah(t.grossProfit) : '-'}
                      </td>
                      <td className="px-5 py-2.5 text-xs font-medium">{formatTxStatusLabel(t.status)}</td>
                    </tr>
                  ))}
                  {filteredAllTxs.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                        Tidak ada transaksi pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TAB 2: Pembelian */}
      {activeTab === 'purchases' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MiniStat label="Total Pembelian Diterima" value={formatRupiah(purchaseStats.totalReceived)} accent="amber" />
            <MiniStat label="Jumlah PO Diterima / Dipesan" value={`${purchaseStats.receivedCount} / ${purchaseStats.pendingCount}`} />
            <MiniStat label="Total Unit Barang Masuk" value={`${purchaseStats.totalItemsReceived.toLocaleString('id-ID')} unit`} />
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-5 py-3">No. PO</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Metode</th>
                    <th className="px-4 py-3 text-right">Item</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {periodPurchases.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5 font-mono text-xs font-semibold">{p.poNumber}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 tabular-nums">{p.date}</td>
                      <td className="px-4 py-2.5 text-xs font-medium">{p.supplierName}</td>
                      <td className="px-4 py-2.5 text-xs capitalize">{p.paymentMethod}</td>
                      <td className="px-4 py-2.5 text-right text-xs tabular-nums">
                        {p.items.reduce((s, it) => s + it.qty, 0)} unit
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums">
                        {formatRupiah(p.total)}
                      </td>
                      <td className="px-5 py-2.5 text-xs font-semibold capitalize">
                        <span
                          className={
                            p.status === 'diterima'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : p.status === 'dibatalkan'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {periodPurchases.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                        Belum ada data pembelian pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Stok Barang */}
      {activeTab === 'stock' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MiniStat label="Total Unit Stok" value={`${stockStats.totalUnits.toLocaleString('id-ID')} unit`} />
            <MiniStat label="Valuasi Modal (HPP)" value={formatRupiah(stockStats.hppValue)} />
            <MiniStat label="Potensi Nilai Jual" value={formatRupiah(stockStats.sellValue)} accent="green" />
            <MiniStat label="Menipis / Habis" value={`${stockStats.lowCount} / ${stockStats.outCount} produk`} accent="amber" />
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-5 py-3">SKU</th>
                    <th className="px-4 py-3">Nama Produk</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3 text-right">HPP</th>
                    <th className="px-4 py-3 text-right">Harga Jual</th>
                    <th className="px-5 py-3 text-right">Nilai Modal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stockRows.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-500">{p.sku}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold">{p.name}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{categoryMap[p.categoryId] ?? '-'}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums ${
                          p.stock <= 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : p.stock <= p.minStock
                              ? 'text-amber-600 dark:text-amber-400'
                              : ''
                        }`}
                      >
                        {p.stock} {p.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatRupiah(p.costPrice)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatRupiah(p.sellPrice)}</td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatRupiah(Math.max(0, p.stock) * p.costPrice)}
                      </td>
                    </tr>
                  ))}
                  {stockRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                        Tidak ada produk sesuai filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Produk Terlaris */}
      {activeTab === 'bestsellers' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-[15px] font-bold">Peringkat Produk Terlaris ({bestsellerRows.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="px-5 py-3">#</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3 text-right">Terjual</th>
                  <th className="px-4 py-3 text-right">Omzet</th>
                  <th className="px-4 py-3 text-right">HPP</th>
                  <th className="px-5 py-3 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bestsellerRows.map((r, i) => (
                  <tr key={r.sku}>
                    <td className="px-5 py-2.5 font-mono text-xs font-bold text-slate-400">{i + 1}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{r.sku}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">{r.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums">{r.qty} unit</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatRupiah(r.revenue)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">{formatRupiah(r.cost)}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatRupiah(r.profit)}
                    </td>
                  </tr>
                ))}
                {bestsellerRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                      Belum ada penjualan produk pada periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Transaksi Kasir */}
      {activeTab === 'cashiers' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-[15px] font-bold">Laporan Performa &amp; Transaksi per Kasir</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <th className="px-5 py-3">Nama Kasir</th>
                  <th className="px-4 py-3 text-right">Berhasil</th>
                  <th className="px-4 py-3 text-right">Dibatalkan</th>
                  <th className="px-4 py-3 text-right">Penjualan Kotor</th>
                  <th className="px-4 py-3 text-right">Diskon</th>
                  <th className="px-4 py-3 text-right">Penjualan Bersih</th>
                  <th className="px-5 py-3 text-right">Laba Kotor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cashierRows.map((c) => (
                  <tr key={c.name}>
                    <td className="px-5 py-2.5 text-xs font-semibold">{c.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {c.txSuccess} trx
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                      {c.txCancelled} trx
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{formatRupiah(c.gross)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                      -{formatRupiah(c.discount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-bold tabular-nums">{formatRupiah(c.net)}</td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs font-bold text-[#0066FF] dark:text-blue-400 tabular-nums">
                      {formatRupiah(c.profit)}
                    </td>
                  </tr>
                ))}
                {cashierRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-xs text-slate-500">
                      Belum ada transaksi kasir pada periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Kas Masuk & Keluar */}
      {activeTab === 'cashflow' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <MiniStat label="Total Kas Masuk" value={formatRupiah(cashFlowSummary.masuk)} accent="green" />
            <MiniStat label="Total Kas Keluar" value={formatRupiah(cashFlowSummary.keluar)} accent="red" />
            <MiniStat
              label="Arus Kas Bersih"
              value={formatRupiah(cashFlowSummary.saldo)}
              accent={cashFlowSummary.saldo >= 0 ? 'green' : 'red'}
            />
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] font-medium text-slate-500 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-4 py-3">Sumber</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Keterangan</th>
                    <th className="px-4 py-3">Referensi</th>
                    <th className="px-5 py-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {cashFlowRows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-2.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">{r.date}</td>
                      <td className="px-4 py-2.5 text-xs font-semibold whitespace-nowrap">{r.source}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">{r.category}</td>
                      <td className="px-4 py-2.5 text-xs">{r.description}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{r.refNo || '-'}</td>
                      <td
                        className={`px-5 py-2.5 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          r.type === 'masuk'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {r.type === 'masuk' ? '+' : '-'}{formatRupiah(r.amount)}
                      </td>
                    </tr>
                  ))}
                  {cashFlowRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                        Belum ada mutasi kas pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MiniStat: React.FC<{
  label: string;
  value: string;
  accent?: 'green' | 'red' | 'amber';
}> = ({ label, value, accent }) => {
  const cls =
    accent === 'green'
      ? 'text-emerald-600 dark:text-emerald-400'
      : accent === 'red'
        ? 'text-rose-600 dark:text-rose-400'
        : accent === 'amber'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-slate-900 dark:text-white';
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4">
      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1.5 text-lg font-bold font-mono tabular-nums ${cls}`}>{value}</div>
    </div>
  );
};

const ReportLine: React.FC<{
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
  large?: boolean;
  accent?: 'blue' | 'green' | 'red';
}> = ({ label, value, bold, muted, large, accent }) => {
  const color =
    accent === 'blue'
      ? 'text-[#0066FF] dark:text-blue-400'
      : accent === 'green'
        ? 'text-[#0D9459] dark:text-emerald-400'
        : accent === 'red'
          ? 'text-rose-600 dark:text-rose-400'
          : muted
            ? 'text-slate-500 dark:text-slate-400'
            : 'text-slate-900 dark:text-white';
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={`${large ? 'text-sm font-extrabold' : bold ? 'text-xs font-bold' : 'text-xs'} ${muted ? 'text-slate-500 dark:text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}>
        {label}
      </span>
      <span className={`font-mono tabular-nums ${large ? 'text-xl font-extrabold' : bold ? 'text-sm font-bold' : 'text-xs font-medium'} ${color}`}>
        {value}
      </span>
    </div>
  );
};
