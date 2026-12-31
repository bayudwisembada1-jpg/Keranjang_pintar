import React, { useState } from 'react';
import { Printer, X, CheckCircle2, Download } from 'lucide-react';
import { usePos } from '../context/PosContext';
import { LOGO_URL } from '../config/seedData';
import {
  formatDateLongID,
  formatPaymentMethodLabel,
  formatRupiah,
  formatTimeID,
  formatTxStatusLabel,
} from '../utils/format';

export const ReceiptModal: React.FC = () => {
  const { receiptTx, setReceiptTx, state, incrementPrintCount } = usePos();
  const [paperSize, setPaperSize] = useState<'58' | '80'>(state.storeSettings.receiptWidth || '58');

  if (!receiptTx) return null;

  const handlePrint = () => {
    incrementPrintCount(receiptTx.id);
    document.body.classList.add('printing-receipt');
    window.setTimeout(() => {
      window.print();
      document.body.classList.remove('printing-receipt');
    }, 80);
  };

  const handleDownload = () => {
    const s = state.storeSettings;
    const totalDisc = (receiptTx.discount || 0) + (receiptTx.itemDiscountTotal || 0);
    const lines = [
      s.name.toUpperCase(),
      s.address,
      `WA: ${s.whatsapp}`,
      '--------------------------------',
      `No. Struk : ${receiptTx.invoiceNo}`,
      `Tanggal   : ${formatDateLongID(receiptTx.date)} ${formatTimeID(receiptTx.createdAt)}`,
      `Kasir     : ${receiptTx.cashier}`,
      `Pelanggan : ${receiptTx.customerName}`,
      `Status    : ${formatTxStatusLabel(receiptTx.status)}`,
      '--------------------------------',
      ...receiptTx.items.flatMap((it) => [
        it.name,
        `  ${it.qty} x ${formatRupiah(it.sellPrice)}${(it.discount ?? 0) > 0 ? ` (disc ${formatRupiah(it.discount!)})` : ''} = ${formatRupiah(it.subtotal)}`,
      ]),
      '--------------------------------',
      `Subtotal  : ${formatRupiah(receiptTx.subtotal)}`,
      ...(totalDisc > 0 ? [`Diskon    : -${formatRupiah(totalDisc)}`] : []),
      ...(receiptTx.tax > 0 ? [`PPN       : ${formatRupiah(receiptTx.tax)}`] : []),
      `TOTAL     : ${formatRupiah(receiptTx.total)}`,
      `Metode    : ${formatPaymentMethodLabel(receiptTx.paymentMethod)}`,
      `Diterima  : ${formatRupiah(receiptTx.amountPaid)}`,
      ...(receiptTx.paymentMethod === 'tunai'
        ? [`Kembalian : ${formatRupiah(receiptTx.changeAmount)}`]
        : []),
      ...(receiptTx.note ? [`Catatan   : ${receiptTx.note}`] : []),
      '--------------------------------',
      s.receiptFooter,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `struk-${receiptTx.invoiceNo}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const s = state.storeSettings;
  const totalDiscount = (receiptTx.discount || 0) + (receiptTx.itemDiscountTotal || 0);
  const printClass = paperSize === '80' ? 'receipt-print-80' : 'receipt-print-58';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px] receipt-modal-backdrop">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header Controls */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Struk Pembayaran
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setPaperSize('58')}
                className={`px-2 py-1 rounded-md ${paperSize === '58' ? 'bg-white dark:bg-slate-900 text-[#0066FF] shadow-sm' : 'text-slate-500'}`}
              >
                58 mm
              </button>
              <button
                type="button"
                onClick={() => setPaperSize('80')}
                className={`px-2 py-1 rounded-md ${paperSize === '80' ? 'bg-white dark:bg-slate-900 text-[#0066FF] shadow-sm' : 'text-slate-500'}`}
              >
                80 mm
              </button>
            </div>
            <button
              onClick={() => setReceiptTx(null)}
              aria-label="Tutup struk"
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Preview */}
        <div className="overflow-y-auto flex-1 bg-slate-100/70 dark:bg-slate-950/60 p-4 flex justify-center">
          <div
            className={`bg-white text-slate-900 rounded-xl shadow-sm border border-slate-200 p-5 font-mono text-xs space-y-3 print-area ${printClass} ${
              paperSize === '58' ? 'w-[260px]' : 'w-[340px]'
            }`}
          >
            <div className="text-center space-y-1">
              <img
                src={LOGO_URL}
                alt="Logo"
                referrerPolicy="no-referrer"
                className="h-14 w-auto max-w-[160px] mx-auto object-contain"
              />
              <div className="text-sm font-extrabold font-sans text-slate-900 leading-tight">
                {s.name}
              </div>
              <div className="text-[10px] font-sans text-slate-600">{s.address}</div>
              <div className="text-[10px] font-sans text-slate-600">WA: {s.whatsapp}</div>
              <div className="text-[10px] font-bold text-slate-800 pt-1">
                {receiptTx.invoiceNo}
                {(receiptTx.printCount ?? 0) > 1 ? ` (Cetak ke-${receiptTx.printCount})` : ''}
              </div>
            </div>

            <div className="border-y border-dashed border-slate-400 py-2 space-y-0.5 text-[10px]">
              <div className="flex justify-between gap-2">
                <span>Tanggal</span>
                <span className="text-right">
                  {formatDateLongID(receiptTx.date)} {formatTimeID(receiptTx.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Kasir</span>
                <span>{receiptTx.cashier}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Pelanggan</span>
                <span>{receiptTx.customerName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Status</span>
                <span className="font-bold uppercase">{formatTxStatusLabel(receiptTx.status)}</span>
              </div>
            </div>

            <div className="space-y-1.5 text-[11px]">
              {receiptTx.items.map((it) => (
                <div key={`${it.productId}-${it.sku}`} className="space-y-0.5">
                  <div className="font-sans font-semibold text-slate-900 leading-tight">
                    {it.name}
                  </div>
                  <div className="flex justify-between text-[10px] tabular-nums">
                    <span className="text-slate-600">
                      {it.qty} × {formatRupiah(it.sellPrice)}
                      {(it.discount ?? 0) > 0 ? ` (disc ${formatRupiah(it.discount!)})` : ''}
                    </span>
                    <span className="font-semibold">{formatRupiah(it.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-400 pt-2 space-y-0.5 text-[10px] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(receiptTx.subtotal)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-{formatRupiah(totalDiscount)}</span>
                </div>
              )}
              {receiptTx.tax > 0 && (
                <div className="flex justify-between">
                  <span>PPN</span>
                  <span>{formatRupiah(receiptTx.tax)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-extrabold pt-1 border-t border-dashed border-slate-300">
                <span>TOTAL</span>
                <span>{formatRupiah(receiptTx.total)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Metode</span>
                <span>{formatPaymentMethodLabel(receiptTx.paymentMethod)}</span>
              </div>
              {receiptTx.payments && receiptTx.payments.length > 0 && (
                <div className="pl-2 space-y-0.5 text-slate-600">
                  {receiptTx.payments.map((p, idx) => (
                    <div key={`${p.method}-${idx}`} className="flex justify-between">
                      <span>- {formatPaymentMethodLabel(p.method)}</span>
                      <span>{formatRupiah(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between">
                <span>Uang Diterima</span>
                <span>{formatRupiah(receiptTx.amountPaid)}</span>
              </div>
              {receiptTx.paymentMethod === 'tunai' && (
                <div className="flex justify-between font-bold">
                  <span>Kembalian</span>
                  <span>{formatRupiah(receiptTx.changeAmount)}</span>
                </div>
              )}
            </div>

            {receiptTx.note && (
              <div className="text-[10px] font-sans text-slate-600 border-t border-dashed border-slate-300 pt-1.5">
                Catatan: {receiptTx.note}
              </div>
            )}

            <div className="text-center text-[10px] font-sans text-slate-500 pt-2 leading-relaxed border-t border-dashed border-slate-300">
              {s.receiptFooter}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex gap-2 no-print">
          <button
            onClick={handlePrint}
            className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {(receiptTx.printCount ?? 0) > 0 ? 'Cetak Ulang' : 'Cetak'} ({paperSize}mm)
          </button>
          <button
            onClick={handleDownload}
            title="Unduh Struk (.txt)"
            className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh
          </button>
          <button
            onClick={() => setReceiptTx(null)}
            className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
