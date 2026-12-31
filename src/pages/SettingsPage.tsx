import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  KeyRound,
  Store,
  Database,
  History,
  Plus,
  Trash2,
  Pencil,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Shield,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { ActivityLog, AuthUser, UserRole } from '../types/pos';
import { formatDateTimeID } from '../utils/format';

type SettingsTab = 'users' | 'password' | 'store' | 'backup' | 'activity';

export const SettingsPage: React.FC = () => {
  const {
    authToken,
    currentUser,
    state,
    updateStoreSettings,
    exportBackupJson,
    restoreBackupJson,
    notify,
  } = usePos();

  const isAdminOrOwner =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Owner' ||
    currentUser?.role === 'Administrator';
  const [tab, setTab] = useState<SettingsTab>(isAdminOrOwner ? 'users' : 'password');

  // Users & Activity state from server
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [uUsername, setUUsername] = useState('');
  const [uFullName, setUFullName] = useState('');
  const [uRole, setURole] = useState<UserRole>('Kasir');
  const [uPhone, setUPhone] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uError, setUError] = useState('');
  const [uSaving, setUSaving] = useState(false);

  // Change own password
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  // Store settings
  const [sName, setSName] = useState(state.storeSettings.name);
  const [sTagline, setSTagline] = useState(state.storeSettings.tagline);
  const [sAddress, setSAddress] = useState(state.storeSettings.address);
  const [sWhatsapp, setSWhatsapp] = useState(state.storeSettings.whatsapp);
  const [sBank, setSBank] = useState(state.storeSettings.bankInfo);
  const [sFooter, setSFooter] = useState(state.storeSettings.receiptFooter);
  const [sTax, setSTax] = useState(String(state.storeSettings.defaultTaxRate));
  const [sWidth, setSWidth] = useState<'58' | '80'>(state.storeSettings.receiptWidth);

  const [restoreMsg, setRestoreMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!authToken || !isAdminOrOwner) return;
    setLoadingUsers(true);
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { users: AuthUser[]; activity: ActivityLog[] };
        setUsers(data.users ?? []);
        setActivity(data.activity ?? []);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [authToken, isAdminOrOwner]);

  useEffect(() => {
    if (tab === 'users' || tab === 'activity') {
      void fetchUsers();
    }
  }, [tab, fetchUsers]);

  const openAddUser = () => {
    setEditingUser(null);
    setUUsername('');
    setUFullName('');
    setURole('Kasir');
    setUPhone('');
    setUPassword('');
    setUActive(true);
    setUError('');
    setUserModalOpen(true);
  };

  const openEditUser = (u: AuthUser) => {
    setEditingUser(u);
    setUUsername(u.username);
    setUFullName(u.fullName);
    setURole(u.role);
    setUPhone(u.phone);
    setUPassword('');
    setUActive(u.active);
    setUError('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setUError('');
    setUSaving(true);
    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            fullName: uFullName.trim(),
            role: uRole,
            phone: uPhone.trim(),
            active: uActive,
            ...(uPassword.trim() ? { newPassword: uPassword } : {}),
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setUError(data.error || 'Gagal memperbarui pengguna.');
          return;
        }
        notify('Pengguna berhasil diperbarui.');
      } else {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            username: uUsername.trim().toLowerCase(),
            fullName: uFullName.trim(),
            role: uRole,
            phone: uPhone.trim(),
            password: uPassword,
          }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          setUError(data.error || 'Gagal menambah pengguna.');
          return;
        }
        notify('Pengguna baru berhasil ditambahkan.');
      }
      setUserModalOpen(false);
      await fetchUsers();
    } finally {
      setUSaving(false);
    }
  };

  const handleDeleteUser = async (u: AuthUser) => {
    if (!authToken) return;
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Gagal menghapus pengguna.', 'error');
      return;
    }
    notify(`Pengguna @${u.username} dihapus.`, 'info');
    await fetchUsers();
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (newPwd.length < 6) {
      setPwdMsg({ type: 'err', text: 'Password baru minimal 6 karakter.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdMsg({ type: 'err', text: 'Konfirmasi password baru tidak sama.' });
      return;
    }
    if (!authToken) return;
    setPwdSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword: currPwd, newPassword: newPwd }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setPwdMsg({ type: 'err', text: data.error || 'Gagal mengganti password.' });
        return;
      }
      setCurrPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdMsg({ type: 'ok', text: data.message || 'Password berhasil diperbarui!' });
      notify('Password akun Anda telah diperbarui.');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreSettings({
      name: sName.trim() || 'Keranjang Pintar',
      tagline: sTagline.trim(),
      address: sAddress.trim(),
      whatsapp: sWhatsapp.trim(),
      bankInfo: sBank.trim(),
      receiptFooter: sFooter.trim(),
      defaultTaxRate: Math.max(0, Math.min(30, Number(sTax) || 0)),
      receiptWidth: sWidth,
    });
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-keranjang-pintar-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('File backup database berhasil diunduh.');
  };

  const handleRestoreUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = restoreBackupJson(String(reader.result ?? ''));
      if (result.ok) {
        setRestoreMsg({ type: 'ok', text: 'Database berhasil dipulihkan dari file backup.' });
      } else {
        setRestoreMsg({ type: 'err', text: result.error || 'Gagal memulihkan file backup.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const tabs: { id: SettingsTab; label: string; icon: React.FC<{ className?: string }>; adminOnly?: boolean }[] = [
    { id: 'users', label: 'Pengguna & Akses', icon: Users, adminOnly: true },
    { id: 'password', label: 'Ubah Password', icon: KeyRound },
    { id: 'store', label: 'Profil & Struk Toko', icon: Store, adminOnly: true },
    { id: 'backup', label: 'Backup & Pulihkan', icon: Database, adminOnly: true },
    { id: 'activity', label: 'Riwayat Aktivitas', icon: History, adminOnly: true },
  ];

  const visibleTabs = tabs.filter((t) => !t.adminOnly || isAdminOrOwner);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
          Pengaturan, Pengguna & Keamanan
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          Kelola akun pengguna ({currentUser?.role}), ubah password, profil struk toko, dan backup database
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit max-w-full">
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Users Tab */}
      {tab === 'users' && isAdminOrOwner && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Daftar Akun Pengguna
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Owner/Admin/Administrator penuh · Gudang kelola stok, produk, supplier &amp; pembelian · Kasir fokus transaksi &amp; pelanggan
              </p>
            </div>
            <button
              onClick={openAddUser}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold shrink-0"
            >
              <Plus className="w-4 h-4" />
              Tambah Pengguna
            </button>
          </div>
          {loadingUsers ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Memuat daftar pengguna...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="px-5 py-3">Pengguna</th>
                    <th className="px-4 py-3">Hak Akses</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3">Login Terakhir</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                          {u.fullName} {u.id === currentUser?.id ? '(Anda)' : ''}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">@{u.username}</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span
                          className={
                            u.role === 'Owner'
                              ? 'text-amber-600 dark:text-amber-400'
                              : u.role === 'Administrator' || u.role === 'Admin'
                                ? 'text-[#0066FF] dark:text-blue-400'
                                : u.role === 'Gudang'
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {u.phone || '-'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {u.lastLoginAt ? formatDateTimeID(u.lastLoginAt) : 'Belum pernah'}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        <span className={u.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditUser(u)}
                            disabled={u.role === 'Owner' && currentUser?.role !== 'Owner'}
                            aria-label="Edit pengguna"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0066FF] hover:bg-blue-50 disabled:opacity-30"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            disabled={
                              u.id === currentUser?.id ||
                              (u.role === 'Owner' && currentUser?.role !== 'Owner')
                            }
                            aria-label="Hapus pengguna"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Password Tab */}
      {tab === 'password' && (
        <div className="max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#0066FF]" />
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Ubah Password Akun
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Akun: @{currentUser?.username} · {currentUser?.role}
              </p>
            </div>
          </div>

          <form onSubmit={handleChangeOwnPassword} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Password Saat Ini
              </label>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={currPwd}
                onChange={(e) => setCurrPwd(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Password Baru (minimal 6 karakter)
              </label>
              <input
                required
                type="password"
                autoComplete="new-password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Konfirmasi Password Baru
              </label>
              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            {pwdMsg && (
              <div
                className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 ${
                  pwdMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {pwdMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{pwdMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={pwdSaving}
              className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              {pwdSaving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Password Baru
            </button>
          </form>
        </div>
      )}

      {/* Store & Receipt Settings Tab */}
      {tab === 'store' && isAdminOrOwner && (
        <form
          onSubmit={handleSaveStore}
          className="max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4"
        >
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Identitas Toko & Pengaturan Struk
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nama Toko
              </label>
              <input
                required
                type="text"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                No. WhatsApp Toko
              </label>
              <input
                type="text"
                value={sWhatsapp}
                onChange={(e) => setSWhatsapp(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Subjudul / Tagline Struk
            </label>
            <input
              type="text"
              value={sTagline}
              onChange={(e) => setSTagline(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Alamat Toko
            </label>
            <textarea
              rows={2}
              value={sAddress}
              onChange={(e) => setSAddress(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Informasi Rekening Transfer Bank
            </label>
            <input
              type="text"
              value={sBank}
              onChange={(e) => setSBank(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Tarif Pajak Default (%)
              </label>
              <input
                type="number"
                min="0"
                max="30"
                value={sTax}
                onChange={(e) => setSTax(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Ukuran Kertas Thermal Default
              </label>
              <select
                value={sWidth}
                onChange={(e) => setSWidth(e.target.value as '58' | '80')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="58">Thermal 58 mm</option>
                <option value="80">Thermal 80 mm</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Catatan Kaki Struk
            </label>
            <textarea
              rows={2}
              value={sFooter}
              onChange={(e) => setSFooter(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-sm font-semibold"
          >
            Simpan Pengaturan Toko
          </button>
        </form>
      )}

      {/* Backup & Restore Tab */}
      {tab === 'backup' && isAdminOrOwner && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Cadangkan Database (Backup)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Unduh seluruh data produk, kategori, pelanggan, transaksi, mutasi stok, pengeluaran, dan pengaturan toko dalam format file JSON.
            </p>
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums space-y-1 bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
              <div>Produk: {state.products.length} item</div>
              <div>Supplier: {(state.suppliers ?? []).length} pemasok</div>
              <div>Pembelian (PO): {(state.purchases ?? []).length} catatan</div>
              <div>Transaksi: {state.transactions.length} catatan</div>
              <div>Pelanggan: {state.customers.length} orang</div>
              <div>Pengeluaran: {state.expenses.length} catatan</div>
              <div>Kas Manual: {(state.cashEntries ?? []).length} catatan</div>
            </div>
            <button
              onClick={handleDownloadBackup}
              className="h-10 inline-flex items-center gap-2 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              Unduh Backup JSON
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Pulihkan Data (Restore)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Unggah file backup JSON sebelumnya untuk memulihkan data toko. Data lama akan terganti dengan isi file backup.
            </p>
            <label className="flex flex-col items-center justify-center gap-2 h-28 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#0066FF] bg-slate-50 dark:bg-slate-800/50 cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-slate-400" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Pilih File Backup (.json)
              </span>
              <input type="file" accept=".json,application/json" onChange={handleRestoreUpload} className="hidden" />
            </label>
            {restoreMsg && (
              <div
                className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 ${
                  restoreMsg.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {restoreMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{restoreMsg.text}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Activity Log Tab */}
      {tab === 'activity' && isAdminOrOwner && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              Riwayat Aktivitas Pengguna
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit trail login, perubahan password, transaksi, stok, dan backup
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-5 py-3">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activity.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-2.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTimeID(a.timestamp)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {a.userName} <span className="font-normal text-slate-400">· {a.userRole}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-[#0066FF] dark:text-blue-400 whitespace-nowrap">
                      {a.action}
                    </td>
                    <td className="px-5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {a.detail}
                    </td>
                  </tr>
                ))}
                {activity.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-xs text-slate-500">
                      Belum ada catatan aktivitas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              {editingUser ? `Edit @${editingUser.username}` : 'Tambah Pengguna Baru'}
            </h2>
            <form onSubmit={handleSaveUser} className="space-y-3.5">
              {!editingUser && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Username Login
                  </label>
                  <input
                    required
                    type="text"
                    value={uUsername}
                    onChange={(e) => setUUsername(e.target.value)}
                    placeholder="kasir1"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  type="text"
                  value={uFullName}
                  onChange={(e) => setUFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Hak Akses
                  </label>
                  <select
                    value={uRole}
                    onChange={(e) => setURole(e.target.value as UserRole)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {currentUser?.role === 'Owner' && <option value="Owner">Owner</option>}
                    <option value="Admin">Admin</option>
                    <option value="Administrator">Administrator</option>
                    <option value="Gudang">Gudang</option>
                    <option value="Kasir">Kasir</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    No. HP
                  </label>
                  <input
                    type="text"
                    value={uPhone}
                    onChange={(e) => setUPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {editingUser ? 'Reset Password (kosongkan jika tidak diubah)' : 'Password Awal (min. 6 karakter)'}
                </label>
                <input
                  required={!editingUser}
                  type="password"
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              {editingUser && (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uActive}
                    onChange={(e) => setUActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0066FF]"
                  />
                  Akun aktif (diizinkan login)
                </label>
              )}
              {uError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                  {uError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uSaving}
                  className="h-10 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0050CC] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  {uSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
