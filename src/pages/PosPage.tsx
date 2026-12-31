import React, { useMemo, useState, useRef } from 'react';
import {
  Search,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  Banknote,
  QrCode,
  Building2,
  Layers,
  CheckCircle2,
  ShoppingCart,
  Info,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { PaymentBreakdown, PaymentMethod, Product, TransactionItem } from '../types/pos';
import { formatRupiah } from '../utils/format';
import { ProductVisual } from '../components/ProductVisual';

interface CartLine {
  product: Product;
  qty: number;
  itemDiscount: number; // total Rp discount on this line
}

export const PosPage: React.FC = () => {
  const { state, createTransaction, setReceiptTx, notify } = usePos();

  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>('');
  const [discountType, setDiscountType] = useState<'rp' | 'pct'>('rp');
  const [discountInput, setDiscountInput] = useState<string>('');
  const [useTax, setUseTax] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [comboCash, setComboCash] = useState<string>('');
  const [comboSecondMethod, setComboSecondMethod] = useState<'qris' | 'transfer'>('qris');
  const [orderNote, setOrderNote] = useState('');
  const barcodeRef = useRef<HTMLInputElement>(null);

  const taxRate = state.storeSettings.defaultTaxRate ?? 11;

  const categoryMap = useMemo(() => {
    const m: Record<string, string> = {};
    state.categories.forEach((c) => {
      m[c.id] = c.name;
    });
    return m;
  }, [state.categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.products, search, selectedCategory]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      notify(`Stok "${product.name}" sedang habis.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          notify(`Stok "${product.name}" maksimal ${product.stock} ${product.unit}.`, 'error');
          return prev;
        }
        return prev.map((l) => (l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { product, qty: 1, itemDiscount: 0 }];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim().toLowerCase();
    if (!code) return;
    const match = state.products.find(
      (p) =>
        p.active &&
        ((p.barcode ?? '').toLowerCase() === code || p.sku.toLowerCase() === code)
    );
    if (!match) {
      notify(`Barcode / SKU "${barcodeInput.trim()}" tidak ditemukan.`, 'error');
    } else {
      addToCart(match);
      notify(`Ditambahkan: ${match.name}`);
    }
    setBarcodeInput('');
    barcodeRef.current?.focus();
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const nextQty = line.qty + delta;
          if (nextQty > line.product.stock) {
            notify(`Stok maksimal ${line.product.stock} ${line.product.unit}.`, 'error');
            return line;
          }
          const maxLineDisc = Math.max(0, nextQty) * line.product.sellPrice;
          return {
            ...line,
            qty: nextQty,
            itemDiscount: Math.min(line.itemDiscount, maxLineDisc),
          };
        })
        .filter((line) => line.qty > 0)
    );
  };

  const updateItemDiscount = (productId: string, rawVal: string) => {
    const val = Math.max(0, Math.round(Number(rawVal.replace(/\D/g, '')) || 0));
    setCart((prev) =>
      prev.map((line) => {
        if (line.product.id !== productId) return line;
        const max = line.qty * line.product.sellPrice;
        return { ...line, itemDiscount: Math.min(max, val) };
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const grossSubtotal = useMemo(
    () => cart.reduce((s, l) => s + l.product.sellPrice * l.qty, 0),
    [cart]
  );

  const itemDiscountTotal = useMemo(
    () => cart.reduce((s, l) => s + l.itemDiscount, 0),
    [cart]
  );

  const afterItemDiscount = Math.max(0, grossSubtotal - itemDiscountTotal);

  const txDiscountAmount = useMemo(() => {
    const raw = Number(discountInput) || 0;
    if (raw <= 0) return 0;
    if (discountType === 'pct') {
      return Math.min(afterItemDiscount, Math.round((afterItemDiscount * Math.min(100, raw)) / 100));
    }
    return Math.min(afterItemDiscount, Math.round(raw));
  }, [discountInput, discountType, afterItemDiscount]);

  const taxAmount = useMemo(() => {
    if (!useTax) return 0;
    return Math.round(((afterItemDiscount - txDiscountAmount) * taxRate) / 100);
  }, [useTax, afterItemDiscount, txDiscountAmount, taxRate]);

  const grandTotal = Math.max(0, afterItemDiscount - txDiscountAmount + taxAmount);

  const cashNumber = Number(cashTendered.replace(/\D/g, '')) || 0;
  const changeAmount = Math.max(0, cashNumber - grandTotal);

  const comboCashNum = Math.min(grandTotal, Number(comboCash.replace(/\D/g, '')) || 0);
  const comboSecondNum = Math.max(0, grandTotal - comboCashNum);

  const handleCheckout = () => {
    if (cart.length === 0) {
      notify('Keranjang masih kosong.', 'error');
      return;
    }
    if (paymentMethod === 'tunai' && cashNumber < grandTotal) {
      notify('Nominal uang tunai diterima kurang dari total tagihan.', 'error');
      return;
    }

    const items: TransactionItem[] = cart.map((line) => ({
      productId: line.product.id,
      name: line.product.name,
      sku: line.product.sku,
      qty: line.qty,
      costPrice: line.product.costPrice,
      sellPrice: line.product.sellPrice,
      discount: line.itemDiscount,
      subtotal: Math.max(0, line.qty * line.product.sellPrice - line.itemDiscount),
    }));

    const payments: PaymentBreakdown[] | undefined =
      paymentMethod === 'kombinasi'
        ? [
            ...(comboCashNum > 0 ? [{ method: 'tunai' as const, amount: comboCashNum }] : []),
            ...(comboSecondNum > 0 ? [{ method: comboSecondMethod, amount: comboSecondNum }] : []),
          ]
        : undefined;

    const tx = createTransaction({
      customerId: customerId || null,
      items,
      discount: txDiscountAmount,
      tax: taxAmount,
      paymentMethod,
      payments,
      amountPaid: paymentMethod === 'tunai' ? cashNumber : grandTotal,
      note: orderNote.trim() || undefined,
    });

    setCart([]);
    setDiscountInput('');
    setCashTendered('');
    setComboCash('');
    setOrderNote('');
    setReceiptTx(tx);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left: Catalog & Barcode Scanner */}
      <div className="xl:col-span-8 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama produk atau SKU..."
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </div>

            <form onSubmit={handleBarcodeSubmit} className="md:col-span-5 relative flex gap-1.5">
              <div className="relative flex-1">
                <ScanBarcode className="w-4 h-4 text-[#0066FF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={barcodeRef}
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode / SKU + Enter"
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/30 font-mono text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-3 rounded-xl bg-[#051B57] hover:bg-[#0A2E8A] text-white text-xs font-semibold shrink-0"
              >
                Scan
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-[#0066FF] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Semua ({state.products.filter((p) => p.active).length})
            </button>
            {state.categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-[#0066FF] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {filteredProducts.map((product) => {
            const inCartQty = cart.find((c) => c.product.id === product.id)?.qty ?? 0;
            const outOfStock = product.stock <= 0;
            return (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                disabled={outOfStock}
                className={`group text-left rounded-2xl bg-white dark:bg-slate-900 border overflow-hidden transition-all flex flex-col ${
                  inCartQty > 0
                    ? 'border-[#0066FF] ring-1 ring-[#0066FF]/30'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                } ${outOfStock ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <ProductVisual
                    product={product}
                    categoryName={categoryMap[product.categoryId]}
                    className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200"
                  />
                  {inCartQty > 0 && (
                    <span className="absolute top-2 right-2 min-w-[24px] h-6 px-1.5 rounded-lg bg-[#0066FF] text-white text-xs font-bold font-mono flex items-center justify-center shadow">
                      {inCartQty}
                    </span>
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {product.sku}
                    </div>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5 line-clamp-2">
                      {product.name}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-bold font-mono tabular-nums text-[#0066FF] dark:text-blue-400">
                      {formatRupiah(product.sellPrice)}
                    </span>
                    <span
                      className={`text-[11px] font-medium tabular-nums shrink-0 ${
                        outOfStock
                          ? 'text-rose-600 dark:text-rose-400'
                          : product.stock <= product.minStock
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {outOfStock ? 'Habis' : `${product.stock} ${product.unit}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
          {filteredProducts.length === 0 && (
            <div className="col-span-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
              Tidak ada produk cocok dengan pencarian.
            </div>
          )}
        </div>
      </div>

      {/* Right: Cart & Payment */}
      <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4 xl:sticky xl:top-[84px]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
              Keranjang Kasir
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {cart.reduce((s, l) => s + l.qty, 0)} item dipilih
            </p>
          </div>
          {cart.length > 0 && (
            <button onClick={() => setCart([])} className="text-xs font-medium text-rose-600 hover:text-rose-700">
              Kosongkan
            </button>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Pelanggan
          </label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="">Pelanggan Umum</option>
            {state.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        {/* Cart Items with per-item Discount */}
        <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
          {cart.length === 0 ? (
            <div className="py-10 text-center">
              <ShoppingCart className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pilih produk atau scan barcode untuk memulai transaksi.
              </p>
            </div>
          ) : (
            cart.map((line) => (
              <div key={line.product.id} className="py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                      {line.product.name}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatRupiah(line.product.sellPrice)} × {line.qty}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => updateQty(line.product.id, -1)}
                      aria-label="Kurangi"
                      className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-mono font-bold tabular-nums">
                      {line.qty}
                    </span>
                    <button
                      onClick={() => updateQty(line.product.id, 1)}
                      aria-label="Tambah"
                      className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeFromCart(line.product.id)}
                      aria-label="Hapus"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400">Diskon item (Rp):</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={line.itemDiscount ? String(line.itemDiscount) : ''}
                    onChange={(e) => updateItemDiscount(line.product.id, e.target.value)}
                    placeholder="0"
                    className="w-24 h-6 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums"
                  />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Transaction Discount & Tax */}
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-slate-400 w-20 shrink-0">Diskon Nota</span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setDiscountType('rp')}
                className={`px-2 py-1 text-[11px] font-semibold ${
                  discountType === 'rp'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                Rp
              </button>
              <button
                type="button"
                onClick={() => setDiscountType('pct')}
                className={`px-2 py-1 text-[11px] font-semibold ${
                  discountType === 'pct'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                %
              </button>
            </div>
            <input
              type="number"
              min="0"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="0"
              className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono tabular-nums"
            />
          </div>

          <label className="flex items-center justify-between cursor-pointer py-0.5">
            <span className="text-slate-600 dark:text-slate-300">Aktifkan Pajak (PPN {taxRate}%)</span>
            <input
              type="checkbox"
              checked={useTax}
              onChange={(e) => setUseTax(e.target.checked)}
              className="w-4 h-4 accent-[#0066FF] rounded"
            />
          </label>
        </div>

        {/* Totals */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal Kotor</span>
            <span className="font-mono tabular-nums">{formatRupiah(grossSubtotal)}</span>
          </div>
          {(itemDiscountTotal > 0 || txDiscountAmount > 0) && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Total Diskon</span>
              <span className="font-mono tabular-nums">
                -{formatRupiah(itemDiscountTotal + txDiscountAmount)}
              </span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>PPN ({taxRate}%)</span>
              <span className="font-mono tabular-nums">{formatRupiah(taxAmount)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">Total Tagihan</span>
            <span className="text-xl font-bold font-mono tabular-nums text-[#0066FF] dark:text-blue-400">
              {formatRupiah(grandTotal)}
            </span>
          </div>
        </div>

        {/* 4 Payment Methods */}
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'tunai', label: 'Tunai', icon: Banknote },
                { id: 'qris', label: 'QRIS', icon: QrCode },
                { id: 'transfer', label: 'Transfer', icon: Building2 },
                { id: 'kombinasi', label: 'Split', icon: Layers },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setPaymentMethod(m.id)}
                  className={`flex flex-col items-center gap-1 py-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[#0066FF] bg-blue-50 dark:bg-blue-950/50 text-[#0066FF] dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {paymentMethod === 'tunai' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-600 dark:text-slate-300">
                  Uang Diterima
                </label>
                {cashNumber >= grandTotal && grandTotal > 0 && (
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    Kembali {formatRupiah(changeAmount)}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value.replace(/\D/g, ''))}
                placeholder="Nominal diterima..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm font-semibold tabular-nums"
              />
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashTendered(String(grandTotal))}
                  className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-semibold"
                >
                  Pas
                </button>
                {[50000, 100000, 200000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCashTendered(String(val))}
                    className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-mono font-semibold"
                  >
                    {val / 1000}rb
                  </button>
                ))}
              </div>
            </div>
          )}

          {paymentMethod === 'qris' && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-amber-900 dark:text-amber-200 leading-relaxed">
                <div className="font-semibold">Status awal: Menunggu Pembayaran</div>
                <p className="text-[11px] mt-0.5">
                  Stok baru berkurang setelah pembayaran terverifikasi (gateway resmi Midtrans/Xendit atau verifikasi manual di menu Transaksi).
                </p>
              </div>
            </div>
          )}

          {paymentMethod === 'transfer' && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 space-y-1 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white">
                {state.storeSettings.bankInfo}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Transaksi dicatat sebagai <strong>Menunggu Verifikasi</strong> hingga mutasi dicek dan dikonfirmasi di menu Transaksi.
              </p>
            </div>
          )}

          {paymentMethod === 'kombinasi' && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Porsi Tunai (Rp)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={comboCash}
                  onChange={(e) => setComboCash(e.target.value.replace(/\D/g, ''))}
                  placeholder="0"
                  className="w-32 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-right font-mono tabular-nums"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={comboSecondMethod}
                  onChange={(e) => setComboSecondMethod(e.target.value as 'qris' | 'transfer')}
                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="qris">Sisa via QRIS</option>
                  <option value="transfer">Sisa via Transfer</option>
                </select>
                <span className="font-mono font-bold tabular-nums text-[#0066FF] dark:text-blue-400">
                  {formatRupiah(comboSecondNum)}
                </span>
              </div>
              {comboSecondNum > 0 && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Status awal Menunggu Verifikasi hingga porsi {comboSecondMethod.toUpperCase()} dikonfirmasi.
                </p>
              )}
            </div>
          )}

          <input
            type="text"
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            placeholder="Catatan transaksi (opsional)"
            className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
          />
        </div>

        <button
          onClick={handleCheckout}
          disabled={cart.length === 0}
          className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <CheckCircle2 className="w-4 h-4" />
          Simpan Transaksi
        </button>
      </div>
    </div>
  );
};
