export type NavPage =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'categories'
  | 'stock'
  | 'suppliers'
  | 'purchases'
  | 'transactions'
  | 'cashflow'
  | 'reports'
  | 'customers'
  | 'expenses'
  | 'settings';

export type UserRole = 'Admin' | 'Owner' | 'Administrator' | 'Kasir' | 'Gudang';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  phone: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  action: string;
  detail: string;
}

export type PaymentMethod = 'tunai' | 'qris' | 'transfer' | 'kombinasi';

export type TransactionStatus =
  | 'selesai'
  | 'menunggu_pembayaran'
  | 'menunggu_verifikasi'
  | 'gagal'
  | 'dibatalkan';

export interface PaymentBreakdown {
  method: 'tunai' | 'qris' | 'transfer';
  amount: number;
}

export interface StoreSettings {
  name: string;
  tagline: string;
  address: string;
  whatsapp: string;
  bankInfo: string;
  receiptFooter: string;
  defaultTaxRate: number; // e.g., 11
  receiptWidth: '58' | '80';
}

export interface Category {
  id: string;
  name: string;
  description: string;
  color: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  categoryId: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl?: string;
  active: boolean;
}

export interface TransactionItem {
  productId: string;
  name: string;
  sku: string;
  qty: number;
  costPrice: number;
  sellPrice: number;
  discount?: number; // per-line total discount in Rp
  subtotal: number; // after item discount
}

export interface Transaction {
  id: string;
  invoiceNo: string;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO string
  customerId: string | null;
  customerName: string;
  items: TransactionItem[];
  subtotal: number; // gross before transaction discount (sum of qty * sellPrice)
  itemDiscountTotal?: number;
  discount: number; // transaction-level discount
  tax: number;
  total: number;
  totalCost: number;
  grossProfit: number;
  paymentMethod: PaymentMethod;
  payments?: PaymentBreakdown[];
  amountPaid: number;
  changeAmount: number;
  status: TransactionStatus;
  stockDeducted?: boolean; // tracks whether stock has already been deducted
  cashier: string;
  note?: string;
  printCount?: number;
  cancelReason?: string;
  authorizedBy?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  note?: string;
  joinedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  note?: string;
  createdAt: string;
}

export type PurchaseStatus = 'dipesan' | 'diterima' | 'dibatalkan';

export interface PurchaseItem {
  productId: string;
  name: string;
  sku: string;
  qty: number;
  costPrice: number;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  receivedAt?: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
  paymentMethod: 'tunai' | 'transfer' | 'tempo';
  status: PurchaseStatus;
  stockAdded: boolean;
  createdBy: string;
  note?: string;
}

export interface CashFlowEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  type: 'masuk' | 'keluar';
  category: string;
  description: string;
  amount: number;
  reference?: string;
  createdBy: string;
}

export type ExpenseCategory =
  | 'Sewa toko'
  | 'Listrik'
  | 'Air'
  | 'Internet'
  | 'Gaji karyawan'
  | 'Transportasi'
  | 'Pembelian perlengkapan'
  | 'Biaya lainnya';

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  note?: string;
  receiptRef?: string; // filename or safe text reference
}

export type StockMovementType =
  | 'masuk'
  | 'keluar'
  | 'penyesuaian'
  | 'penjualan'
  | 'pembelian'
  | 'batal';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  type: StockMovementType;
  qtyChange: number;
  stockBefore: number;
  stockAfter: number;
  note: string;
}

export interface PosState {
  storeName: string;
  storeSettings: StoreSettings;
  cashierName: string;
  cashierRole: string;
  categories: Category[];
  products: Product[];
  transactions: Transaction[];
  customers: Customer[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  cashEntries: CashFlowEntry[];
  expenses: Expense[];
  stockMovements: StockMovement[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  error?: boolean;
}

