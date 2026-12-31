import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type {
  AuthUser,
  CashFlowEntry,
  Category,
  Customer,
  Expense,
  NavPage,
  PaymentBreakdown,
  PaymentMethod,
  PosState,
  Product,
  PurchaseItem,
  PurchaseOrder,
  StockMovementType,
  StoreSettings,
  Supplier,
  Transaction,
  TransactionItem,
  TransactionStatus,
} from '../types/pos';
import { createSeedState, DEFAULT_STORE_SETTINGS } from '../config/seedData';
import { currentMonthISO, generateInvoiceNo, todayISO, uid } from '../utils/format';

const STORAGE_KEY = 'keranjang_pintar_state_v1';
const CATALOG_CLEARED_KEY = 'keranjang_pintar_catalog_cleared_v1';
const THEME_KEY = 'keranjang_pintar_theme_v1';

export interface BulkImportProductRow {
  sku?: string;
  barcode?: string;
  name: string;
  categoryName?: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock?: number;
  unit?: string;
  imageUrl?: string;
}

interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface CreateTxPayload {
  customerId: string | null;
  items: TransactionItem[];
  discount: number;
  tax: number;
  paymentMethod: PaymentMethod;
  payments?: PaymentBreakdown[];
  amountPaid: number;
  note?: string;
}

export interface PublicAccountSummary {
  username: string;
  fullName: string;
  role: AuthUser['role'];
}

interface SetupOwnerPayload {
  fullName?: string;
  username?: string;
  password?: string;
  adminPassword?: string;
  cashierPassword?: string;
  activeAccount?: 'admin' | 'kasir';
  phone?: string;
}

interface PosContextValue {
  // Auth (session token kept strictly in JS memory, never localStorage)
  authToken: string | null;
  currentUser: AuthUser | null;
  authLoading: boolean;
  needsSetup: boolean;
  authAccounts: PublicAccountSummary[];
  refreshAuthStatus: () => Promise<void>;
  setupOwner: (payload: SetupOwnerPayload) => Promise<string | null>;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  canAccess: (page: NavPage) => boolean;
  logActivity: (action: string, detail: string) => void;
  // Store data
  state: PosState;
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  // Shared modals/drawers
  productModalOpen: boolean;
  editingProduct: Product | null;
  openAddProduct: () => void;
  openEditProduct: (product: Product) => void;
  closeProductModal: () => void;
  receiptTx: Transaction | null;
  setReceiptTx: (tx: Transaction | null) => void;
  aiDrawerOpen: boolean;
  setAiDrawerOpen: (open: boolean) => void;
  // Derived metrics
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  pendingTxs: Transaction[];
  // Actions
  addProduct: (data: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, data: Partial<Omit<Product, 'id'>>) => void;
  deleteProduct: (id: string) => void;
  clearAllProducts: () => void;
  bulkImportProducts: (rows: BulkImportProductRow[], replaceExisting?: boolean) => number;
  addCategory: (data: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, data: Partial<Omit<Category, 'id'>>) => void;
  deleteCategory: (id: string) => void;
  adjustStock: (
    productId: string,
    type: Exclude<StockMovementType, 'penjualan' | 'pembelian' | 'batal'>,
    qty: number,
    note: string,
    allowNegative?: boolean
  ) => { ok: boolean; error?: string };
  createTransaction: (payload: CreateTxPayload) => Transaction;
  updateTransactionStatus: (
    txId: string,
    nextStatus: TransactionStatus,
    meta?: { reason?: string; authorizedBy?: string }
  ) => void;
  verifyTransaction: (txId: string) => void;
  cancelTransaction: (txId: string, reason?: string, authorizedBy?: string) => void;
  incrementPrintCount: (txId: string) => void;
  addCustomer: (data: Omit<Customer, 'id' | 'joinedAt'>) => void;
  updateCustomer: (id: string, data: Partial<Omit<Customer, 'id' | 'joinedAt'>>) => void;
  deleteCustomer: (id: string) => void;
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  updateSupplier: (id: string, data: Partial<Omit<Supplier, 'id' | 'createdAt'>>) => void;
  deleteSupplier: (id: string) => void;
  createPurchase: (payload: {
    supplierId: string;
    date: string;
    items: PurchaseItem[];
    discount: number;
    shippingCost: number;
    paymentMethod: 'tunai' | 'transfer' | 'tempo';
    receiveNow: boolean;
    updateCostPrice?: boolean;
    note?: string;
  }) => PurchaseOrder | null;
  receivePurchase: (purchaseId: string, updateCostPrice?: boolean) => void;
  cancelPurchase: (purchaseId: string) => void;
  addCashEntry: (data: Omit<CashFlowEntry, 'id' | 'createdAt' | 'createdBy'>) => void;
  deleteCashEntry: (id: string) => void;
  addExpense: (data: Omit<Expense, 'id'>) => void;
  updateExpense: (id: string, data: Partial<Omit<Expense, 'id'>>) => void;
  deleteExpense: (id: string) => void;
  updateStoreSettings: (patch: Partial<StoreSettings>) => void;
  exportBackupJson: () => string;
  restoreBackupJson: (raw: string) => { ok: boolean; error?: string };
  resetDemoData: () => void;
  notify: (message: string, type?: ToastMessage['type']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const PosContext = createContext<PosContextValue | null>(null);

function normalizeState(parsed: Partial<PosState>): PosState {
  const seed = createSeedState();
  const storeSettings: StoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    ...(parsed.storeSettings ?? {}),
    name: parsed.storeSettings?.name || parsed.storeName || DEFAULT_STORE_SETTINGS.name,
  };

  const products = Array.isArray(parsed.products)
    ? parsed.products.map((p) => ({
        ...p,
        barcode: p.barcode ?? '',
      }))
    : seed.products;

  const transactions = Array.isArray(parsed.transactions)
    ? parsed.transactions.map((t) => ({
        ...t,
        stockDeducted: typeof t.stockDeducted === 'boolean' ? t.stockDeducted : t.status === 'selesai',
        itemDiscountTotal: t.itemDiscountTotal ?? 0,
        printCount: t.printCount ?? 0,
      }))
    : seed.transactions;

  return {
    storeName: storeSettings.name,
    storeSettings,
    cashierName: parsed.cashierName || seed.cashierName,
    cashierRole: parsed.cashierRole || seed.cashierRole,
    categories: Array.isArray(parsed.categories) ? parsed.categories : seed.categories,
    products,
    transactions,
    customers: Array.isArray(parsed.customers) ? parsed.customers : seed.customers,
    suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : [],
    purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    cashEntries: Array.isArray(parsed.cashEntries) ? parsed.cashEntries : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses,
    stockMovements: Array.isArray(parsed.stockMovements) ? parsed.stockMovements : seed.stockMovements,
  };
}

function loadInitialState(): PosState {
  try {
    const alreadyCleared = localStorage.getItem(CATALOG_CLEARED_KEY) === '1';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PosState>;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
        const normalized = normalizeState(parsed);
        if (!alreadyCleared) {
          const cleared: PosState = {
            ...normalized,
            products: [],
          };
          localStorage.setItem(CATALOG_CLEARED_KEY, '1');
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleared));
          return cleared;
        }
        return normalized;
      }
    }
    localStorage.setItem(CATALOG_CLEARED_KEY, '1');
  } catch {
    // Preserve stability if storage is corrupted
  }
  return createSeedState();
}

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authAccounts, setAuthAccounts] = useState<PublicAccountSummary[]>([]);

  const [state, setState] = useState<PosState>(() => loadInitialState());
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayISO());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => currentMonthISO());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const data = (await res.json()) as {
          needsSetup?: boolean;
          accounts?: PublicAccountSummary[];
        };
        setNeedsSetup(Boolean(data.needsSetup));
        if (Array.isArray(data.accounts)) {
          setAuthAccounts(data.accounts);
        }
      }
    } catch {
      // Keep current state
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota safeguard
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const logActivity = useCallback(
    (action: string, detail: string) => {
      if (!authToken) return;
      void fetch('/api/activity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action, detail }),
      }).catch(() => {});
    },
    [authToken]
  );

  const setupOwner = useCallback(
    async (payload: SetupOwnerPayload): Promise<string | null> => {
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          accounts?: PublicAccountSummary[];
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          return data.error || 'Gagal mengaktifkan akun.';
        }
        setAuthToken(data.token);
        setCurrentUser(data.user);
        setNeedsSetup(false);
        if (Array.isArray(data.accounts)) {
          setAuthAccounts(data.accounts);
        }
        setActivePage(data.user.role === 'Kasir' ? 'pos' : 'dashboard');
        setState((prev) => ({
          ...prev,
          cashierName: data.user!.fullName,
          cashierRole: data.user!.role,
        }));
        notify(`Selamat datang, ${data.user.fullName}! Akun aktif.`);
        return null;
      } catch {
        return 'Koneksi ke server gagal. Coba lagi.';
      }
    },
    [notify]
  );

  const login = useCallback(
    async (username: string, password: string): Promise<string | null> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = (await res.json()) as { token?: string; user?: AuthUser; error?: string };
        if (!res.ok || !data.token || !data.user) {
          return data.error || 'Username atau password salah.';
        }
        setAuthToken(data.token);
        setCurrentUser(data.user);
        setActivePage(
          data.user.role === 'Kasir'
            ? 'pos'
            : data.user.role === 'Gudang'
              ? 'stock'
              : 'dashboard'
        );
        setState((prev) => ({
          ...prev,
          cashierName: data.user!.fullName,
          cashierRole: data.user!.role,
        }));
        notify(`Berhasil masuk sebagai ${data.user.fullName} (${data.user.role}).`);
        return null;
      } catch {
        return 'Koneksi ke server gagal. Pastikan server sedang berjalan.';
      }
    },
    [notify]
  );

  const logout = useCallback(async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setCurrentUser(null);
    setAiDrawerOpen(false);
    setReceiptTx(null);
    setProductModalOpen(false);
    void refreshAuthStatus();
    notify('Anda telah keluar dari sistem.', 'info');
  }, [authToken, notify, refreshAuthStatus]);

  const canAccess = useCallback(
    (page: NavPage): boolean => {
      if (!currentUser) return false;
      const role = currentUser.role;
      // Admin / Administrator / Owner: full access
      if (role === 'Admin' || role === 'Owner' || role === 'Administrator') return true;
      // Kasir: transaksi, riwayat, pelanggan, produk (baca saja), pengaturan password sendiri
      if (role === 'Kasir') {
        return ['dashboard', 'pos', 'products', 'transactions', 'customers', 'settings'].includes(page);
      }
      // Gudang: stok, produk, kategori, pembelian, supplier, pengaturan password sendiri
      if (role === 'Gudang') {
        return ['dashboard', 'products', 'categories', 'stock', 'purchases', 'suppliers', 'settings'].includes(page);
      }
      return false;
    },
    [currentUser]
  );

  const toggleDarkMode = useCallback(() => setDarkMode((v) => !v), []);

  const openAddProduct = useCallback(() => {
    setEditingProduct(null);
    setProductModalOpen(true);
  }, []);

  const openEditProduct = useCallback((product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  }, []);

  const closeProductModal = useCallback(() => {
    setProductModalOpen(false);
    setEditingProduct(null);
  }, []);

  const addProduct = useCallback(
    (data: Omit<Product, 'id'>) => {
      const id = uid('prod');
      const nowDate = todayISO();
      setState((prev) => ({
        ...prev,
        products: [{ ...data, id }, ...prev.products],
        stockMovements:
          data.stock > 0
            ? [
                {
                  id: uid('sm'),
                  productId: id,
                  productName: data.name,
                  date: nowDate,
                  createdAt: new Date().toISOString(),
                  type: 'masuk',
                  qtyChange: data.stock,
                  stockBefore: 0,
                  stockAfter: data.stock,
                  note: 'Stok awal produk baru',
                },
                ...prev.stockMovements,
              ]
            : prev.stockMovements,
      }));
      logActivity('Tambah Produk', `Menambahkan "${data.name}" (${data.sku})`);
      notify(`Produk "${data.name}" berhasil ditambahkan.`);
    },
    [logActivity, notify]
  );

  const updateProduct = useCallback(
    (id: string, data: Partial<Omit<Product, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...data } : p)),
      }));
      logActivity('Edit Produk', `Memperbarui produk ${data.name ?? id}`);
      notify('Data produk berhasil diperbarui.');
    },
    [logActivity, notify]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const target = state.products.find((p) => p.id === id);
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      logActivity('Hapus Produk', `Menghapus "${target?.name ?? id}"`);
      notify('Produk telah dihapus.', 'info');
    },
    [logActivity, notify, state.products]
  );

  const clearAllProducts = useCallback(() => {
    const count = state.products.length;
    setState((prev) => ({
      ...prev,
      products: [],
    }));
    logActivity('Kosongkan Produk', `Mengosongkan seluruh ${count} produk dari katalog.`);
    notify('Semua produk berhasil dikosongkan.', 'info');
  }, [logActivity, notify, state.products.length]);

  const bulkImportProducts = useCallback(
    (rows: BulkImportProductRow[], replaceExisting = false): number => {
      if (rows.length === 0) return 0;
      const catPalette = ['#0066FF', '#D97706', '#16A34A', '#0E7490', '#7C3AED', '#E11D48'];
      let importedCount = 0;
      setState((prev) => {
        const nextCategories = [...prev.categories];
        const ensureCategory = (rawName?: string): string => {
          const clean = (rawName ?? '').trim() || 'Frozen Food';
          const existing = nextCategories.find(
            (c) => c.name.toLowerCase() === clean.toLowerCase()
          );
          if (existing) return existing.id;
          const newCat: Category = {
            id: uid('cat'),
            name: clean,
            description: `Kategori hasil import (${clean})`,
            color: catPalette[nextCategories.length % catPalette.length],
          };
          nextCategories.push(newCat);
          return newCat.id;
        };

        const newProducts: Product[] = rows
          .filter((r) => r.name.trim().length > 0 && Number.isFinite(r.sellPrice) && r.sellPrice >= 0)
          .map((r, idx) => {
            const catId = ensureCategory(r.categoryName);
            const sku =
              (r.sku ?? '').trim() ||
              `PRD-${String((replaceExisting ? 0 : prev.products.length) + idx + 1).padStart(3, '0')}`;
            return {
              id: uid('prod'),
              sku,
              barcode: (r.barcode ?? '').trim(),
              name: r.name.trim(),
              categoryId: catId,
              costPrice: Math.max(0, Math.round(r.costPrice || 0)),
              sellPrice: Math.max(0, Math.round(r.sellPrice || 0)),
              stock: Math.max(0, Math.round(r.stock || 0)),
              minStock: Math.max(0, Math.round(r.minStock ?? 5)),
              unit: (r.unit ?? '').trim() || 'pcs',
              imageUrl: (r.imageUrl ?? '').trim() || undefined,
              active: true,
            };
          });

        importedCount = newProducts.length;
        return {
          ...prev,
          categories: nextCategories,
          products: replaceExisting ? newProducts : [...newProducts, ...prev.products],
        };
      });
      if (importedCount > 0) {
        logActivity(
          'Import Produk',
          `Mengimpor ${importedCount} produk${replaceExisting ? ' (mengganti katalog lama)' : ''}.`
        );
        notify(`${importedCount} produk berhasil diimpor ke katalog!`);
      }
      return importedCount;
    },
    [logActivity, notify]
  );

  const addCategory = useCallback(
    (data: Omit<Category, 'id'>) => {
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, { ...data, id: uid('cat') }],
      }));
      notify(`Kategori "${data.name}" ditambahkan.`);
    },
    [notify]
  );

  const updateCategory = useCallback(
    (id: string, data: Partial<Omit<Category, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...data } : c)),
      }));
      notify('Kategori diperbarui.');
    },
    [notify]
  );

  const deleteCategory = useCallback((id: string) => {
    setState((prev) => {
      if (prev.products.some((p) => p.categoryId === id)) return prev;
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      };
    });
  }, []);

  const adjustStock = useCallback(
    (
      productId: string,
      type: Exclude<StockMovementType, 'penjualan' | 'pembelian' | 'batal'>,
      qty: number,
      note: string,
      allowNegative = false
    ): { ok: boolean; error?: string } => {
      if (!Number.isFinite(qty)) return { ok: false, error: 'Jumlah stok tidak valid.' };
      if (!allowNegative && qty < 0) {
        return { ok: false, error: 'Stok negatif memerlukan persetujuan khusus Admin/Owner.' };
      }

      const target = state.products.find((p) => p.id === productId);
      if (!target) return { ok: false, error: 'Produk tidak ditemukan.' };

      const stockBefore = target.stock;
      const computedAfter =
        type === 'masuk' ? stockBefore + qty : type === 'keluar' ? stockBefore - qty : qty;

      if (computedAfter < 0 && !allowNegative) {
        return {
          ok: false,
          error: `Stok tidak mencukupi (sisa ${stockBefore} ${target.unit}). Pencegahan stok negatif aktif — centang persetujuan khusus Admin/Owner jika tetap ingin melanjutkan.`,
        };
      }

      const nowDate = todayISO();
      const qtyChange = computedAfter - stockBefore;

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, stock: computedAfter } : p
        ),
        stockMovements: [
          {
            id: uid('sm'),
            productId,
            productName: target.name,
            date: nowDate,
            createdAt: new Date().toISOString(),
            type,
            qtyChange,
            stockBefore,
            stockAfter: computedAfter,
            note:
              note.trim() ||
              (type === 'masuk'
                ? 'Restok barang'
                : type === 'keluar'
                  ? 'Barang keluar'
                  : 'Penyesuaian stok opname'),
          },
          ...prev.stockMovements,
        ],
      }));
      logActivity(
        'Penyesuaian Stok',
        `${target.name} (${type} ${qtyChange >= 0 ? '+' : ''}${qtyChange}${computedAfter < 0 ? ' · override negatif' : ''})`
      );
      notify('Stok barang berhasil diperbarui.');
      return { ok: true };
    },
    [logActivity, notify, state.products]
  );

  const createTransaction = useCallback(
    (payload: CreateTxPayload): Transaction => {
      const txDate = todayISO();
      const nowIso = new Date().toISOString();
      const grossItemsSubtotal = payload.items.reduce((s, i) => s + i.qty * i.sellPrice, 0);
      const itemDiscountTotal = payload.items.reduce((s, i) => s + (i.discount ?? 0), 0);
      const afterItemDiscount = Math.max(0, grossItemsSubtotal - itemDiscountTotal);
      const totalCost = payload.items.reduce((s, i) => s + i.costPrice * i.qty, 0);
      const discount = Math.max(0, Math.min(afterItemDiscount, Math.round(payload.discount)));
      const tax = Math.max(0, Math.round(payload.tax));
      const netBeforeTax = Math.max(0, afterItemDiscount - discount);
      const total = netBeforeTax + tax;
      const grossProfit = netBeforeTax - totalCost;
      const customer = state.customers.find((c) => c.id === payload.customerId) || null;
      const todaySeq = state.transactions.filter((t) => t.date === txDate).length + 1;

      // IMPORTANT: Do NOT mark QRIS or Transfer as paid automatically on customer click!
      // Stock is deducted ONLY when status becomes 'selesai'.
      let initialStatus: TransactionStatus = 'selesai';
      if (payload.paymentMethod === 'qris') {
        initialStatus = 'menunggu_pembayaran';
      } else if (payload.paymentMethod === 'transfer') {
        initialStatus = 'menunggu_verifikasi';
      } else if (payload.paymentMethod === 'kombinasi') {
        const hasNonCash = (payload.payments ?? []).some((p) => p.method !== 'tunai' && p.amount > 0);
        initialStatus = hasNonCash ? 'menunggu_verifikasi' : 'selesai';
      }

      const deductNow = initialStatus === 'selesai';

      const tx: Transaction = {
        id: uid('tx'),
        invoiceNo: generateInvoiceNo(txDate, todaySeq),
        date: txDate,
        createdAt: nowIso,
        customerId: customer ? customer.id : null,
        customerName: customer ? customer.name : 'Pelanggan Umum',
        items: payload.items,
        subtotal: grossItemsSubtotal,
        itemDiscountTotal,
        discount,
        tax,
        total,
        totalCost,
        grossProfit,
        paymentMethod: payload.paymentMethod,
        payments: payload.payments,
        amountPaid: payload.paymentMethod === 'tunai' ? payload.amountPaid : total,
        changeAmount:
          payload.paymentMethod === 'tunai' ? Math.max(0, payload.amountPaid - total) : 0,
        status: initialStatus,
        stockDeducted: deductNow,
        cashier: currentUser?.fullName || state.cashierName,
        note: payload.note,
        printCount: 0,
      };

      setState((prev) => {
        const nextProducts = deductNow
          ? prev.products.map((p) => {
              const sold = payload.items.find((i) => i.productId === p.id);
              if (!sold) return p;
              return { ...p, stock: Math.max(0, p.stock - sold.qty) };
            })
          : prev.products;

        const newMovements = deductNow
          ? payload.items.map((it) => {
              const prod = prev.products.find((p) => p.id === it.productId);
              const before = prod ? prod.stock : 0;
              return {
                id: uid('sm'),
                productId: it.productId,
                productName: it.name,
                date: txDate,
                createdAt: nowIso,
                type: 'penjualan' as const,
                qtyChange: -it.qty,
                stockBefore: before,
                stockAfter: Math.max(0, before - it.qty),
                note: `Penjualan ${tx.invoiceNo}`,
              };
            })
          : [];

        return {
          ...prev,
          products: nextProducts,
          transactions: [tx, ...prev.transactions],
          stockMovements: [...newMovements, ...prev.stockMovements],
        };
      });

      setSelectedDate(txDate);
      setSelectedMonth(txDate.slice(0, 7));
      logActivity(
        'Transaksi Baru',
        `${tx.invoiceNo} (${tx.paymentMethod.toUpperCase()}) - Rp ${total.toLocaleString('id-ID')} [${initialStatus}]`
      );
      if (deductNow) {
        notify(`Transaksi ${tx.invoiceNo} berhasil & stok otomatis dikurangi!`);
      } else {
        notify(
          `Transaksi ${tx.invoiceNo} dibuat (${initialStatus === 'menunggu_pembayaran' ? 'Menunggu Pembayaran QRIS' : 'Menunggu Verifikasi'}). Stok dikurangi setelah terverifikasi.`,
          'info'
        );
      }
      return tx;
    },
    [currentUser?.fullName, logActivity, notify, state.cashierName, state.customers, state.transactions]
  );

  const updateTransactionStatus = useCallback(
    (
      txId: string,
      nextStatus: TransactionStatus,
      meta?: { reason?: string; authorizedBy?: string }
    ) => {
      const nowDate = todayISO();
      const nowIso = new Date().toISOString();
      let invoiceLabel = '';

      setState((prev) => {
        const target = prev.transactions.find((t) => t.id === txId);
        if (!target || target.status === nextStatus) return prev;
        invoiceLabel = target.invoiceNo;

        const alreadyDeducted = Boolean(target.stockDeducted);
        let nextProducts = prev.products;
        let nextMovements = prev.stockMovements;
        let nextStockDeducted = alreadyDeducted;

        // Deduct stock ONLY when becoming 'selesai' for the first time
        if (nextStatus === 'selesai' && !alreadyDeducted) {
          nextProducts = prev.products.map((p) => {
            const sold = target.items.find((i) => i.productId === p.id);
            if (!sold) return p;
            return { ...p, stock: Math.max(0, p.stock - sold.qty) };
          });
          const deductedMoves = target.items.map((it) => {
            const prod = prev.products.find((p) => p.id === it.productId);
            const before = prod ? prod.stock : 0;
            return {
              id: uid('sm'),
              productId: it.productId,
              productName: it.name,
              date: nowDate,
              createdAt: nowIso,
              type: 'penjualan' as const,
              qtyChange: -it.qty,
              stockBefore: before,
              stockAfter: Math.max(0, before - it.qty),
              note: `Pembayaran terverifikasi ${target.invoiceNo}`,
            };
          });
          nextMovements = [...deductedMoves, ...prev.stockMovements];
          nextStockDeducted = true;
        }

        // Restore stock ONLY if it had already been deducted and is now cancelled or failed
        if ((nextStatus === 'dibatalkan' || nextStatus === 'gagal') && alreadyDeducted) {
          nextProducts = prev.products.map((p) => {
            const item = target.items.find((i) => i.productId === p.id);
            if (!item) return p;
            return { ...p, stock: p.stock + item.qty };
          });
          const restoredMoves = target.items.map((it) => {
            const prod = prev.products.find((p) => p.id === it.productId);
            const before = prod ? prod.stock : 0;
            return {
              id: uid('sm'),
              productId: it.productId,
              productName: it.name,
              date: nowDate,
              createdAt: nowIso,
              type: 'batal' as const,
              qtyChange: it.qty,
              stockBefore: before,
              stockAfter: before + it.qty,
              note: `Pengembalian stok (${target.invoiceNo})${meta?.reason ? ` — ${meta.reason}` : ''}`,
            };
          });
          nextMovements = [...restoredMoves, ...prev.stockMovements];
          nextStockDeducted = false;
        }

        return {
          ...prev,
          products: nextProducts,
          stockMovements: nextMovements,
          transactions: prev.transactions.map((t) =>
            t.id === txId
              ? {
                  ...t,
                  status: nextStatus,
                  stockDeducted: nextStockDeducted,
                  cancelReason: nextStatus === 'dibatalkan' ? meta?.reason ?? t.cancelReason : t.cancelReason,
                  authorizedBy: nextStatus === 'dibatalkan' ? meta?.authorizedBy ?? t.authorizedBy : t.authorizedBy,
                }
              : t
          ),
        };
      });

      if (invoiceLabel) {
        logActivity(
          'Ubah Status Transaksi',
          `${invoiceLabel} → ${nextStatus}${meta?.authorizedBy ? ` (Otorisasi: ${meta.authorizedBy})` : ''}${meta?.reason ? ` · ${meta.reason}` : ''}`
        );
        if (nextStatus === 'selesai') {
          notify(`Pembayaran ${invoiceLabel} terverifikasi & stok dikurangi.`);
        } else if (nextStatus === 'dibatalkan') {
          notify(`Transaksi ${invoiceLabel} dibatalkan & stok dikembalikan bila sudah terpotong.`, 'info');
        } else if (nextStatus === 'gagal') {
          notify(`Transaksi ${invoiceLabel} ditandai gagal.`, 'info');
        }
      }
    },
    [logActivity, notify]
  );

  const verifyTransaction = useCallback(
    (txId: string) => updateTransactionStatus(txId, 'selesai'),
    [updateTransactionStatus]
  );

  const cancelTransaction = useCallback(
    (txId: string, reason?: string, authorizedBy?: string) =>
      updateTransactionStatus(txId, 'dibatalkan', { reason, authorizedBy }),
    [updateTransactionStatus]
  );

  const incrementPrintCount = useCallback((txId: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? { ...t, printCount: (t.printCount ?? 0) + 1 } : t
      ),
    }));
    setReceiptTx((prev) =>
      prev && prev.id === txId ? { ...prev, printCount: (prev.printCount ?? 0) + 1 } : prev
    );
  }, []);

  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'joinedAt'>) => {
      setState((prev) => ({
        ...prev,
        customers: [{ ...data, id: uid('cust'), joinedAt: todayISO() }, ...prev.customers],
      }));
      notify(`Pelanggan "${data.name}" ditambahkan.`);
    },
    [notify]
  );

  const updateCustomer = useCallback(
    (id: string, data: Partial<Omit<Customer, 'id' | 'joinedAt'>>) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...data } : c)),
      }));
      notify('Data pelanggan diperbarui.');
    },
    [notify]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
      }));
      notify('Pelanggan dihapus.', 'info');
    },
    [notify]
  );

  const addSupplier = useCallback(
    (data: Omit<Supplier, 'id' | 'createdAt'>): Supplier => {
      const sup: Supplier = {
        ...data,
        id: uid('sup'),
        createdAt: todayISO(),
      };
      setState((prev) => ({
        ...prev,
        suppliers: [sup, ...prev.suppliers],
      }));
      logActivity('Tambah Supplier', `Menambahkan supplier "${sup.name}".`);
      notify(`Supplier "${sup.name}" berhasil ditambahkan.`);
      return sup;
    },
    [logActivity, notify]
  );

  const updateSupplier = useCallback(
    (id: string, data: Partial<Omit<Supplier, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...data } : s)),
      }));
      logActivity('Edit Supplier', `Memperbarui data supplier ${data.name ?? id}.`);
      notify('Data supplier diperbarui.');
    },
    [logActivity, notify]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      logActivity('Hapus Supplier', `Menghapus supplier (${id}).`);
      notify('Supplier dihapus.', 'info');
    },
    [logActivity, notify]
  );

  const createPurchase = useCallback(
    (payload: {
      supplierId: string;
      date: string;
      items: PurchaseItem[];
      discount: number;
      shippingCost: number;
      paymentMethod: 'tunai' | 'transfer' | 'tempo';
      receiveNow: boolean;
      updateCostPrice?: boolean;
      note?: string;
    }): PurchaseOrder | null => {
      if (payload.items.length === 0) return null;
      const supplier = state.suppliers.find((s) => s.id === payload.supplierId);
      const supplierName = supplier?.name || 'Supplier Umum';
      const nowIso = new Date().toISOString();
      const dateStr = payload.date || todayISO();
      const seq = state.purchases.filter((p) => p.date === dateStr).length + 1;
      const poNumber = `PO-${dateStr.replace(/-/g, '')}-${String(seq).padStart(3, '0')}`;
      const subtotal = payload.items.reduce((s, i) => s + i.subtotal, 0);
      const discount = Math.max(0, Math.round(payload.discount));
      const shippingCost = Math.max(0, Math.round(payload.shippingCost));
      const total = Math.max(0, subtotal - discount + shippingCost);

      const po: PurchaseOrder = {
        id: uid('po'),
        poNumber,
        date: dateStr,
        createdAt: nowIso,
        receivedAt: payload.receiveNow ? nowIso : undefined,
        supplierId: payload.supplierId,
        supplierName,
        items: payload.items,
        subtotal,
        discount,
        shippingCost,
        total,
        paymentMethod: payload.paymentMethod,
        status: payload.receiveNow ? 'diterima' : 'dipesan',
        stockAdded: payload.receiveNow,
        createdBy: currentUser?.fullName || state.cashierName,
        note: payload.note?.trim(),
      };

      setState((prev) => {
        const nextProducts = payload.receiveNow
          ? prev.products.map((p) => {
              const line = payload.items.find((i) => i.productId === p.id);
              if (!line) return p;
              return {
                ...p,
                stock: p.stock + line.qty,
                costPrice: payload.updateCostPrice ? line.costPrice : p.costPrice,
              };
            })
          : prev.products;

        const newMovements = payload.receiveNow
          ? payload.items.map((it) => {
              const prod = prev.products.find((p) => p.id === it.productId);
              const before = prod ? prod.stock : 0;
              return {
                id: uid('sm'),
                productId: it.productId,
                productName: it.name,
                date: dateStr,
                createdAt: nowIso,
                type: 'pembelian' as const,
                qtyChange: it.qty,
                stockBefore: before,
                stockAfter: before + it.qty,
                note: `Pembelian diterima ${poNumber} (${supplierName})`,
              };
            })
          : [];

        return {
          ...prev,
          products: nextProducts,
          purchases: [po, ...prev.purchases],
          stockMovements: [...newMovements, ...prev.stockMovements],
        };
      });

      logActivity(
        'Transaksi Pembelian',
        `${poNumber} dari ${supplierName} — Rp ${total.toLocaleString('id-ID')} [${po.status}]`
      );
      notify(
        payload.receiveNow
          ? `Pembelian ${poNumber} diterima & stok barang otomatis bertambah!`
          : `Pesanan pembelian ${poNumber} disimpan (status: Dipesan).`
      );
      return po;
    },
    [currentUser?.fullName, logActivity, notify, state.cashierName, state.purchases, state.suppliers]
  );

  const receivePurchase = useCallback(
    (purchaseId: string, updateCostPrice = false) => {
      const nowDate = todayISO();
      const nowIso = new Date().toISOString();
      let poLabel = '';

      setState((prev) => {
        const target = prev.purchases.find((p) => p.id === purchaseId);
        if (!target || target.status !== 'dipesan' || target.stockAdded) return prev;
        poLabel = target.poNumber;

        const nextProducts = prev.products.map((p) => {
          const line = target.items.find((i) => i.productId === p.id);
          if (!line) return p;
          return {
            ...p,
            stock: p.stock + line.qty,
            costPrice: updateCostPrice ? line.costPrice : p.costPrice,
          };
        });

        const newMovements = target.items.map((it) => {
          const prod = prev.products.find((p) => p.id === it.productId);
          const before = prod ? prod.stock : 0;
          return {
            id: uid('sm'),
            productId: it.productId,
            productName: it.name,
            date: nowDate,
            createdAt: nowIso,
            type: 'pembelian' as const,
            qtyChange: it.qty,
            stockBefore: before,
            stockAfter: before + it.qty,
            note: `Pembelian diterima ${target.poNumber} (${target.supplierName})`,
          };
        });

        return {
          ...prev,
          products: nextProducts,
          stockMovements: [...newMovements, ...prev.stockMovements],
          purchases: prev.purchases.map((p) =>
            p.id === purchaseId
              ? { ...p, status: 'diterima', stockAdded: true, receivedAt: nowIso }
              : p
          ),
        };
      });

      if (poLabel) {
        logActivity('Terima Pembelian', `Stok bertambah otomatis dari ${poLabel}.`);
        notify(`Pembelian ${poLabel} diterima & stok otomatis bertambah.`);
      }
    },
    [logActivity, notify]
  );

  const cancelPurchase = useCallback(
    (purchaseId: string) => {
      let poLabel = '';
      setState((prev) => {
        const target = prev.purchases.find((p) => p.id === purchaseId);
        if (!target || target.status === 'dibatalkan') return prev;
        if (target.stockAdded) return prev; // Prevent silent negative reversal of already received stock
        poLabel = target.poNumber;
        return {
          ...prev,
          purchases: prev.purchases.map((p) =>
            p.id === purchaseId ? { ...p, status: 'dibatalkan' } : p
          ),
        };
      });
      if (poLabel) {
        logActivity('Batal Pembelian', `Membatalkan PO ${poLabel}.`);
        notify(`Pembelian ${poLabel} dibatalkan.`, 'info');
      } else {
        notify('Pembelian yang sudah diterima tidak dapat dibatalkan langsung; sesuaikan lewat stok opname.', 'error');
      }
    },
    [logActivity, notify]
  );

  const addCashEntry = useCallback(
    (data: Omit<CashFlowEntry, 'id' | 'createdAt' | 'createdBy'>) => {
      const entry: CashFlowEntry = {
        ...data,
        id: uid('cf'),
        createdAt: new Date().toISOString(),
        createdBy: currentUser?.fullName || state.cashierName,
      };
      setState((prev) => ({
        ...prev,
        cashEntries: [entry, ...prev.cashEntries],
      }));
      logActivity(
        data.type === 'masuk' ? 'Kas Masuk' : 'Kas Keluar',
        `${data.category}: ${data.description} (Rp ${data.amount.toLocaleString('id-ID')})`
      );
      notify(`Kas ${data.type === 'masuk' ? 'masuk' : 'keluar'} berhasil dicatat.`);
    },
    [currentUser?.fullName, logActivity, notify, state.cashierName]
  );

  const deleteCashEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        cashEntries: prev.cashEntries.filter((e) => e.id !== id),
      }));
      notify('Catatan arus kas dihapus.', 'info');
    },
    [notify]
  );

  const addExpense = useCallback(
    (data: Omit<Expense, 'id'>) => {
      setState((prev) => ({
        ...prev,
        expenses: [{ ...data, id: uid('exp') }, ...prev.expenses],
      }));
      logActivity('Catat Pengeluaran', `${data.category}: ${data.description} (Rp ${data.amount.toLocaleString('id-ID')})`);
      notify('Pengeluaran berhasil dicatat.');
    },
    [logActivity, notify]
  );

  const updateExpense = useCallback(
    (id: string, data: Partial<Omit<Expense, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...data } : e)),
      }));
      notify('Data pengeluaran diperbarui.');
    },
    [notify]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      notify('Pengeluaran dihapus.', 'info');
    },
    [notify]
  );

  const updateStoreSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      setState((prev) => {
        const nextSettings = { ...prev.storeSettings, ...patch };
        return {
          ...prev,
          storeName: nextSettings.name,
          storeSettings: nextSettings,
        };
      });
      logActivity('Pengaturan Toko', 'Memperbarui profil / pengaturan struk toko.');
      notify('Pengaturan toko berhasil disimpan.');
    },
    [logActivity, notify]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        version: '2.0',
        exportedAt: new Date().toISOString(),
        data: state,
      },
      null,
      2
    );
  }, [state]);

  const restoreBackupJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as { data?: Partial<PosState> } & Partial<PosState>;
        const candidate = parsed.data && Array.isArray(parsed.data.products) ? parsed.data : parsed;
        if (!Array.isArray(candidate.products) || !Array.isArray(candidate.categories)) {
          return { ok: false, error: 'Format file backup tidak valid (produk/kategori tidak ditemukan).' };
        }
        const normalized = normalizeState(candidate);
        setState(normalized);
        logActivity('Pulihkan Database', `Memulihkan ${normalized.products.length} produk & ${normalized.transactions.length} transaksi.`);
        notify('Database berhasil dipulihkan dari file backup.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'File JSON rusak atau tidak dapat dibaca.' };
      }
    },
    [logActivity, notify]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    setSelectedDate(todayISO());
    setSelectedMonth(currentMonthISO());
    logActivity('Reset Data Demo', 'Mengembalikan data katalog & transaksi ke awal.');
    notify('Data demo berhasil direset ke awal.', 'info');
  }, [logActivity, notify]);

  const lowStockProducts = useMemo(
    () => state.products.filter((p) => p.stock > 0 && p.stock <= p.minStock),
    [state.products]
  );

  const outOfStockProducts = useMemo(
    () => state.products.filter((p) => p.stock === 0),
    [state.products]
  );

  const pendingTxs = useMemo(
    () =>
      state.transactions.filter(
        (t) => t.status === 'menunggu_pembayaran' || t.status === 'menunggu_verifikasi'
      ),
    [state.transactions]
  );

  const value = useMemo<PosContextValue>(
    () => ({
      authToken,
      currentUser,
      authLoading,
      needsSetup,
      authAccounts,
      refreshAuthStatus,
      setupOwner,
      login,
      logout,
      canAccess,
      logActivity,
      state,
      activePage,
      setActivePage,
      selectedDate,
      setSelectedDate,
      selectedMonth,
      setSelectedMonth,
      darkMode,
      toggleDarkMode,
      mobileSidebarOpen,
      setMobileSidebarOpen,
      productModalOpen,
      editingProduct,
      openAddProduct,
      openEditProduct,
      closeProductModal,
      receiptTx,
      setReceiptTx,
      aiDrawerOpen,
      setAiDrawerOpen,
      lowStockProducts,
      outOfStockProducts,
      pendingTxs,
      addProduct,
      updateProduct,
      deleteProduct,
      clearAllProducts,
      bulkImportProducts,
      addCategory,
      updateCategory,
      deleteCategory,
      adjustStock,
      createTransaction,
      updateTransactionStatus,
      verifyTransaction,
      cancelTransaction,
      incrementPrintCount,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      createPurchase,
      receivePurchase,
      cancelPurchase,
      addCashEntry,
      deleteCashEntry,
      addExpense,
      updateExpense,
      deleteExpense,
      updateStoreSettings,
      exportBackupJson,
      restoreBackupJson,
      resetDemoData,
      notify,
      toasts,
      dismissToast,
    }),
    [
      authToken,
      currentUser,
      authLoading,
      needsSetup,
      authAccounts,
      refreshAuthStatus,
      setupOwner,
      login,
      logout,
      canAccess,
      logActivity,
      state,
      activePage,
      selectedDate,
      selectedMonth,
      darkMode,
      toggleDarkMode,
      mobileSidebarOpen,
      productModalOpen,
      editingProduct,
      openAddProduct,
      openEditProduct,
      closeProductModal,
      receiptTx,
      aiDrawerOpen,
      lowStockProducts,
      outOfStockProducts,
      pendingTxs,
      addProduct,
      updateProduct,
      deleteProduct,
      clearAllProducts,
      bulkImportProducts,
      addCategory,
      updateCategory,
      deleteCategory,
      adjustStock,
      createTransaction,
      updateTransactionStatus,
      verifyTransaction,
      cancelTransaction,
      incrementPrintCount,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      createPurchase,
      receivePurchase,
      cancelPurchase,
      addCashEntry,
      deleteCashEntry,
      addExpense,
      updateExpense,
      deleteExpense,
      updateStoreSettings,
      exportBackupJson,
      restoreBackupJson,
      resetDemoData,
      notify,
      toasts,
      dismissToast,
    ]
  );

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
};

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used within PosProvider');
  return ctx;
}
