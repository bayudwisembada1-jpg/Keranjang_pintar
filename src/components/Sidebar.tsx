import React from 'react';
import {
  LayoutGrid,
  ShoppingCart,
  Package,
  FolderOpen,
  Boxes,
  ReceiptText,
  BarChart3,
  Users,
  Wallet,
  Settings,
  LogOut,
  X,
  Building2,
  Truck,
  ArrowLeftRight,
} from 'lucide-react';
import type { NavPage } from '../types/pos';
import { usePos } from '../context/PosContext';
import { LOGO_URL } from '../config/seedData';

interface NavGroup {
  label: string;
  items: { id: NavPage; label: string; icon: React.FC<{ className?: string }>; badgeKey?: 'lowStock' | 'pending' }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
      { id: 'pos', label: 'Kasir / POS', icon: ShoppingCart },
    ],
  },
  {
    label: 'Katalog & Stok',
    items: [
      { id: 'products', label: 'Produk', icon: Package },
      { id: 'categories', label: 'Kategori', icon: FolderOpen },
      { id: 'stock', label: 'Stok Barang', icon: Boxes, badgeKey: 'lowStock' },
      { id: 'suppliers', label: 'Supplier', icon: Building2 },
      { id: 'purchases', label: 'Pembelian', icon: Truck },
    ],
  },
  {
    label: 'Operasional',
    items: [
      { id: 'transactions', label: 'Transaksi', icon: ReceiptText, badgeKey: 'pending' },
      { id: 'cashflow', label: 'Kas Masuk/Keluar', icon: ArrowLeftRight },
      { id: 'reports', label: 'Laporan', icon: BarChart3 },
      { id: 'customers', label: 'Pelanggan', icon: Users },
      { id: 'expenses', label: 'Pengeluaran', icon: Wallet },
      { id: 'settings', label: 'Pengguna & Toko', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC = () => {
  const {
    state,
    currentUser,
    activePage,
    setActivePage,
    canAccess,
    lowStockProducts,
    pendingTxs,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    logout,
  } = usePos();

  const handleSelect = (page: NavPage) => {
    setActivePage(page);
    setMobileSidebarOpen(false);
  };

  const sidebarContent = (
    <aside className="relative flex flex-col h-full w-[248px] bg-[linear-gradient(180deg,#062473_0%,#051A52_55%,#041135_100%)] text-slate-200 select-none overflow-hidden">
      {/* Subtle RGB glowing right edge stripe */}
      <div aria-hidden="true" className="absolute top-0 right-0 bottom-0 w-[2px] rgb-sidebar-edge opacity-85" />

      {/* Brand Lockup — Transparent Logo with Lightning Sweep */}
      <div className="flex items-center justify-between px-4 h-[78px] border-b border-white/10 shrink-0">
        <button
          onClick={() => handleSelect('dashboard')}
          className="flex items-center text-left min-w-0 rounded-lg cursor-pointer"
          aria-label={state.storeSettings.name}
        >
          <div className="logo-lightning-stage rounded-lg">
            <img
              src={LOGO_URL}
              alt="Logo Keranjang Pintar"
              referrerPolicy="no-referrer"
              className="h-14 w-auto max-w-[180px] object-contain shrink-0 logo-rgb-glow"
            />
          </div>
        </button>
        <button
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((it) => canAccess(it.id));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[11px] font-medium text-slate-400 tracking-wide">
                {group.label}
              </div>
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  const badgeCount =
                    item.badgeKey === 'lowStock'
                      ? lowStockProducts.length
                      : item.badgeKey === 'pending'
                        ? pendingTxs.length
                        : 0;

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-[#0066FF] to-[#00A3FF] text-white shadow-[0_4px_16px_rgba(0,132,255,0.4)]'
                          : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                            item.badgeKey === 'pending'
                              ? 'bg-[#00D4FF] text-[#04133D]'
                              : 'bg-[#FFD400] text-[#04133D]'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom Authenticated User Footer */}
      <div className="p-4 border-t border-white/10 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-white truncate">
              {currentUser?.fullName || state.cashierName}
            </div>
            <div className="text-[11px] font-semibold text-[#FFD400] truncate">
              {currentUser?.role || state.cashierRole}
            </div>
          </div>
          <button
            onClick={() => void logout()}
            title="Keluar / Logout"
            aria-label="Logout"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 h-screen sticky top-0 no-print">
        {sidebarContent}
      </div>
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
