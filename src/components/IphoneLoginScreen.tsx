import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Shield,
  ShieldCheck,
  UserCheck,
  Loader2,
  Wifi,
  BatteryCharging,
  Signal,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { LOGO_URL } from '../config/seedData';

const LAST_TAB_KEY = 'keranjang_pintar_last_tab';
const LAST_USER_KEY = 'keranjang_pintar_last_username';

type LoginTab = 'kasir' | 'admin';

const LightningBoltSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 24 36" fill="none" aria-hidden="true" className={className}>
    <path
      d="M14.5 1L2 20H11L9.5 35L22 16H13L14.5 1Z"
      fill="url(#boltGrad)"
      stroke="#FFFFFF"
      strokeWidth="0.6"
      strokeLinejoin="round"
    />
    <defs>
      <linearGradient id="boltGrad" x1="2" y1="1" x2="22" y2="35" gradientUnits="userSpaceOnUse">
        <stop stopColor="#00E5FF" />
        <stop offset="0.5" stopColor="#FFD400" />
        <stop offset="1" stopColor="#F21E88" />
      </linearGradient>
    </defs>
  </svg>
);

export const IphoneLoginScreen: React.FC = () => {
  const { needsSetup, authAccounts, login, setupOwner, state } = usePos();

  const [nowClock, setNowClock] = useState(() =>
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':')
  );

  const [activeTab, setActiveTab] = useState<LoginTab>(() => {
    try {
      const saved = localStorage.getItem(LAST_TAB_KEY);
      return saved === 'admin' ? 'admin' : 'kasir';
    } catch {
      return 'kasir';
    }
  });

  // Returning login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup fields (creates both accounts cleanly)
  const [adminPassword, setAdminPassword] = useState('');
  const [cashierPassword, setCashierPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowClock(
        new Date()
          .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          .replace('.', ':')
      );
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const { adminAccount, cashierAccount } = useMemo(() => {
    const adminMatch = authAccounts.find(
      (a) => a.role === 'Admin' || a.role === 'Owner' || a.role === 'Administrator'
    );
    const cashierMatch = authAccounts.find(
      (a) => a.role === 'Kasir' || a.role === 'Gudang'
    );
    return { adminAccount: adminMatch ?? null, cashierAccount: cashierMatch ?? null };
  }, [authAccounts]);

  // Pre-fill username when switching tab (never password!)
  useEffect(() => {
    if (needsSetup) return;
    if (activeTab === 'kasir') {
      setIdentifier(cashierAccount?.username ?? '');
    } else {
      try {
        const last = localStorage.getItem(LAST_USER_KEY);
        if (last && adminAccount && last.toLowerCase() === adminAccount.username.toLowerCase()) {
          setIdentifier(adminAccount.username);
          return;
        }
      } catch {
        // ignore
      }
      setIdentifier(adminAccount?.username ?? 'administrator');
    }
  }, [activeTab, adminAccount, cashierAccount, needsSetup]);

  const handleTabChange = (tab: LoginTab) => {
    setActiveTab(tab);
    setPassword('');
    setErrorMsg('');
    try {
      localStorage.setItem(LAST_TAB_KEY, tab);
    } catch {
      // ignore
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const target = identifier.trim();
    if (!target) {
      setErrorMsg(
        activeTab === 'kasir'
          ? 'Masukkan username atau nama akun kasir.'
          : 'Masukkan username atau nama akun admin.'
      );
      return;
    }
    if (!password) {
      setErrorMsg('Masukkan password Anda.');
      return;
    }
    setSubmitting(true);
    try {
      const err = await login(target, password);
      if (err) {
        setErrorMsg(err);
      } else {
        try {
          localStorage.setItem(LAST_USER_KEY, target.toLowerCase());
          localStorage.setItem(LAST_TAB_KEY, activeTab);
        } catch {
          // ignore
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (adminPassword.length < 4) {
      setErrorMsg('Password / PIN Administrator minimal 4 karakter.');
      return;
    }
    if (cashierPassword.length < 4) {
      setErrorMsg('Password / PIN admin kasir minimal 4 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const err = await setupOwner({
        fullName: 'Administrator',
        username: 'administrator',
        adminPassword,
        cashierPassword,
        activeAccount: activeTab,
      });
      if (err) {
        setErrorMsg(err);
      } else {
        try {
          localStorage.setItem(
            LAST_USER_KEY,
            activeTab === 'kasir' ? 'admin_kasir' : 'administrator'
          );
          localStorage.setItem(LAST_TAB_KEY, activeTab);
        } catch {
          // ignore
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isKasir = activeTab === 'kasir';

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top_left,#0C3AA8_0%,#051B57_46%,#030D2B_100%)] relative overflow-hidden flex items-center justify-center p-4 sm:p-8">
      {/* Ambient RGB atmospheric glows matching logo palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-[480px] h-[480px] rounded-full bg-[#00D4FF]/22 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-100px] left-[28%] w-[420px] h-[420px] rounded-full bg-[#FFD400]/16 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 w-[440px] h-[440px] rounded-full bg-[#F21E88]/20 blur-[130px]"
      />

      <div className="relative z-10 w-full max-w-6xl flex flex-col lg:flex-row items-center justify-center gap-10 lg:gap-16">
        {/* Desktop Brand Showcase — Transparent Logo + Lightning Sheen + RGB Glow */}
        <div className="hidden lg:flex flex-col items-start max-w-lg text-white space-y-6">
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(0,229,255,0.45)_0%,rgba(0,102,255,0.25)_45%,rgba(255,212,0,0.18)_75%,transparent_100%)] blur-2xl"
            />
            <LightningBoltSvg className="w-7 h-10 absolute -top-4 -left-3 -rotate-12 spark-pulse drop-shadow-[0_0_12px_rgba(0,229,255,0.9)]" />
            <LightningBoltSvg className="w-6 h-9 absolute top-3 -right-4 rotate-12 spark-pulse [animation-delay:0.8s] drop-shadow-[0_0_12px_rgba(255,212,0,0.9)]" />
            <LightningBoltSvg className="w-5 h-7 absolute -bottom-2 left-16 rotate-6 spark-pulse [animation-delay:1.4s] drop-shadow-[0_0_10px_rgba(242,30,136,0.9)]" />

            <div className="logo-lightning-stage rounded-2xl">
              <img
                src={LOGO_URL}
                alt="Keranjang Pintar — Belanja Mudah, Cerdas & Hemat!"
                referrerPolicy="no-referrer"
                className="w-[380px] xl:w-[430px] h-auto object-contain select-none logo-rgb-glow"
              />
            </div>
          </div>

          <p className="text-[15px] text-blue-100/90 leading-relaxed max-w-md">
            Sistem kasir digital cepat dengan stok otomatis, cetak struk thermal 58/80 mm, laporan laba rugi lengkap, dan asisten bisnis berbasis data aktual.
          </p>

          <div className="grid grid-cols-2 gap-3.5 w-full max-w-md pt-1">
            <div className="rounded-2xl bg-white/8 backdrop-blur-sm border border-[#00D4FF]/30 p-4 shadow-[0_0_24px_rgba(0,102,255,0.18)]">
              <div className="flex items-center gap-1.5 text-[11px] text-[#00E5FF] font-semibold">
                <Zap className="w-3.5 h-3.5" />
                2 Peran Login
              </div>
              <div className="text-sm font-bold text-white mt-1.5">
                Kasir / Staf &amp; Admin
              </div>
            </div>
            <div className="rounded-2xl bg-white/8 backdrop-blur-sm border border-[#FFD400]/35 p-4 shadow-[0_0_24px_rgba(255,212,0,0.12)]">
              <div className="flex items-center gap-1.5 text-[11px] text-[#FFD400] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Keamanan Aktif
              </div>
              <div className="text-sm font-bold text-white mt-1.5">
                Password Terenkripsi Server
              </div>
            </div>
          </div>
        </div>

        {/* Realistic iPhone Frame with RGB Glowing Bezel & Side Neon Strips */}
        <div className="relative w-full max-w-[388px] shrink-0 flex items-center justify-center">
          {/* Outer rotating RGB aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[58px] opacity-65 iphone-rgb-aura"
          />

          {/* Glowing vertical RGB light strips beside the phone */}
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute -left-5 top-20 bottom-20 w-[4px] rounded-full phone-neon-strip"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute -left-9 top-36 bottom-36 w-[2px] rounded-full phone-neon-strip opacity-70"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute -right-5 top-20 bottom-20 w-[4px] rounded-full phone-neon-strip [animation-delay:0.6s]"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute -right-9 top-36 bottom-36 w-[2px] rounded-full phone-neon-strip opacity-70 [animation-delay:1.1s]"
          />

          {/* Corner lightning sparks beside the phone */}
          <LightningBoltSvg className="hidden sm:block pointer-events-none w-6 h-9 absolute -left-11 top-14 -rotate-12 spark-pulse drop-shadow-[0_0_14px_rgba(0,229,255,0.95)]" />
          <LightningBoltSvg className="hidden sm:block pointer-events-none w-6 h-9 absolute -right-11 bottom-20 rotate-12 spark-pulse [animation-delay:0.9s] drop-shadow-[0_0_14px_rgba(255,212,0,0.95)]" />

          {/* Side hardware buttons */}
          <div aria-hidden="true" className="hidden sm:block absolute -left-[3px] top-28 w-[3px] h-7 rounded-l bg-[#00D4FF]/70 shadow-[0_0_8px_#00D4FF]" />
          <div aria-hidden="true" className="hidden sm:block absolute -left-[3px] top-40 w-[3px] h-12 rounded-l bg-[#0066FF]/80 shadow-[0_0_8px_#0066FF]" />
          <div aria-hidden="true" className="hidden sm:block absolute -left-[3px] top-56 w-[3px] h-12 rounded-l bg-[#F21E88]/75 shadow-[0_0_8px_#F21E88]" />
          <div aria-hidden="true" className="hidden sm:block absolute -right-[3px] top-44 w-[3px] h-16 rounded-r bg-[#FFD400]/80 shadow-[0_0_10px_#FFD400]" />

          {/* Animated RGB outer bezel ring */}
          <div className="relative w-full iphone-rgb-ring">
            {/* Dark frame bezel */}
            <div className="rounded-[48px] p-[9px] bg-[#0B1733]">
              {/* Pure White Clean OLED Screen (matching user's screenshot) */}
              <div className="rounded-[40px] bg-white overflow-hidden flex flex-col min-h-[670px] relative">
                {/* Subtle ambient glow tint at top behind logo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[280px] h-[210px] rounded-full bg-[radial-gradient(circle,rgba(0,212,255,0.14)_0%,rgba(255,212,0,0.09)_55%,transparent_100%)] blur-2xl"
                />

                {/* iOS Status Bar + Dynamic Island */}
                <div className="relative z-10 px-6 pt-3.5 pb-2 flex items-center justify-between text-[12px] font-bold text-[#051B57] select-none">
                  <span className="tabular-nums w-12">{nowClock}</span>
                  <div className="h-[26px] w-[100px] rounded-full bg-[#091124] flex items-center justify-end pr-2.5 shadow-inner">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#132952] ring-1 ring-[#00D4FF]/55" />
                  </div>
                  <div className="flex items-center justify-end gap-1.5 w-12 text-[#051B57]">
                    <Signal className="w-3.5 h-3.5" />
                    <Wifi className="w-3.5 h-3.5" />
                    <BatteryCharging className="w-4 h-4" />
                  </div>
                </div>

                {/* Main White Login Content */}
                <div className="relative z-10 flex-1 px-5 pt-4 pb-5 flex flex-col">
                  {/* Centered Transparent Logo with Lightning Sweep + Version */}
                  <div className="text-center mb-5">
                    <div className="relative inline-block">
                      <LightningBoltSvg className="w-4 h-6 absolute -top-1 -left-2 -rotate-12 spark-pulse drop-shadow-[0_0_8px_rgba(0,212,255,0.75)]" />
                      <LightningBoltSvg className="w-4 h-6 absolute top-1 -right-2 rotate-12 spark-pulse [animation-delay:0.9s] drop-shadow-[0_0_8px_rgba(255,212,0,0.75)]" />
                      <div className="logo-lightning-stage rounded-xl">
                        <img
                          src={LOGO_URL}
                          alt={state.storeSettings.name}
                          referrerPolicy="no-referrer"
                          className="h-[116px] w-auto max-w-[230px] mx-auto object-contain select-none logo-rgb-glow"
                        />
                      </div>
                    </div>
                    <div className="mt-1.5 text-[12px] font-medium text-slate-500">
                      {state.storeSettings.name} · Versi 2.0
                    </div>
                  </div>

                  {/* 2-Tab Segmented Switch: Kasir / Staf | Admin / Owner */}
                  <div
                    role="tablist"
                    aria-label="Pilih peran login"
                    className="grid grid-cols-2 p-1 rounded-full bg-[#EDF1F7] mb-4"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isKasir}
                      onClick={() => handleTabChange('kasir')}
                      className={`h-10 rounded-full inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
                        isKasir
                          ? 'bg-white text-[#051B57] shadow-sm'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Kasir / Staf</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={!isKasir}
                      onClick={() => handleTabChange('admin')}
                      className={`h-10 rounded-full inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
                        !isKasir
                          ? 'bg-white text-[#051B57] shadow-sm'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Admin / Owner</span>
                    </button>
                  </div>

                  {/* Role Info Banner Card */}
                  <div className="rounded-2xl border border-[#E5ECF6] bg-white p-3.5 flex items-center gap-3 mb-4 shadow-[0_2px_10px_rgba(5,27,87,0.03)]">
                    <div
                      className={`w-11 h-11 rounded-xl shrink-0 flex items-center justify-center ${
                        isKasir ? 'bg-[#EBF2FF] text-[#0066FF]' : 'bg-[#FFF8DB] text-[#D99B00]'
                      }`}
                    >
                      {isKasir ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-extrabold text-[#051B57] leading-snug">
                        {needsSetup
                          ? 'Aktivasi Awal 2 Akun'
                          : isKasir
                            ? 'Login Kasir & Supervisor'
                            : 'Login Admin & Owner'}
                      </div>
                      <div className="text-[11.5px] text-slate-500 leading-snug mt-0.5">
                        {needsSetup
                          ? 'Buat password untuk akun Admin dan Kasir.'
                          : isKasir
                            ? 'Masuk untuk transaksi kasir, QRIS & cetak struk.'
                            : 'Akses penuh laporan, stok, produk & pengguna.'}
                      </div>
                    </div>
                  </div>

                  {needsSetup ? (
                    <form onSubmit={handleSetup} className="space-y-3.5 flex-1 flex flex-col">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#051B57] mb-1.5">
                          Password / PIN Administrator
                        </label>
                        <div className="relative">
                          <input
                            required
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            placeholder="Minimal 4 karakter / angka"
                            className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-[#DCE4F0] bg-white text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label="Lihat password"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold text-[#051B57] mb-1.5">
                          Password / PIN admin kasir
                        </label>
                        <input
                          required
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={cashierPassword}
                          onChange={(e) => setCashierPassword(e.target.value)}
                          placeholder="Minimal 4 karakter / angka"
                          className="w-full h-11 px-3.5 rounded-xl border border-[#DCE4F0] bg-white text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15"
                        />
                      </div>

                      {errorMsg && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11.5px] text-rose-700 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="mt-auto w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] disabled:bg-slate-300 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-[0_8px_22px_rgba(0,102,255,0.32)] cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span>Aktifkan &amp; {isKasir ? 'Masuk Kasir / Staf' : 'Masuk Admin / Owner'}</span>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleLogin} className="space-y-3.5 flex-1 flex flex-col">
                      <div>
                        <label
                          htmlFor="login-identifier"
                          className="block text-[12px] font-semibold text-[#051B57] mb-1.5"
                        >
                          {isKasir ? 'Email / Username Karyawan' : 'Email / Username Admin'}
                        </label>
                        <input
                          id="login-identifier"
                          required
                          type="text"
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={isKasir ? 'admin_kasir' : 'administrator'}
                          className="w-full h-11 px-3.5 rounded-xl border border-[#DCE4F0] bg-white text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="login-password"
                          className="block text-[12px] font-semibold text-[#051B57] mb-1.5"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="login-password"
                            required
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Masukkan password"
                            className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-[#DCE4F0] bg-white text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {errorMsg && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11.5px] text-rose-700 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      <div className="mt-auto pt-2 space-y-2.5">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] disabled:bg-slate-300 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-[0_8px_22px_rgba(0,102,255,0.32)] cursor-pointer"
                        >
                          {submitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <span>{isKasir ? 'Masuk Kasir / Staf' : 'Masuk Admin / Owner'}</span>
                          )}
                        </button>

                        {isKasir && !cashierAccount && (
                          <p className="text-[11px] text-center text-slate-500 leading-snug">
                            Akun kasir belum ditambahkan. Masuk sebagai{' '}
                            <button
                              type="button"
                              onClick={() => handleTabChange('admin')}
                              className="font-semibold text-[#0066FF] hover:underline cursor-pointer"
                            >
                              Admin / Owner
                            </button>{' '}
                            untuk membuatnya di menu Pengguna &amp; Toko.
                          </p>
                        )}
                      </div>
                    </form>
                  )}

                  {/* iOS Home Indicator */}
                  <div className="pt-5 flex justify-center">
                    <div className="w-28 h-1 rounded-full bg-slate-900/18" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
