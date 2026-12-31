import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

const PORT = Number(process.env.PORT) || 3000;

// --- Types ---
type UserRole = 'Admin' | 'Owner' | 'Administrator' | 'Kasir' | 'Gudang';

interface StoredUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  phone: string;
  active: boolean;
  passwordHash: string; // format: "<saltHex>:<scryptHex>"
  createdAt: string;
  lastLoginAt?: string;
}

interface AuthSession {
  token: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  createdAt: number;
  expiresAt: number;
}

interface SafeUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  phone: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

interface ActivityRecord {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  action: string;
  detail: string;
}

interface AuthDb {
  users: StoredUser[];
  activity: ActivityRecord[];
}

// --- Secure Auth Storage & Hashing ---
const DATA_DIR = path.resolve(__dirname, 'data');
const AUTH_DB_PATH = path.resolve(DATA_DIR, 'pos-auth.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const sessions = new Map<string, AuthSession>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derivedBuf = crypto.scryptSync(plain, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derivedBuf.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, keyBuf);
}

function loadAuthDb(): AuthDb {
  ensureDataDir();
  if (!fs.existsSync(AUTH_DB_PATH)) {
    return { users: [], activity: [] };
  }
  try {
    const raw = fs.readFileSync(AUTH_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as AuthDb;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
    };
  } catch {
    return { users: [], activity: [] };
  }
}

function saveAuthDb(db: AuthDb): void {
  ensureDataDir();
  const safePath = path.resolve(AUTH_DB_PATH);
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database path');
  }
  const tmpPath = `${safePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, safePath);
}

function toSafeUser(u: StoredUser): SafeUser {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    role: u.role,
    phone: u.phone,
    active: u.active,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function appendActivity(
  db: AuthDb,
  user: { fullName: string; role: UserRole },
  action: string,
  detail: string
): void {
  db.activity.unshift({
    id: `act_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
    userName: user.fullName,
    userRole: user.role,
    action,
    detail,
  });
  db.activity = db.activity.slice(0, 200);
}

// Optional env-driven bootstrap if ADMIN_INITIAL_PASSWORD is set and no Owner exists yet
function maybeBootstrapEnvOwner(): void {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  if (!envPass) return;
  const db = loadAuthDb();
  const ownerIndex = db.users.findIndex((u) => u.role === 'Owner');
  if (ownerIndex === -1) {
    db.users.push({
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      username: 'administrator',
      fullName: 'Administrator',
      role: 'Owner',
      phone: '',
      active: true,
      passwordHash: hashPassword(envPass),
      createdAt: new Date().toISOString(),
    });
    saveAuthDb(db);
  }
}

maybeBootstrapEnvOwner();

// Clean up expired sessions periodically
setInterval(() => {
  const now = Date.now();
  for (const [token, s] of sessions.entries()) {
    if (s.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}, 15 * 60 * 1000).unref();

// --- Auth Middleware ---
interface AuthedRequest extends Request {
  session?: AuthSession;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan login terlebih dahulu.' });
    return;
  }
  const token = header.slice(7).trim();
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) sessions.delete(token);
    res.status(401).json({ error: 'Sesi berakhir. Silakan login kembali.' });
    return;
  }
  const db = loadAuthDb();
  const user = db.users.find((u) => u.id === session.userId && u.active);
  if (!user) {
    sessions.delete(token);
    res.status(401).json({ error: 'Akun sudah tidak aktif.' });
    return;
  }
  // Keep role/name fresh
  session.role = user.role;
  session.fullName = user.fullName;
  req.session = session;
  next();
}

function requireRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.session || !roles.includes(req.session.role)) {
      res.status(403).json({ error: 'Akses ditolak. Hak akses akun Anda tidak mencukupi.' });
      return;
    }
    next();
  };
}

function isValidUsername(u: string): boolean {
  return /^[a-zA-Z0-9._-]{3,32}$/.test(u);
}

function normalizeUsernameInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}

// --- Public Health & Auth Status ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  const db = loadAuthDb();
  const hasUsers = db.users.length > 0;
  const envConfigured = Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim());
  const accounts = db.users
    .filter((u) => u.active)
    .map((u) => ({
      username: u.username,
      fullName: u.fullName,
      role: u.role,
    }));
  res.json({
    needsSetup: !hasUsers && !envConfigured,
    hasUsers,
    accounts,
  });
});

// One-time atomic bootstrap: creates Administrator + optional admin kasir (locks permanently once any user exists)
app.post('/api/auth/setup', (req, res) => {
  const db = loadAuthDb();
  if (db.users.length > 0 || process.env.ADMIN_INITIAL_PASSWORD?.trim()) {
    res.status(403).json({ error: 'Akun sudah diinisialisasi. Silakan login.' });
    return;
  }

  const body = req.body as {
    fullName?: unknown;
    username?: unknown;
    password?: unknown;
    adminPassword?: unknown;
    cashierPassword?: unknown;
    cashierName?: unknown;
    activeAccount?: unknown;
    phone?: unknown;
  };

  const isDualPayload = typeof body?.adminPassword === 'string';
  const adminPassword = isDualPayload
    ? (body.adminPassword as string)
    : typeof body?.password === 'string'
      ? body.password
      : '';
  const cashierPassword =
    typeof body?.cashierPassword === 'string' ? body.cashierPassword : '';

  const fullName =
    typeof body?.fullName === 'string' && body.fullName.trim().length >= 2
      ? body.fullName.trim().slice(0, 60)
      : 'Administrator';
  const username =
    typeof body?.username === 'string' && body.username.trim()
      ? normalizeUsernameInput(body.username)
      : 'administrator';
  const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 30) : '';

  if (!isValidUsername(username)) {
    res.status(400).json({ error: 'Username hanya boleh huruf, angka, titik, garis bawah (3–32 karakter).' });
    return;
  }
  if (adminPassword.length < 4 || adminPassword.length > 128) {
    res.status(400).json({ error: 'PIN / Password Administrator minimal 4 karakter.' });
    return;
  }
  if (cashierPassword && (cashierPassword.length < 4 || cashierPassword.length > 128)) {
    res.status(400).json({ error: 'PIN / Password admin kasir minimal 4 karakter.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const owner: StoredUser = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    username,
    fullName,
    role: 'Owner',
    phone,
    active: true,
    passwordHash: hashPassword(adminPassword),
    createdAt: nowIso,
  };
  db.users.push(owner);

  let cashierUser: StoredUser | null = null;
  if (cashierPassword) {
    const cashierName =
      typeof body?.cashierName === 'string' && body.cashierName.trim().length >= 2
        ? body.cashierName.trim().slice(0, 60)
        : 'admin kasir';
    cashierUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      username: 'admin_kasir',
      fullName: cashierName,
      role: 'Kasir',
      phone: '',
      active: true,
      passwordHash: hashPassword(cashierPassword),
      createdAt: nowIso,
    };
    db.users.push(cashierUser);
  }

  const loginAsCashier = body?.activeAccount === 'kasir' && cashierUser !== null;
  const activeUser = loginAsCashier ? cashierUser! : owner;
  activeUser.lastLoginAt = nowIso;

  appendActivity(
    db,
    owner,
    'Aktivasi Sistem',
    cashierUser
      ? `Akun ${owner.fullName} dan ${cashierUser.fullName} berhasil diaktifkan.`
      : `Akun ${owner.fullName} berhasil diaktifkan.`
  );
  saveAuthDb(db);

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    token,
    userId: activeUser.id,
    username: activeUser.username,
    fullName: activeUser.fullName,
    role: activeUser.role,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });

  res.status(201).json({
    token,
    user: toSafeUser(activeUser),
    accounts: db.users.map((u) => ({
      username: u.username,
      fullName: u.fullName,
      role: u.role,
    })),
  });
});

app.post('/api/auth/login', (req, res) => {
  const body = req.body as { username?: unknown; password?: unknown };
  const rawUsername = typeof body?.username === 'string' ? body.username : '';
  const username = normalizeUsernameInput(rawUsername);
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Akun dan password/PIN wajib diisi.' });
    return;
  }

  const db = loadAuthDb();
  const user = db.users.find(
    (u) =>
      normalizeUsernameInput(u.username) === username ||
      normalizeUsernameInput(u.fullName) === username
  );

  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'PIN / password tidak sesuai.' });
    return;
  }
  if (!user.active) {
    res.status(403).json({ error: 'Akun ini sedang dinonaktifkan oleh Administrator.' });
    return;
  }

  user.lastLoginAt = new Date().toISOString();
  appendActivity(db, user, 'Login', `${user.fullName} (${user.role}) masuk ke sistem.`);
  saveAuthDb(db);

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    token,
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  });

  res.json({ token, user: toSafeUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  const session = req.session!;
  sessions.delete(session.token);
  const db = loadAuthDb();
  appendActivity(db, session, 'Logout', `${session.fullName} keluar dari sistem.`);
  saveAuthDb(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadAuthDb();
  const user = db.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return;
  }
  res.json({ user: toSafeUser(user) });
});

// Change own password
app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
  const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (newPassword.length < 4 || newPassword.length > 128) {
    res.status(400).json({ error: 'Password / PIN baru minimal 4 karakter.' });
    return;
  }

  const db = loadAuthDb();
  const user = db.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Akun tidak ditemukan.' });
    return;
  }

  if (!verifyPassword(currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Password lama tidak sesuai.' });
    return;
  }

  user.passwordHash = hashPassword(newPassword);
  appendActivity(db, user, 'Ubah Password', `${user.fullName} memperbarui password akunnya.`);
  saveAuthDb(db);

  res.json({ ok: true, message: 'Password berhasil diperbarui.' });
});

// Verify supervisor/Admin/Owner credentials for sensitive actions (e.g., cancelling a completed transaction)
app.post('/api/auth/verify-override', requireAuth, (req: AuthedRequest, res) => {
  const actor = req.session!;
  const body = req.body as { username?: unknown; password?: unknown; reason?: unknown };
  const username = typeof body?.username === 'string' ? normalizeUsernameInput(body.username) : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 160) : '';

  if (!username || !password) {
    res.status(400).json({ error: 'Username dan password otorisasi wajib diisi.' });
    return;
  }

  const db = loadAuthDb();
  const approver = db.users.find(
    (u) =>
      u.active &&
      (u.role === 'Admin' || u.role === 'Owner' || u.role === 'Administrator') &&
      (normalizeUsernameInput(u.username) === username ||
        normalizeUsernameInput(u.fullName) === username)
  );

  if (!approver || !verifyPassword(password, approver.passwordHash)) {
    res.status(403).json({ error: 'Otorisasi ditolak. Gunakan akun Admin/Owner yang valid.' });
    return;
  }

  appendActivity(
    db,
    actor,
    'Otorisasi Supervisor',
    `Disetujui oleh ${approver.fullName} (${approver.role})${reason ? ` — ${reason}` : ''}`
  );
  saveAuthDb(db);

  res.json({ ok: true, approverName: approver.fullName, approverRole: approver.role });
});

// --- User Management (Admin, Owner & Administrator) ---
app.get('/api/users', requireAuth, requireRoles('Admin', 'Owner', 'Administrator'), (_req, res) => {
  const db = loadAuthDb();
  res.json({
    users: db.users.map(toSafeUser),
    activity: db.activity.slice(0, 120),
  });
});

app.post('/api/users', requireAuth, requireRoles('Admin', 'Owner', 'Administrator'), (req: AuthedRequest, res) => {
  const actor = req.session!;
  const body = req.body as {
    username?: unknown;
    fullName?: unknown;
    role?: unknown;
    phone?: unknown;
    password?: unknown;
  };

  const username = typeof body?.username === 'string' ? normalizeUsernameInput(body.username) : '';
  const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
  const role = body?.role as UserRole;
  const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!isValidUsername(username)) {
    res.status(400).json({ error: 'Username harus 3–32 karakter (huruf, angka, titik, underscore).' });
    return;
  }
  if (fullName.length < 2 || fullName.length > 60) {
    res.status(400).json({ error: 'Nama lengkap harus 2–60 karakter.' });
    return;
  }
  if (!['Admin', 'Owner', 'Administrator', 'Kasir', 'Gudang'].includes(role)) {
    res.status(400).json({ error: 'Peran pengguna tidak valid.' });
    return;
  }
  if (actor.role !== 'Owner' && role === 'Owner') {
    res.status(403).json({ error: 'Hanya Owner yang dapat membuat akun Owner lain.' });
    return;
  }
  if (password.length < 4 || password.length > 128) {
    res.status(400).json({ error: 'Password / PIN minimal 4 karakter.' });
    return;
  }

  const db = loadAuthDb();
  if (db.users.some((u) => u.username.toLowerCase() === username)) {
    res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
    return;
  }

  const newUser: StoredUser = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    username,
    fullName,
    role,
    phone,
    active: true,
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  appendActivity(db, actor, 'Tambah Pengguna', `Menambahkan ${newUser.fullName} (@${newUser.username}) sebagai ${newUser.role}.`);
  saveAuthDb(db);

  res.status(201).json({ user: toSafeUser(newUser) });
});

app.patch('/api/users/:id', requireAuth, requireRoles('Admin', 'Owner', 'Administrator'), (req: AuthedRequest, res) => {
  const actor = req.session!;
  const targetId = req.params.id;
  const db = loadAuthDb();
  const target = db.users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return;
  }
  if (target.role === 'Owner' && actor.role !== 'Owner' && actor.role !== 'Admin') {
    res.status(403).json({ error: 'Hanya Owner/Admin yang dapat mengubah akun Owner.' });
    return;
  }

  const body = req.body as {
    fullName?: unknown;
    role?: unknown;
    phone?: unknown;
    active?: unknown;
    newPassword?: unknown;
  };

  if (typeof body.fullName === 'string' && body.fullName.trim().length >= 2) {
    target.fullName = body.fullName.trim().slice(0, 60);
  }
  if (typeof body.phone === 'string') {
    target.phone = body.phone.trim().slice(0, 30);
  }
  if (typeof body.role === 'string' && ['Admin', 'Owner', 'Administrator', 'Kasir', 'Gudang'].includes(body.role)) {
    if (body.role === 'Owner' && actor.role !== 'Owner' && actor.role !== 'Admin') {
      res.status(403).json({ error: 'Hanya Owner/Admin yang dapat menetapkan peran Owner.' });
      return;
    }
    target.role = body.role as UserRole;
  }
  if (typeof body.active === 'boolean') {
    if (target.id === actor.userId && !body.active) {
      res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun yang sedang login.' });
      return;
    }
    target.active = body.active;
  }
  if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
    if (body.newPassword.length < 4 || body.newPassword.length > 128) {
      res.status(400).json({ error: 'Password / PIN baru minimal 4 karakter.' });
      return;
    }
    target.passwordHash = hashPassword(body.newPassword);
  }

  appendActivity(db, actor, 'Edit Pengguna', `Memperbarui data pengguna @${target.username}.`);
  saveAuthDb(db);

  res.json({ user: toSafeUser(target) });
});

app.delete('/api/users/:id', requireAuth, requireRoles('Admin', 'Owner', 'Administrator'), (req: AuthedRequest, res) => {
  const actor = req.session!;
  const targetId = req.params.id;
  if (targetId === actor.userId) {
    res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif.' });
    return;
  }
  const db = loadAuthDb();
  const target = db.users.find((u) => u.id === targetId);
  if (!target) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return;
  }
  if (target.role === 'Owner' && actor.role !== 'Owner') {
    res.status(403).json({ error: 'Hanya Owner yang dapat menghapus akun Owner.' });
    return;
  }
  const ownerCount = db.users.filter((u) => u.role === 'Owner').length;
  if (target.role === 'Owner' && ownerCount <= 1) {
    res.status(400).json({ error: 'Harus terdapat minimal 1 akun Owner aktif.' });
    return;
  }

  db.users = db.users.filter((u) => u.id !== targetId);
  for (const [token, s] of sessions.entries()) {
    if (s.userId === targetId) sessions.delete(token);
  }
  appendActivity(db, actor, 'Hapus Pengguna', `Menghapus akun @${target.username} (${target.role}).`);
  saveAuthDb(db);

  res.json({ ok: true });
});

// Log operational activity events from authenticated client
app.post('/api/activity', requireAuth, (req: AuthedRequest, res) => {
  const actor = req.session!;
  const body = req.body as { action?: unknown; detail?: unknown };
  const action = typeof body?.action === 'string' ? body.action.trim().slice(0, 60) : '';
  const detail = typeof body?.detail === 'string' ? body.detail.trim().slice(0, 200) : '';
  if (!action) {
    res.status(400).json({ error: 'Action required' });
    return;
  }
  const db = loadAuthDb();
  appendActivity(db, actor, action, detail);
  saveAuthDb(db);
  res.json({ ok: true });
});

// --- Gemini AI Cerdas Endpoint (Protected) ---
interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

app.post('/api/ai-chat', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY belum tersedia. Silakan atur API key di panel Settings > Secrets agar AI Cerdas dapat menganalisis data toko Anda.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      storeContext?: unknown;
    };

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Pertanyaan tidak boleh kosong.' });
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({ error: 'Pertanyaan terlalu panjang (maks. 2000 karakter).' });
      return;
    }

    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const safeHistory: ChatHistoryItem[] = rawHistory
      .slice(-10)
      .filter(
        (item): item is ChatHistoryItem =>
          item !== null &&
          typeof item === 'object' &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string'
      )
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 1500),
      }));

    const storeContext =
      typeof body?.storeContext === 'string' ? body.storeContext.slice(0, 10000) : '';

    const systemInstruction = `Anda adalah "AI Cerdas", asisten analis bisnis resmi untuk aplikasi kasir digital **Keranjang Pintar (SMART POS)**.
Aturan wajib:
- Jawab selalu dalam Bahasa Indonesia yang jelas, ringkas, profesional, dan berbasis angka AKTUAL dari DATA TOKO AKTUAL yang diberikan.
- DILARANG mengarang atau memperkirakan angka transaksi yang tidak ada di data. Jika data kosong (Rp 0 / 0 transaksi), nyatakan secara jujur bahwa belum ada transaksi pada periode tersebut.
- Gunakan format mata uang Rupiah (contoh: Rp 125.000).
- Pengguna yang bertanya saat ini adalah ${req.session!.fullName} (${req.session!.role}).`;

    const historyText =
      safeHistory.length > 0
        ? safeHistory
            .map((h) => `${h.role === 'user' ? 'Pengguna' : 'AI Cerdas'}: ${h.content}`)
            .join('\n\n')
        : '';

    const promptParts = [
      storeContext ? `DATA TOKO AKTUAL:\n${storeContext}` : '',
      historyText ? `RIWAYAT PERCAKAPAN SEBELUMNYA:\n${historyText}` : '',
      `PERTANYAAN PENGGUNA:\n${message}`,
    ].filter(Boolean);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptParts.join('\n\n---\n\n'),
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({
        error: 'AI Cerdas tidak mengembalikan teks jawaban. Silakan coba lagi.',
      });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const statusMatch =
      rawMsg.includes('403') || rawMsg.includes('PERMISSION_DENIED')
        ? 403
        : rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 500;

    let userMessage = 'Gagal menghubungi layanan AI Cerdas. Silakan coba beberapa saat lagi.';
    if (statusMatch === 403 || rawMsg.includes('API_KEY_INVALID')) {
      userMessage =
        'API key tidak valid atau tidak memiliki izin. Silakan periksa GEMINI_API_KEY di panel Settings > Secrets.';
    } else if (statusMatch === 429) {
      userMessage =
        'Kuota API sementara habis. Tunggu sebentar atau periksa tier API key Anda di Settings > Secrets.';
    }

    res.status(statusMatch).json({ error: userMessage });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Keranjang Pintar server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
