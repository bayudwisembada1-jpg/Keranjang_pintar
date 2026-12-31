import type { ExpenseCategory, PosState, StoreSettings, Transaction } from '../types/pos';
import { addDaysISO, todayISO } from '../utils/format';

export const LOGO_URL = '/src/assets/images/keranjang_pintar_logo_transparent.png';
export const MASCOT_URL = '/src/assets/images/keranjang_pintar_mascot.png';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  name: 'Keranjang Pintar',
  tagline: 'Belanja Mudah, Cerdas & Hemat!',
  address: 'Jl. Asia Afrika No. 88, Bandung',
  whatsapp: '0812-2000-8899',
  bankInfo: 'BCA 8830 1920 4412 a.n. Keranjang Pintar',
  receiptFooter: 'Terima kasih telah berbelanja! Barang yang sudah dibeli dapat ditukar maks. 1×24 jam dengan struk.',
  defaultTaxRate: 11,
  receiptWidth: '58',
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Sewa toko',
  'Listrik',
  'Air',
  'Internet',
  'Gaji karyawan',
  'Transportasi',
  'Pembelian perlengkapan',
  'Biaya lainnya',
];

export function createSeedState(): PosState {
  const today = todayISO();

  const categories = [
    { id: 'cat_minuman', name: 'Minuman', description: 'Kopi, teh botol, dan minuman segar siap saji', color: '#1668FA' },
    { id: 'cat_makanan', name: 'Makanan & Snack', description: 'Roti, makanan ringan, dan camilan harian', color: '#D97706' },
    { id: 'cat_sembako', name: 'Sembako', description: 'Beras, minyak goreng, gula, dan bahan pokok', color: '#16A34A' },
    { id: 'cat_harian', name: 'Kebutuhan Harian', description: 'Sabun, tisu, deterjen, dan perlengkapan rumah', color: '#0E7490' },
  ];

  // Produk dikosongkan agar pengguna dapat mengimpor / mengisi katalog toko sendiri
  const products: PosState['products'] = [];

  const customers = [
    {
      id: 'cust_1',
      name: 'Budi Santoso',
      phone: '0812-3456-7890',
      email: 'budi.santoso@email.id',
      address: 'Jl. Merdeka No. 14, Bandung',
      note: 'Pelanggan langganan',
      joinedAt: addDaysISO(today, -65),
    },
    {
      id: 'cust_2',
      name: 'Siti Rahmawati',
      phone: '0856-9988-1122',
      email: 'siti.rahma@email.id',
      address: 'Jl. Melati No. 8, Bandung',
      note: 'Sering pesan via QRIS',
      joinedAt: addDaysISO(today, -48),
    },
    {
      id: 'cust_3',
      name: 'Andi Wijaya',
      phone: '0813-7744-2211',
      email: 'andi.wijaya@email.id',
      address: 'Perum Griya Asri Blok C2',
      joinedAt: addDaysISO(today, -32),
    },
    {
      id: 'cust_4',
      name: 'Dewi Lestari',
      phone: '0821-5566-4433',
      email: 'dewi.lestari@email.id',
      address: 'Jl. Anggrek Raya No. 27',
      note: 'Pembelian mingguan untuk usaha katering',
      joinedAt: addDaysISO(today, -21),
    },
    {
      id: 'cust_5',
      name: 'Rendra Pratama',
      phone: '0878-1122-3344',
      email: 'rendra.p@email.id',
      address: 'Jl. Diponegoro No. 5',
      joinedAt: addDaysISO(today, -12),
    },
  ];

  const transactions: Transaction[] = [];

  const d2 = addDaysISO(today, -5);
  const d4 = addDaysISO(today, -3);
  const d6 = addDaysISO(today, -1);

  const expenses = [
    {
      id: 'exp_1',
      date: d2,
      category: 'Pembelian perlengkapan' as ExpenseCategory,
      description: 'Kantong belanja ramah lingkungan & kemasan',
      amount: 85000,
      note: 'Supplier Toko Maju',
      receiptRef: 'Nota #TM-018',
    },
    {
      id: 'exp_2',
      date: d4,
      category: 'Listrik' as ExpenseCategory,
      description: 'Token listrik operasional toko',
      amount: 150000,
      note: 'Daya 2200VA',
      receiptRef: 'PLN-449102',
    },
    {
      id: 'exp_3',
      date: d6,
      category: 'Biaya lainnya' as ExpenseCategory,
      description: 'Es batu & kertas struk thermal 58mm',
      amount: 45000,
      note: 'Pembelian harian',
    },
  ];

  const stockMovements: PosState['stockMovements'] = [];

  return {
    storeName: DEFAULT_STORE_SETTINGS.name,
    storeSettings: DEFAULT_STORE_SETTINGS,
    cashierName: 'Administrator Utama',
    cashierRole: 'Administrator',
    categories,
    products,
    transactions,
    customers,
    suppliers: [],
    purchases: [],
    cashEntries: [],
    expenses,
    stockMovements,
  };
}
