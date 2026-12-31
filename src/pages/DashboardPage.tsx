import React, { useMemo, useState } from 'react';
import { RefreshCw, Plus, ArrowRight, ShoppingCart, Award } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { usePos } from '../context/PosContext';
import {
  addDaysISO,
  currentMonthISO,
  formatDateLongID,
  formatDayLabelID,
  formatMonthShortID,
  formatPaymentMethodLabel,
  formatRupiah,
  formatShortRupiah,
  formatTimeID,
  formatTxStatusLabel,
  startOfMonthISO,
  startOfWeekISO,
  startOfYearISO,
  todayISO,
} from '../utils/format';

type ChartRange = 'harian' | 'mingguan' | 'bulanan' | 'tahunan';

const PAYMENT_COLORS = {
  tunai: '#0066FF',
  qris: '#10B981',
  transfer: '#F59E0B',
  kombinasi: '#6366F1',
};

export const DashboardPage: React.FC = () => {
  const {
    state,
    currentUser,
    selectedDate,
    setSelectedDate,
    setSelectedMonth,
    openAddProduct,
    setActivePage,
    setReceiptTx,
    lowStockProducts,
    outOfStockProducts,
    pendingTxs,
    darkMode,
    canAccess,
    notify,
  } = usePos();

  const canManageProducts =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator' ||
    currentUser?.role === 'Gudang';

  const [chartRange, setChartRange] = useState<ChartRange>('mingguan');
  const [rangeStart, setRangeStart] = useState<string>(() => addDaysISO(todayISO(), -6));
  const [rangeEnd, setRangeEnd] = useState<string>(() => todayISO());

  const completedAll = useMemo(
    () => state.transactions.filter((t) => t.status === 'selesai'),
    [state.transactions]
  );

  // Period revenue summaries (strictly from status === 'selesai')
  const periodOmzet = useMemo(() => {
    const today = selectedDate;
    const weekStart = startOfWeekISO(today);
    const monthStart = startOfMonthISO(today);
    const yearStart = startOfYearISO(today);

    const omzetToday = completedAll
      .filter((t) => t.date === today)
      .reduce((s, t) => s + t.total, 0);
    const omzetWeek = completedAll
      .filter((t) => t.date >= weekStart && t.date <= today)
      .reduce((s, t) => s + t.total, 0);
    const omzetMonth = completedAll
      .filter((t) => t.date >= monthStart && t.date <= today)
      .reduce((s, t) => s + t.total, 0);
    const omzetYear = completedAll
      .filter((t) => t.date >= yearStart && t.date <= today)
      .reduce((s, t) => s + t.total, 0);

    return { omzetToday, omzetWeek, omzetMonth, omzetYear };
  }, [completedAll, selectedDate]);

  // Fixed Month-over-Month Growth Indicator (no misleading -100% when no previous data!)
  const monthGrowth = useMemo(() => {
    const curMonthPrefix = selectedDate.slice(0, 7);
    const [y, m] = curMonthPrefix.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevMonthPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const currSum = completedAll
      .filter((t) => t.date.startsWith(curMonthPrefix))
      .reduce((s, t) => s + t.total, 0);
    const prevSum = completedAll
      .filter((t) => t.date.startsWith(prevMonthPrefix))
      .reduce((s, t) => s + t.total, 0);

    if (prevSum === 0) {
      return { hasComparison: false, pct: 0, label: 'Belum ada data pembanding' };
    }
    const pct = Math.round(((currSum - prevSum) / prevSum) * 100);
    return {
      hasComparison: true,
      pct,
      label: pct > 0 ? `+${pct}%` : `${pct}%`,
    };
  }, [completedAll, selectedDate]);

  // Filtered range metrics
  const rangeTxs = useMemo(
    () => completedAll.filter((t) => t.date >= rangeStart && t.date <= rangeEnd),
    [completedAll, rangeStart, rangeEnd]
  );

  const rangeExpenses = useMemo(
    () => state.expenses.filter((e) => e.date >= rangeStart && e.date <= rangeEnd),
    [state.expenses, rangeStart, rangeEnd]
  );

  const receivedPurchasesAll = useMemo(
    () => (state.purchases ?? []).filter((p) => p.status === 'diterima'),
    [state.purchases]
  );

  const rangePurchasesTotal = useMemo(
    () =>
      receivedPurchasesAll
        .filter((p) => p.date >= rangeStart && p.date <= rangeEnd)
        .reduce((s, p) => s + p.total, 0),
    [receivedPurchasesAll, rangeStart, rangeEnd]
  );

  const rangePurchasesCount = useMemo(
    () => receivedPurchasesAll.filter((p) => p.date >= rangeStart && p.date <= rangeEnd).length,
    [receivedPurchasesAll, rangeStart, rangeEnd]
  );

  const totalStockUnits = useMemo(
    () => state.products.reduce((s, p) => s + p.stock, 0),
    [state.products]
  );

  const rangeStats = useMemo(() => {
    const grossSales = rangeTxs.reduce((s, t) => s + t.subtotal, 0);
    const totalDiscount = rangeTxs.reduce(
      (s, t) => s + t.discount + (t.itemDiscountTotal ?? 0),
      0
    );
    const netSales = Math.max(0, grossSales - totalDiscount);
    const totalCost = rangeTxs.reduce((s, t) => s + t.totalCost, 0);
    const grossProfit = netSales - totalCost;
    const expenses = rangeExpenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - expenses;
    const unitsSold = rangeTxs.reduce(
      (s, t) => s + t.items.reduce((is, i) => is + i.qty, 0),
      0
    );
    const tunai = rangeTxs
      .filter((t) => t.paymentMethod === 'tunai')
      .reduce((s, t) => s + t.total, 0);
    const qris = rangeTxs
      .filter((t) => t.paymentMethod === 'qris')
      .reduce((s, t) => s + t.total, 0);
    const transfer = rangeTxs
      .filter((t) => t.paymentMethod === 'transfer')
      .reduce((s, t) => s + t.total, 0);
    const kombinasi = rangeTxs
      .filter((t) => t.paymentMethod === 'kombinasi')
      .reduce((s, t) => s + t.total, 0);

    return {
      grossSales,
      totalDiscount,
      netSales,
      totalCost,
      grossProfit,
      expenses,
      netProfit,
      unitsSold,
      txCount: rangeTxs.length,
      tunai,
      qris,
      transfer,
      kombinasi,
    };
  }, [rangeTxs, rangeExpenses]);

  // Top selling products within selected range
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; sku: string; qty: number; revenue: number }> = {};
    rangeTxs.forEach((tx) => {
      tx.items.forEach((it) => {
        const cur = map[it.productId] ?? { name: it.name, sku: it.sku, qty: 0, revenue: 0 };
        cur.qty += it.qty;
        cur.revenue += it.subtotal;
        map[it.productId] = cur;
      });
    });
    return Object.values(map)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [rangeTxs]);

  // Sales chart data supporting Harian, Mingguan, Bulanan, Tahunan
  const chartData = useMemo(() => {
    if (chartRange === 'harian') {
      const buckets = [
        { label: '08:00', start: 0, end: 10 },
        { label: '10:00', start: 10, end: 12 },
        { label: '12:00', start: 12, end: 14 },
        { label: '14:00', start: 14, end: 16 },
        { label: '16:00', start: 16, end: 18 },
        { label: '18:00', start: 18, end: 20 },
        { label: '20:00', start: 20, end: 24 },
      ];
      return buckets.map((b) => {
        const subset = completedAll.filter((t) => {
          if (t.date !== selectedDate) return false;
          const hr = new Date(t.createdAt).getHours();
          return hr >= b.start && hr < b.end;
        });
        return {
          name: b.label,
          omzet: subset.reduce((s, t) => s + t.total, 0),
          laba: subset.reduce((s, t) => s + t.grossProfit, 0),
          pembelian: receivedPurchasesAll
            .filter((p) => {
              if (p.date !== selectedDate) return false;
              const hr = new Date(p.receivedAt || p.createdAt).getHours();
              return hr >= b.start && hr < b.end;
            })
            .reduce((s, p) => s + p.total, 0),
        };
      });
    }

    if (chartRange === 'bulanan') {
      const curMonth = selectedDate.slice(0, 7);
      const weeks = [
        { name: 'Minggu 1', start: 1, end: 7 },
        { name: 'Minggu 2', start: 8, end: 14 },
        { name: 'Minggu 3', start: 15, end: 21 },
        { name: 'Minggu 4', start: 22, end: 31 },
      ];
      return weeks.map((w) => {
        const subset = completedAll.filter((t) => {
          if (!t.date.startsWith(curMonth)) return false;
          const td = Number(t.date.split('-')[2]);
          return td >= w.start && td <= w.end;
        });
        const pSubset = receivedPurchasesAll.filter((p) => {
          if (!p.date.startsWith(curMonth)) return false;
          const pd = Number(p.date.split('-')[2]);
          return pd >= w.start && pd <= w.end;
        });
        return {
          name: w.name,
          omzet: subset.reduce((s, t) => s + t.total, 0),
          laba: subset.reduce((s, t) => s + t.grossProfit, 0),
          pembelian: pSubset.reduce((s, p) => s + p.total, 0),
        };
      });
    }

    if (chartRange === 'tahunan') {
      const curYear = selectedDate.slice(0, 4);
      return Array.from({ length: 12 }, (_, idx) => {
        const prefix = `${curYear}-${String(idx + 1).padStart(2, '0')}`;
        const subset = completedAll.filter((t) => t.date.startsWith(prefix));
        const pSubset = receivedPurchasesAll.filter((p) => p.date.startsWith(prefix));
        return {
          name: formatMonthShortID(idx),
          omzet: subset.reduce((s, t) => s + t.total, 0),
          laba: subset.reduce((s, t) => s + t.grossProfit, 0),
          pembelian: pSubset.reduce((s, p) => s + p.total, 0),
        };
      });
    }

    // Mingguan (7 hari ending at selectedDate)
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysISO(selectedDate, idx - 6);
      const subset = completedAll.filter((t) => t.date === iso);
      const pSubset = receivedPurchasesAll.filter((p) => p.date === iso);
      return {
        name: formatDayLabelID(iso),
        omzet: subset.reduce((s, t) => s + t.total, 0),
        laba: subset.reduce((s, t) => s + t.grossProfit, 0),
        pembelian: pSubset.reduce((s, p) => s + p.total, 0),
      };
    });
  }, [chartRange, completedAll, receivedPurchasesAll, selectedDate]);

  // Profit & Loss Comparison Bar Chart
  const pnlData = useMemo(
    () => [
      { label: 'Penjualan', nilai: rangeStats.netSales, fill: '#0066FF' },
      { label: 'HPP', nilai: rangeStats.totalCost, fill: '#64748B' },
      { label: 'Biaya Ops', nilai: rangeStats.expenses, fill: '#F59E0B' },
      {
        label: 'Laba Bersih',
        nilai: rangeStats.netProfit,
        fill: rangeStats.netProfit >= 0 ? '#10B981' : '#EF4444',
      },
    ],
    [rangeStats]
  );

  const paymentData = useMemo(() => {
    const rows = [
      { name: 'Tunai', value: rangeStats.tunai, color: PAYMENT_COLORS.tunai },
      { name: 'QRIS', value: rangeStats.qris, color: PAYMENT_COLORS.qris },
      { name: 'Transfer Bank', value: rangeStats.transfer, color: PAYMENT_COLORS.transfer },
      { name: 'Kombinasi', value: rangeStats.kombinasi, color: PAYMENT_COLORS.kombinasi },
    ];
    return rows.filter((r) => r.value > 0);
  }, [rangeStats]);

  const recentTxs = useMemo(() => state.transactions.slice(0, 6), [state.transactions]);
  const alertProducts = useMemo(
    () => [...outOfStockProducts, ...lowStockProducts].slice(0, 6),
    [outOfStockProducts, lowStockProducts]
  );

  const handleRefresh = () => {
    const today = todayISO();
    setSelectedDate(today);
    setSelectedMonth(currentMonthISO());
    setRangeStart(addDaysISO(today, -6));
    setRangeEnd(today);
    notify('Dashboard disegarkan ke periode terbaru.', 'info');
  };

  const axisTextColor = darkMode ? '#94a3b8' : '#64748b';
  const gridStroke = darkMode ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.25)';

  return (
    <div className="space-y-6">
      {/* Header Row with Date Range Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Ringkasan Operasional
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
            <span>{formatDateLongID(selectedDate)}</span>
            <span aria-hidden="true">·</span>
            <span>Pertumbuhan bulan ini:</span>
            <span
              className={`font-semibold tabular-nums ${
                !monthGrowth.hasComparison
                  ? 'text-slate-500 dark:text-slate-400 font-medium'
                  : monthGrowth.pct > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : monthGrowth.pct < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {monthGrowth.label}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-10">
            <span className="text-[11px] font-medium text-slate-400">Mulai</span>
            <input
              type="date"
              value={rangeStart}
              onChange={(e) => {
                if (e.target.value) setRangeStart(e.target.value);
              }}
              className="text-[12px] font-medium bg-transparent text-slate-700 dark:text-slate-200 tabular-nums focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-10">
            <span className="text-[11px] font-medium text-slate-400">Akhir</span>
            <input
              type="date"
              value={rangeEnd}
              onChange={(e) => {
                if (e.target.value) {
                  setRangeEnd(e.target.value);
                  setSelectedDate(e.target.value);
                }
              }}
              className="text-[12px] font-medium bg-transparent text-slate-700 dark:text-slate-200 tabular-nums focus:outline-none"
            />
          </div>
          <button
            onClick={handleRefresh}
            title="Reset filter ke 7 hari terakhir"
            aria-label="Segarkan data"
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {canManageProducts && (
            <button
              onClick={openAddProduct}
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk
            </button>
          )}
        </div>
      </div>

      {/* Period Revenue Strip (Hari / Minggu / Bulan / Tahun) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Omzet Hari Ini"
          value={formatRupiah(periodOmzet.omzetToday)}
          sub={formatDateLongID(selectedDate)}
        />
        <KpiCard
          label="Omzet Minggu Ini"
          value={formatRupiah(periodOmzet.omzetWeek)}
          sub="Senin s/d tanggal dipilih"
        />
        <KpiCard
          label="Omzet Bulan Ini"
          value={formatRupiah(periodOmzet.omzetMonth)}
          sub={monthGrowth.hasComparison ? `Pertumbuhan ${monthGrowth.label}` : 'Belum ada data bulan lalu'}
        />
        <KpiCard
          label="Omzet Tahun Ini"
          value={formatRupiah(periodOmzet.omzetYear)}
          sub={`Tahun ${selectedDate.slice(0, 4)}`}
        />
      </div>

      {/* Operational, Purchase & Profit KPIs for Selected Date Range */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Keuntungan Bersih (Rentang)"
          value={formatRupiah(rangeStats.netProfit)}
          valueClassName={
            rangeStats.netProfit < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-[#0D9459] dark:text-emerald-400'
          }
          sub={`Laba kotor ${formatRupiah(rangeStats.grossProfit)} · Biaya ${formatRupiah(rangeStats.expenses)}`}
        />
        <KpiCard
          label="Total Pembelian (Diterima)"
          value={formatRupiah(rangePurchasesTotal)}
          sub={`${rangePurchasesCount} PO diterima pada rentang ini`}
        />
        <KpiCard
          label="Transaksi & Produk Terjual"
          value={`${rangeStats.txCount} trx`}
          sub={`${rangeStats.unitsSold} unit terjual · ${pendingTxs.length} pending`}
        />
        <button
          onClick={() => setActivePage('stock')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
        >
          <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
            Katalog & Total Stok
          </div>
          <div className="mt-2.5 text-[24px] font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white leading-none">
            {totalStockUnits.toLocaleString('id-ID')} unit
          </div>
          <div className="mt-2 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            {state.products.length} produk · {lowStockProducts.length} menipis · {outOfStockProducts.length} habis
          </div>
        </button>
      </div>

      {/* Main Sales Trend Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Grafik Penjualan {chartRange.charAt(0).toUpperCase() + chartRange.slice(1)}
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
              Hanya menghitung transaksi berstatus Berhasil (omzet bersih vs laba kotor)
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start no-print">
            {(['harian', 'mingguan', 'bulanan', 'tahunan'] as ChartRange[]).map((range) => (
              <button
                key={range}
                onClick={() => setChartRange(range)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold capitalize transition-colors whitespace-nowrap ${
                  chartRange === range
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="omzetFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0066FF" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#0066FF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="labaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
              <XAxis dataKey="name" tick={{ fill: axisTextColor, fontSize: 11 }} axisLine={false} tickLine={false} dy={8} />
              <YAxis
                tickFormatter={(v) => formatShortRupiah(Number(v))}
                tick={{ fill: axisTextColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                  borderColor: darkMode ? '#334155' : '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, name: unknown) => [
                  formatRupiah(Number(value)),
                  name === 'omzet' ? 'Omzet Bersih' : 'Laba Kotor',
                ]}
              />
              <Area type="monotone" dataKey="omzet" stroke="#0066FF" strokeWidth={2.5} fill="url(#omzetFill)" />
              <Area type="monotone" dataKey="laba" stroke="#10B981" strokeWidth={2} fill="url(#labaFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sales vs Purchases Comparison + Payment Methods Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Perbandingan Penjualan vs Pembelian ({chartRange.charAt(0).toUpperCase() + chartRange.slice(1)})
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Omzet transaksi berhasil dibandingkan dengan PO pembelian yang sudah diterima
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0066FF]" />
                Penjualan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
                Pembelian
              </span>
            </div>
          </div>
          <div className="h-[220px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis dataKey="name" tick={{ fill: axisTextColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatShortRupiah(Number(v))} tick={{ fill: axisTextColor, fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                    borderColor: darkMode ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(v: unknown, name: unknown) => [
                    formatRupiah(Number(v)),
                    name === 'omzet' ? 'Penjualan' : 'Pembelian (PO)',
                  ]}
                />
                <Bar dataKey="omzet" fill="#0066FF" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="pembelian" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Metode Pembayaran (Rentang Dipilih)
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              Distribusi transaksi berhasil masuk
            </p>
          </div>

          {paymentData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <ShoppingCart className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-xs text-slate-500">Belum ada transaksi berhasil pada rentang ini.</p>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 items-center gap-4 mt-2">
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={paymentData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={74} paddingAngle={3}>
                      {paymentData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                        borderColor: darkMode ? '#334155' : '#e2e8f0',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => formatRupiah(Number(val))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'Tunai', amount: rangeStats.tunai, color: PAYMENT_COLORS.tunai },
                  { label: 'QRIS', amount: rangeStats.qris, color: PAYMENT_COLORS.qris },
                  { label: 'Transfer Bank', amount: rangeStats.transfer, color: PAYMENT_COLORS.transfer },
                  { label: 'Kombinasi', amount: rangeStats.kombinasi, color: PAYMENT_COLORS.kombinasi },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatRupiah(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profit & Loss Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Grafik Laba & Rugi (Rentang Dipilih)
            </h2>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              Perbandingan Penjualan Bersih, HPP, Biaya Operasional, dan Laba Bersih
            </p>
          </div>
          {canAccess('reports') && (
            <button
              onClick={() => setActivePage('reports')}
              className="text-xs font-semibold text-[#0066FF] hover:text-[#0050CC] whitespace-nowrap no-print"
            >
              Laporan Lengkap →
            </button>
          )}
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pnlData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
              <XAxis dataKey="label" tick={{ fill: axisTextColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => formatShortRupiah(Number(v))} tick={{ fill: axisTextColor, fontSize: 11 }} axisLine={false} tickLine={false} width={54} />
              <Tooltip
                contentStyle={{
                  backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                  borderColor: darkMode ? '#334155' : '#e2e8f0',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
                formatter={(v: unknown) => [formatRupiah(Number(v)), 'Nominal']}
              />
              <Bar dataKey="nilai" radius={[8, 8, 0, 0]} maxBarSize={54}>
                {pnlData.map((entry) => (
                  <Cell key={entry.label} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Grid: Best Sellers + Recent Transactions + Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Produk Paling Laris
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Top 5 pada rentang tanggal terpilih
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {topProducts.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Belum ada penjualan pada rentang ini.
              </div>
            ) : (
              topProducts.map((tp, idx) => (
                <div key={tp.sku} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                        {tp.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">{tp.qty} unit terjual</div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold tabular-nums text-[#0066FF] dark:text-blue-400 shrink-0">
                    {formatRupiah(tp.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Transaksi Terbaru
            </h2>
            <button
              onClick={() => setActivePage('transactions')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] no-print"
            >
              Semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTxs.map((tx) => (
              <button
                key={tx.id}
                onClick={() => setReceiptTx(tx)}
                className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">
                    {tx.invoiceNo}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {tx.customerName} · {formatPaymentMethodLabel(tx.paymentMethod)} · {formatTimeID(tx.createdAt)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatRupiah(tx.total)}
                  </div>
                  <div
                    className={`text-[11px] font-medium ${
                      tx.status === 'selesai'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tx.status === 'dibatalkan' || tx.status === 'gagal'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {formatTxStatusLabel(tx.status)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Perlu Restok
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {outOfStockProducts.length} habis · {lowStockProducts.length} menipis
              </p>
            </div>
            <button onClick={() => setActivePage('stock')} className="text-xs font-semibold text-[#0066FF] no-print">
              Kelola
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {alertProducts.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">Semua stok aman.</div>
            ) : (
              alertProducts.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Min. {p.minStock} {p.unit}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                      p.stock === 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {p.stock === 0 ? 'Habis' : `${p.stock} ${p.unit}`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  valueClassName?: string;
}> = ({ label, value, sub, valueClassName = 'text-slate-900 dark:text-white' }) => (
  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
    <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
    <div
      className={`mt-2.5 text-[23px] font-bold font-mono tabular-nums tracking-tight leading-none ${valueClassName}`}
    >
      {value}
    </div>
    <div className="mt-2 text-[12px] text-slate-500 dark:text-slate-400 truncate">{sub}</div>
  </div>
);
