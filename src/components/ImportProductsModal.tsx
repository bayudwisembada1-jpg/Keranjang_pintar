import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  X,
  Upload,
  Download,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { usePos, type BulkImportProductRow } from '../context/PosContext';
import { exportToExcel, formatRupiah, isSafeImageSrc } from '../utils/format';

interface ImportProductsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHOPEE_SHOP_URL = 'https://shopee.co.id/rhfrozenfood';

function normalizeKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parsePriceNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val) : 0;
  const cleaned = String(val ?? '')
    .replace(/rp/gi, '')
    .replace(/[^\d.,-]/g, '')
    .trim();
  if (!cleaned) return 0;
  // Handle Indonesian format like 43.090 or 43.090,00
  if (cleaned.includes('.') && cleaned.includes(',')) {
    return Math.round(Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0);
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Math.round(Number(cleaned.replace(/\./g, '')) || 0);
  }
  if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    return Math.round(Number(cleaned.replace(/,/g, '')) || 0);
  }
  return Math.round(Number(cleaned.replace(',', '.')) || 0);
}

function pickField(record: Record<string, unknown>, aliases: string[]): unknown {
  const keys = Object.keys(record);
  for (const alias of aliases) {
    const target = normalizeKey(alias);
    const hit = keys.find((k) => normalizeKey(k) === target);
    if (hit !== undefined && record[hit] !== '' && record[hit] !== null && record[hit] !== undefined) {
      return record[hit];
    }
  }
  for (const alias of aliases) {
    const target = normalizeKey(alias);
    const hit = keys.find((k) => normalizeKey(k).includes(target));
    if (hit !== undefined && record[hit] !== '' && record[hit] !== null && record[hit] !== undefined) {
      return record[hit];
    }
  }
  return undefined;
}

export const ImportProductsModal: React.FC<ImportProductsModalProps> = ({ open, onClose }) => {
  const { state, bulkImportProducts, notify } = usePos();
  const [parsedRows, setParsedRows] = useState<BulkImportProductRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [parseError, setParseError] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(state.products.length > 0);

  const validRows = useMemo(
    () => parsedRows.filter((r) => r.name.trim().length > 0 && r.sellPrice >= 0),
    [parsedRows]
  );

  if (!open) return null;

  const handleDownloadTemplate = () => {
    exportToExcel('template-import-produk-keranjang-pintar.xlsx', [
      {
        name: 'Produk',
        headers: [
          'SKU',
          'Barcode',
          'Nama Produk',
          'Kategori',
          'HPP',
          'Harga Jual',
          'Stok',
          'Min Stok',
          'Satuan',
          'URL Gambar',
        ],
        rows: [
          [
            'FRZ-001',
            '',
            'Contoh Produk Frozen (hapus baris ini)',
            'Frozen Food',
            25000,
            32000,
            10,
            5,
            'pack',
            'https://...',
          ],
        ],
      },
    ]);
    notify('Template Excel berhasil diunduh.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError('');
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

      // Skip Shopee Seller Centre instruction rows if present
      const rows: BulkImportProductRow[] = [];
      for (const rec of rawJson) {
        const nameVal = pickField(rec, [
          'Nama Produk',
          'ps_product_name',
          'product_name',
          'nama',
          'produk',
          'title',
        ]);
        const name = String(nameVal ?? '').trim();
        if (!name || name.toLowerCase().includes('wajib diisi') || name.toLowerCase().includes('ps_product_name')) {
          continue;
        }
        const sellRaw = pickField(rec, [
          'Harga Jual',
          'et_title_variation_price',
          'harga',
          'price',
          'sellprice',
        ]);
        const costRaw = pickField(rec, ['HPP', 'Harga Modal', 'Modal', 'costprice', 'cost']);
        const stockRaw = pickField(rec, ['Stok', 'et_title_variation_stock', 'stock', 'qty']);
        const minStockRaw = pickField(rec, ['Min Stok', 'Stok Minimum', 'minstock']);
        const skuRaw = pickField(rec, ['SKU', 'et_title_sku_reference_no', 'et_title_parent_sku', 'SKU Induk']);
        const barcodeRaw = pickField(rec, ['Barcode', 'GTIN', 'EAN']);
        const catRaw = pickField(rec, ['Kategori', 'et_title_product_category', 'category']);
        const unitRaw = pickField(rec, ['Satuan', 'Unit']);
        const imgRaw = pickField(rec, [
          'URL Gambar',
          'Gambar',
          'Foto Sampul',
          'ps_item_cover_image',
          'coverimage',
          'imageurl',
          'image',
          'foto',
        ]);

        const candidateImg = String(imgRaw ?? '').trim();
        rows.push({
          sku: String(skuRaw ?? '').trim(),
          barcode: String(barcodeRaw ?? '').trim(),
          name,
          categoryName: String(catRaw ?? '').trim() || 'Frozen Food',
          costPrice: parsePriceNumber(costRaw),
          sellPrice: parsePriceNumber(sellRaw),
          stock: Math.max(0, parsePriceNumber(stockRaw)),
          minStock: minStockRaw !== undefined ? Math.max(0, parsePriceNumber(minStockRaw)) : 5,
          unit: String(unitRaw ?? '').trim() || 'pack',
          imageUrl: isSafeImageSrc(candidateImg) ? candidateImg : undefined,
        });
      }

      if (rows.length === 0) {
        setParseError(
          'Tidak ditemukan baris produk valid. Pastikan terdapat kolom "Nama Produk" dan "Harga Jual" (atau file export Shopee).'
        );
      }
      setParsedRows(rows);
    } catch {
      setParseError('File tidak dapat dibaca. Gunakan format .xlsx, .xls, atau .csv yang valid.');
      setParsedRows([]);
    }
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (validRows.length === 0) return;
    bulkImportProducts(validRows, replaceExisting);
    setParsedRows([]);
    setFileName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Import Massal Produk (Excel / CSV Shopee)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Impor seluruh produk, harga, stok, dan URL gambar dari file export Shopee atau template Excel
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Shopee Info Banner */}
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>Kenapa link Shopee tidak bisa ditarik otomatis?</span>
            </div>
            <p className="leading-relaxed pl-6">
              Tautan toko Anda mengarah ke{' '}
              <a
                href={SHOPEE_SHOP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline inline-flex items-center gap-0.5"
              >
                shopee.co.id/rhfrozenfood
                <ExternalLink className="w-3 h-3" />
              </a>
              , namun Shopee membatasi pengambilan data otomatis dengan proteksi anti-bot. Cara tercepat &amp; paling akurat:
              buka <strong>Shopee Seller Centre → Produk Saya → Batch Tool → Export</strong>, lalu unggah file <code>.xlsx</code> tersebut di bawah ini (nama, harga, stok, &amp; foto sampul akan langsung terbaca otomatis).
            </p>
          </div>

          {/* Upload & Template Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 flex flex-col items-center justify-center gap-1.5 h-28 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0066FF] bg-slate-50 dark:bg-slate-800/50 cursor-pointer transition-colors px-4 text-center">
              <Upload className="w-6 h-6 text-[#0066FF]" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {fileName ? `File dipilih: ${fileName}` : 'Pilih File Excel (.xlsx / .xls) atau .csv'}
              </span>
              <span className="text-[11px] text-slate-400">
                Mendukung export Shopee Seller Centre &amp; template Keranjang Pintar
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="flex flex-col items-center justify-center gap-1.5 h-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors px-4 text-center cursor-pointer"
            >
              <Download className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Unduh Template Excel
              </span>
              <span className="text-[11px] text-slate-400">
                Isi nama, harga, stok &amp; URL gambar
              </span>
            </button>
          </div>

          {parseError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {parseError}
            </div>
          )}

          {/* Replace existing option */}
          {validRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{validRows.length} produk siap diimpor</span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                    className="w-4 h-4 accent-[#0066FF]"
                  />
                  Ganti seluruh produk lama di katalog
                </label>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
                    <tr className="text-left text-slate-500">
                      <th className="px-3 py-2">Foto</th>
                      <th className="px-3 py-2">Nama Produk</th>
                      <th className="px-3 py-2">Kategori</th>
                      <th className="px-3 py-2 text-right">Harga Jual</th>
                      <th className="px-3 py-2 text-right">Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {validRows.slice(0, 50).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2">
                          {row.imageUrl ? (
                            <img
                              src={row.imageUrl}
                              alt={row.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-lg object-cover bg-slate-100"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                          {row.name}
                        </td>
                        <td className="px-3 py-2 text-slate-500">{row.categoryName || 'Frozen Food'}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                          {formatRupiah(row.sellPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{row.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {validRows.length > 50 && (
                  <div className="px-3 py-2 text-center text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800">
                    +{validRows.length - 50} produk lainnya akan ikut diimpor
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={validRows.length === 0}
            onClick={handleConfirmImport}
            className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer"
          >
            Import {validRows.length > 0 ? `${validRows.length} Produk` : 'Produk'}
          </button>
        </div>
      </div>
    </div>
  );
};
