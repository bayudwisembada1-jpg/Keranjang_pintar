import React, { useEffect, useState } from 'react';
import { X, Upload } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { isSafeImageSrc } from '../utils/format';

export const ProductModal: React.FC = () => {
  const { state, productModalOpen, editingProduct, closeProductModal, addProduct, updateProduct, notify } =
    usePos();

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState('pcs');
  const [imageUrl, setImageUrl] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!productModalOpen) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setBarcode(editingProduct.barcode ?? '');
      setCategoryId(editingProduct.categoryId);
      setCostPrice(String(editingProduct.costPrice));
      setSellPrice(String(editingProduct.sellPrice));
      setStock(String(editingProduct.stock));
      setMinStock(String(editingProduct.minStock));
      setUnit(editingProduct.unit);
      setImageUrl(editingProduct.imageUrl ?? '');
      setActive(editingProduct.active);
    } else {
      const nextIdx = state.products.length + 1;
      setName('');
      setSku(`PRD-${String(nextIdx).padStart(3, '0')}`);
      setBarcode('');
      setCategoryId(state.categories[0]?.id ?? '');
      setCostPrice('');
      setSellPrice('');
      setStock('10');
      setMinStock('5');
      setUnit('pcs');
      setImageUrl('');
      setActive(true);
    }
  }, [productModalOpen, editingProduct, state.categories, state.products.length]);

  if (!productModalOpen) return null;

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify('Format foto harus PNG, JPG, atau WEBP.', 'error');
      return;
    }
    if (file.size > 400_000) {
      notify('Ukuran foto maksimal 400 KB agar penyimpanan tetap cepat.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      if (isSafeImageSrc(result)) setImageUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const cleanImg = imageUrl.trim();
    const safeImg = cleanImg && isSafeImageSrc(cleanImg) ? cleanImg : undefined;

    const payload = {
      name: name.trim(),
      sku: sku.trim().toUpperCase() || `PRD-${Date.now().toString().slice(-4)}`,
      barcode: barcode.trim() || undefined,
      categoryId: categoryId || state.categories[0]?.id || 'cat_minuman',
      costPrice: Math.max(0, Math.round(Number(costPrice) || 0)),
      sellPrice: Math.max(0, Math.round(Number(sellPrice) || 0)),
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      minStock: Math.max(0, Math.round(Number(minStock) || 0)),
      unit: unit.trim() || 'pcs',
      active,
      imageUrl: safeImg,
    };

    if (editingProduct) updateProduct(editingProduct.id, payload);
    else addProduct(payload);
    closeProductModal();
  };

  const marginPreview = (Number(sellPrice) || 0) - (Number(costPrice) || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px] no-print">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lengkapi SKU, barcode, foto, HPP, harga jual, dan stok minimum.
            </p>
          </div>
          <button onClick={closeProductModal} aria-label="Tutup modal" className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Nama Produk
            </label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Matcha Latte Dingin"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Kode SKU
              </label>
              <input
                required
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Barcode (EAN/UPC)
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="8991001..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Kategori
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Satuan
              </label>
              <input
                required
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pcs / botol / kg"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Harga Beli / HPP (Rp)
              </label>
              <input
                required
                type="number"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Harga Jual (Rp)
              </label>
              <input
                required
                type="number"
                min="0"
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
          </div>

          {(Number(costPrice) > 0 || Number(sellPrice) > 0) && (
            <div className="text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between">
              <span className="text-slate-500">Margin Keuntungan per Unit</span>
              <span className={`font-mono font-bold tabular-nums ${marginPreview >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                Rp {marginPreview.toLocaleString('id-ID')}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Stok Saat Ini
              </label>
              <input
                required
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Stok Minimum
              </label>
              <input
                required
                type="number"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Foto Produk (opsional)
            </label>
            <div className="flex items-center gap-2.5">
              {imageUrl && isSafeImageSrc(imageUrl) && (
                <img
                  src={imageUrl}
                  alt="Preview"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              )}
              <label className="flex-1 h-10 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0066FF] bg-slate-50 dark:bg-slate-800/60 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <Upload className="w-4 h-4" />
                Unggah Foto (maks. 400 KB)
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageFile} className="hidden" />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-500"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 accent-[#0066FF]" />
            Tampilkan produk di Kasir / POS
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={closeProductModal} className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300">
              Batal
            </button>
            <button type="submit" className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-sm font-semibold">
              {editingProduct ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
