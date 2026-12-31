import React, { useMemo, useRef, useState, useEffect } from 'react';
import { X, Send, Sparkles, Loader2, Trash2, AlertCircle } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { ChatMessage } from '../types/pos';
import { MASCOT_URL } from '../config/seedData';
import { addDaysISO, formatRupiah, startOfMonthISO, startOfWeekISO, startOfYearISO, todayISO, uid } from '../utils/format';

const QUICK_PROMPTS = [
  'Berapa omzet hari ini?',
  'Berapa keuntungan bulan ini?',
  'Apa produk paling laris?',
  'Produk apa yang harus segera direstock?',
  'Berapa total pengeluaran bulan ini?',
  'Produk dengan keuntungan tertinggi',
];

export const AiCerdasDrawer: React.FC = () => {
  const { authToken, aiDrawerOpen, setAiDrawerOpen, state, lowStockProducts, outOfStockProducts, pendingTxs } =
    usePos();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Halo! Saya AI Cerdas untuk Keranjang Pintar. Saya membaca data transaksi, stok, dan pengeluaran aktual dari toko Anda. Silakan tanyakan laporan atau analisis yang Anda butuhkan.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const storeContext = useMemo(() => {
    const today = todayISO();
    const weekStart = startOfWeekISO(today);
    const monthStart = startOfMonthISO(today);
    const yearStart = startOfYearISO(today);

    const okTxs = state.transactions.filter((t) => t.status === 'selesai');
    const sumStats = (list: typeof okTxs) => ({
      count: list.length,
      omzet: list.reduce((s, t) => s + t.total, 0),
      gross: list.reduce((s, t) => s + t.grossProfit, 0),
    });

    const todayS = sumStats(okTxs.filter((t) => t.date === today));
    const weekS = sumStats(okTxs.filter((t) => t.date >= weekStart && t.date <= today));
    const monthS = sumStats(okTxs.filter((t) => t.date >= monthStart && t.date <= today));
    const yearS = sumStats(okTxs.filter((t) => t.date >= yearStart && t.date <= today));

    const monthExp = state.expenses
      .filter((e) => e.date >= monthStart && e.date <= today)
      .reduce((s, e) => s + e.amount, 0);
    const todayExp = state.expenses
      .filter((e) => e.date === today)
      .reduce((s, e) => s + e.amount, 0);

    const last7Start = addDaysISO(today, -6);
    const last7 = sumStats(okTxs.filter((t) => t.date >= last7Start && t.date <= today));

    const soldMap: Record<string, { name: string; qty: number; rev: number }> = {};
    okTxs.forEach((t) =>
      t.items.forEach((i) => {
        const cur = soldMap[i.productId] ?? { name: i.name, qty: 0, rev: 0 };
        cur.qty += i.qty;
        cur.rev += i.subtotal;
        soldMap[i.productId] = cur;
      })
    );
    const topSold = Object.values(soldMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
      .map((x) => `${x.name} (${x.qty} unit, ${formatRupiah(x.rev)})`)
      .join(', ');

    const topMargin = [...state.products]
      .sort((a, b) => b.sellPrice - b.costPrice - (a.sellPrice - a.costPrice))
      .slice(0, 5)
      .map((p) => `${p.name} (margin ${formatRupiah(p.sellPrice - p.costPrice)}/unit, jual ${formatRupiah(p.sellPrice)})`)
      .join(', ');

    return [
      `Tanggal hari ini: ${today}`,
      `Transaksi berhasil hari ini: ${todayS.count} trx, Omzet ${formatRupiah(todayS.omzet)}, Laba kotor ${formatRupiah(todayS.gross)}, Pengeluaran ${formatRupiah(todayExp)}, Laba bersih ${formatRupiah(todayS.gross - todayExp)}.`,
      `7 hari terakhir (${last7Start} s/d ${today}): ${last7.count} trx, Omzet ${formatRupiah(last7.omzet)}, Laba kotor ${formatRupiah(last7.gross)}.`,
      `Minggu ini: ${weekS.count} trx, Omzet ${formatRupiah(weekS.omzet)}.`,
      `Bulan ini (${monthStart} s/d ${today}): ${monthS.count} trx, Omzet ${formatRupiah(monthS.omzet)}, Laba kotor ${formatRupiah(monthS.gross)}, Pengeluaran ${formatRupiah(monthExp)}, Laba bersih ${formatRupiah(monthS.gross - monthExp)}.`,
      `Tahun ini: ${yearS.count} trx, Omzet ${formatRupiah(yearS.omzet)}.`,
      `Transaksi menunggu pembayaran/verifikasi: ${pendingTxs.length}.`,
      `Produk paling laris (all time berhasil): ${topSold || 'belum ada'}.`,
      `Produk margin tertinggi: ${topMargin}.`,
      `Stok habis (${outOfStockProducts.length}): ${outOfStockProducts.map((p) => p.name).join(', ') || 'tidak ada'}.`,
      `Stok menipis (${lowStockProducts.length}): ${lowStockProducts.map((p) => `${p.name} (sisa ${p.stock}/${p.minStock} ${p.unit})`).join(', ') || 'tidak ada'}.`,
      `Total katalog: ${state.products.length} produk. Pelanggan terdaftar: ${state.customers.length}.`,
    ].join('\n');
  }, [state, lowStockProducts, outOfStockProducts, pendingTxs]);

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;

    const userMsg: ChatMessage = {
      id: uid('u'),
      role: 'user',
      content: prompt,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome' && !m.error)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          message: prompt,
          history: historyPayload,
          storeContext,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: uid('err'),
            role: 'assistant',
            content:
              data.error ||
              'Tidak dapat memproses permintaan AI Cerdas saat ini. Periksa GEMINI_API_KEY di Settings > Secrets.',
            timestamp: new Date().toISOString(),
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: uid('a'),
            role: 'assistant',
            content: data.reply!,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: uid('err'),
          role: 'assistant',
          content: 'Koneksi ke server terputus. Pastikan server aplikasi berjalan.',
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!aiDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]" onClick={() => setAiDrawerOpen(false)} />
      <div className="relative z-10 w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-5 py-3.5 bg-[linear-gradient(135deg,#062473_0%,#051A52_70%,#0A2E8A_100%)] text-white flex items-center justify-between shrink-0 relative">
          <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-[2px] rgb-accent-line" />
          <div className="flex items-center gap-3 min-w-0">
            <img src={MASCOT_URL} alt="AI Cerdas" referrerPolicy="no-referrer" className="w-11 h-11 object-contain drop-shadow-[0_0_10px_rgba(0,229,255,0.65)] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold flex items-center gap-1.5">
                AI Cerdas
                <Sparkles className="w-3.5 h-3.5 text-[#FFD400]" />
              </div>
              <div className="text-[11px] text-blue-100/80 truncate">Analis berbasis data aktual toko</div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setMessages([{ id: 'welcome', role: 'assistant', content: 'Percakapan dibersihkan. Silakan ajukan pertanyaan baru.', timestamp: new Date().toISOString() }])}
              aria-label="Bersihkan"
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button onClick={() => setAiDrawerOpen(false)} aria-label="Tutup" className="p-2 rounded-lg text-slate-300 hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-slate-950/60">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#0066FF] text-white rounded-br-sm'
                    : msg.error
                      ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-bl-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-bl-sm'
                }`}
              >
                {msg.error && (
                  <div className="flex items-center gap-1.5 font-semibold text-xs mb-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Perlu Perhatian
                  </div>
                )}
                {msg.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0066FF]" />
                Membaca data aktual toko...
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              disabled={loading}
              onClick={() => sendMessage(q)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-[11px] font-medium whitespace-nowrap shrink-0"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanyakan performa aktual toko..."
            disabled={loading}
            className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <button type="submit" disabled={loading || !input.trim()} className="h-10 w-10 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] disabled:bg-slate-300 text-white flex items-center justify-center shrink-0">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
