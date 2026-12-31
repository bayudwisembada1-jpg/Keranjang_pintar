import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Sparkles,
  ShoppingCart,
  Printer,
  Bell,
  Moon,
  Sun,
  Menu,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { NavPage } from '../types/pos';
import { formatRupiah } from '../utils/format';

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard Utama',
  pos: 'Kasir / POS',
  products: 'Manajemen Produk',
  categories: 'Kategori Produk',
  stock: 'Stok Barang',
  suppliers: 'Data Supplier',
  purchases: 'Pembelian Barang',
  transactions: 'Riwayat Transaksi',
  cashflow: 'Kas Masuk & Keluar',
  reports: 'Laporan Keuangan',
  customers: 'Data Pelanggan',
  expenses: 'Pengeluaran Operasional',
  settings: 'Pengguna & Toko',
};

export const TopBar: React.FC = () => {
  const {
    state,
    currentUser,
    activePage,
    setActivePage,
    setMobileSidebarOpen,
    openAddProduct,
    setAiDrawerOpen,
    darkMode,
    toggleDarkMode,
    lowStockProducts,
    outOfStockProducts,
    pendingTxs,
  } = usePos();
  const canManageProducts =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator' ||
    currentUser?.role === 'Gudang';

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const totalAlerts = lowStockProducts.length + outOfStockProducts.length + pendingTxs.length;

  return (
    <header className="sticky top-0 z-30 h-[68px] bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-7 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <button
            onClick={() => setActivePage('dashboard')}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 hidden sm:inline"
          >
            {state.storeSettings.name}
          </button>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
          <span className="font-semibold text-slate-900 dark:text-white truncate">
            {PAGE_TITLES[activePage]}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {canManageProducts && (
          <button
            onClick={openAddProduct}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[13px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Produk
          </button>
        )}

        <button
          onClick={() => setAiDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#062473] to-[#0A2E8A] text-white text-[13px] font-semibold hover:brightness-110 border border-[#00D4FF]/40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#FFD400]" />
          <span className="hidden sm:inline">AI Cerdas</span>
        </button>

        <button
          onClick={() => setActivePage('pos')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0066FF] to-[#00A3FF] hover:brightness-110 text-white text-[13px] font-semibold whitespace-nowrap shrink-0 shadow-sm shadow-blue-500/30 cursor-pointer"
        >
          <ShoppingCart className="w-4 h-4" />
          <span className="hidden sm:inline">Buka Kasir</span>
        </button>

        <button
          onClick={() => window.print()}
          title="Cetak Halaman"
          aria-label="Cetak Halaman"
          className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Printer className="w-[18px] h-[18px]" />
        </button>

        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen((v) => !v)}
            title="Notifikasi"
            aria-label="Notifikasi"
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Bell className="w-[18px] h-[18px]" />
            {totalAlerts > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {totalAlerts}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-semibold">Peringatan Toko</span>
                <span className="text-xs text-slate-500 tabular-nums">{totalAlerts} item</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {totalAlerts === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    Semua stok aman & tidak ada pembayaran tertunda.
                  </div>
                ) : (
                  <>
                    {outOfStockProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setActivePage('stock');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-start gap-3"
                      >
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Stok Habis: {p.name}</div>
                          <div className="text-[11px] text-slate-500">Sisa 0 {p.unit}</div>
                        </div>
                      </button>
                    ))}
                    {lowStockProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setActivePage('stock');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-start gap-3"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Stok Menipis: {p.name}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Sisa {p.stock} / min. {p.minStock} {p.unit}
                          </div>
                        </div>
                      </button>
                    ))}
                    {pendingTxs.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setActivePage('transactions');
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-start gap-3"
                      >
                        <Clock className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Menunggu: {t.invoiceNo}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatRupiah(t.total)} · {t.customerName}
                          </div>
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={toggleDarkMode}
          title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
          aria-label={darkMode ? 'Mode Terang' : 'Mode Gelap'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </div>
    </header>
  );
};
