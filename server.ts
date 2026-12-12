import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';

const PORT =
  process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;
const DATA_DIR = path.resolve(import.meta.dirname, '.data');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const PORTAL_STATE_FILE = path.resolve(DATA_DIR, 'portal-state.json');
const SESSION_COOKIE_NAME = 'tbf_session';

// Session signing secret held in env or in-memory random bytes (never written to disk)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface StoredAdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

interface SessionPayload {
  role: 'admin' | 'member';
  position?: string;
  name?: string;
  phone?: string;
  iat: number;
  exp: number;
}

type SyncCollection = 'youthMembers' | 'financeEntries' | 'events' | 'officers';

interface ServerYouthMember {
  id: string;
  name: string;
  rt: 'RT 01' | 'RT 02' | 'RT 03';
  gender: 'Laki-laki' | 'Perempuan';
  dob: string;
  job: 'Pelajar' | 'Mahasiswa' | 'Bekerja' | 'Wirausaha' | 'Belum Bekerja';
  phone: string;
  status: 'Aktif' | 'Pasif';
  registeredByPhone?: string;
}

interface ServerFinanceEntry {
  id: string;
  date: string;
  type: 'Pemasukan' | 'Pengeluaran';
  amount: number;
  desc: string;
  pic: string;
}

interface ServerEventItem {
  id: string;
  title: string;
  date: string;
  category:
    | 'Sosial & Lingkungan'
    | 'Olahraga'
    | 'Rapat Koordinasi'
    | 'Keagamaan'
    | 'Kreativitas';
  location: string;
  status: 'Mendatang' | 'Berlangsung' | 'Selesai';
  desc: string;
  participants: number;
}

interface ServerOfficer {
  id: string;
  role: string;
  name: string;
  rt: 'RT 01 / RW 06' | 'RT 02 / RW 06' | 'RT 03 / RW 06';
  phone: string;
  icon: string;
  gradient: string;
  signature: string;
}

interface PortalStoreState {
  version: number;
  updatedAt: number;
  youthMembers: ServerYouthMember[];
  financeEntries: ServerFinanceEntry[];
  events: ServerEventItem[];
  officers: ServerOfficer[];
}

const INITIAL_PORTAL_STATE: PortalStoreState = {
  version: 1,
  updatedAt: Date.now(),
  youthMembers: [
    { id: '101', name: 'Rian Pratama', rt: 'RT 01', gender: 'Laki-laki', dob: '1999-05-14', job: 'Bekerja', phone: '085712345678', status: 'Aktif' },
    { id: '102', name: 'Bagas Aditya', rt: 'RT 02', gender: 'Laki-laki', dob: '2001-04-12', job: 'Wirausaha', phone: '081298765432', status: 'Aktif' },
    { id: '103', name: 'Siti Nurhaliza', rt: 'RT 03', gender: 'Perempuan', dob: '2003-08-23', job: 'Mahasiswa', phone: '081311223344', status: 'Aktif' },
    { id: '104', name: 'Dhea Ananda', rt: 'RT 01', gender: 'Perempuan', dob: '2008-02-18', job: 'Pelajar', phone: '087890123456', status: 'Aktif' },
    { id: '105', name: 'Fikri Haikal', rt: 'RT 02', gender: 'Laki-laki', dob: '1998-06-30', job: 'Bekerja', phone: '081233445566', status: 'Aktif' },
    { id: '106', name: 'Anisa Rahma', rt: 'RT 01', gender: 'Perempuan', dob: '2002-12-14', job: 'Mahasiswa', phone: '089677889900', status: 'Aktif' },
    { id: '107', name: 'Dimas Saputra', rt: 'RT 03', gender: 'Laki-laki', dob: '2006-09-09', job: 'Pelajar', phone: '085699887766', status: 'Pasif' },
    { id: '108', name: 'Nabila Putri', rt: 'RT 02', gender: 'Perempuan', dob: '2004-11-21', job: 'Mahasiswa', phone: '081355443322', status: 'Aktif' },
  ],
  financeEntries: [
    { id: '401', date: '2026-12-01', type: 'Pemasukan', amount: 1250000, desc: 'Saldo Awal Kas The Big Family Cimangir 06', pic: 'Siti Nurhaliza (Bendahara)' },
    { id: '402', date: '2026-12-05', type: 'Pemasukan', amount: 450000, desc: 'Iuran Wajib Pemuda RT 01 – RT 03 Bulan Desember', pic: 'Bagas Aditya' },
    { id: '403', date: '2026-12-08', type: 'Pengeluaran', amount: 220000, desc: 'Pembelian Bola Futsal & Perlengkapan Latihan', pic: 'Fikri Haikal' },
    { id: '404', date: '2026-12-10', type: 'Pengeluaran', amount: 130000, desc: 'Konsumsi Rapat Koordinasi Pengurus RW 06', pic: 'Anisa Rahma' },
  ],
  events: [
    {
      id: '201',
      title: 'Kerja Bakti Lingkungan RW 06 Cimangir',
      date: '2026-12-20',
      category: 'Sosial & Lingkungan',
      location: 'Sepanjang Jalan & Saluran Air RW 06',
      status: 'Mendatang',
      desc: 'Aksi bersih-bersih lingkungan RT 01 s/d RT 03 Kp. Cimangir bersama seluruh pemuda The Big Family 06.',
      participants: 24,
    },
    {
      id: '202',
      title: 'Turnamen Futsal Pemuda Cimangir Cup',
      date: '2026-12-27',
      category: 'Olahraga',
      location: 'Lapangan Olahraga Kp. Cimangir',
      status: 'Mendatang',
      desc: 'Turnamen persahabatan antar RT (RT 01–RT 03) di RW 06 Dusun II Desa Gunungsindur untuk mempererat solidaritas pemuda.',
      participants: 32,
    },
    {
      id: '203',
      title: 'Rapat Koordinasi Pengurus & Anggota',
      date: '2026-12-13',
      category: 'Rapat Koordinasi',
      location: 'Balai Warga RW 06 Kp. Cimangir',
      status: 'Berlangsung',
      desc: 'Evaluasi kegiatan akhir tahun dan pendataan anggota kepemudaan RW 06.',
      participants: 18,
    },
  ],
  officers: [
    { id: '501', role: 'Ketua Umum', name: 'Rian Pratama', rt: 'RT 01 / RW 06', phone: '085712345678', icon: 'crown', gradient: 'from-orange-500 to-amber-500', signature: '' },
    { id: '502', role: 'Wakil Ketua', name: 'Bagas Aditya', rt: 'RT 02 / RW 06', phone: '081298765432', icon: 'shield-check', gradient: 'from-blue-600 to-indigo-600', signature: '' },
    { id: '503', role: 'Sekretaris', name: 'Anisa Rahma', rt: 'RT 01 / RW 06', phone: '089677889900', icon: 'file-text', gradient: 'from-emerald-500 to-teal-600', signature: '' },
    { id: '504', role: 'Bendahara', name: 'Siti Nurhaliza', rt: 'RT 03 / RW 06', phone: '081311223344', icon: 'wallet', gradient: 'from-purple-500 to-pink-600', signature: '' },
    { id: '505', role: 'Koord. Olahraga & Seni', name: 'Fikri Haikal', rt: 'RT 02 / RW 06', phone: '081233445566', icon: 'trophy', gradient: 'from-rose-500 to-red-600', signature: '' },
    { id: '506', role: 'Koord. Humas & Sosmed', name: 'Dhea Ananda', rt: 'RT 03 / RW 06', phone: '087890123456', icon: 'megaphone', gradient: 'from-cyan-500 to-blue-600', signature: '' },
  ],
};

function sanitizePosition(raw: unknown): string {
  if (typeof raw !== 'string') return 'Admin & Pengurus';
  const cleaned = raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 80);
  return cleaned || 'Admin & Pengurus';
}

function normalizePhoneDigits(phone: string): string {
  let clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return clean;
}

function isValidDocId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function sanitizeMember(id: string, raw: Record<string, unknown>, ownerPhone?: string): ServerYouthMember {
  const rt = raw.rt === 'RT 02' || raw.rt === 'RT 03' ? raw.rt : 'RT 01';
  const gender = raw.gender === 'Perempuan' ? 'Perempuan' : 'Laki-laki';
  const jobValues = ['Pelajar', 'Mahasiswa', 'Bekerja', 'Wirausaha', 'Belum Bekerja'] as const;
  const job = jobValues.includes(raw.job as (typeof jobValues)[number])
    ? (raw.job as ServerYouthMember['job'])
    : 'Pelajar';
  const status = raw.status === 'Pasif' ? 'Pasif' : 'Aktif';
  const dobRaw = String(raw.dob || '2000-01-01').slice(0, 10);
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(dobRaw) ? dobRaw : '2000-01-01';
  const rawPhone = String(raw.phone || '').replace(/[^0-9+\-\s]/g, '').trim().slice(0, 20);
  const phone = rawPhone.length >= 8 ? rawPhone : '081200000000';
  const name = String(raw.name || 'Anggota RW 06').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 100) || 'Anggota RW 06';

  const result: ServerYouthMember = { id, name, rt, gender, dob, job, phone, status };
  const regPhone = ownerPhone || (typeof raw.registeredByPhone === 'string' ? raw.registeredByPhone : '');
  if (regPhone) {
    result.registeredByPhone = normalizePhoneDigits(regPhone);
  }
  return result;
}

function sanitizeFinance(id: string, raw: Record<string, unknown>): ServerFinanceEntry {
  const type = raw.type === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan';
  const dateRaw = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : new Date().toISOString().slice(0, 10);
  const amount = Math.min(1000000000, Math.max(100, Math.round(Number(raw.amount) || 100)));
  const desc = String(raw.desc || 'Transaksi Kas').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 240) || 'Transaksi Kas';
  const pic = String(raw.pic || 'Pengurus RW 06').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 100) || 'Pengurus RW 06';
  return { id, date, type, amount, desc, pic };
}

function sanitizeEvent(id: string, raw: Record<string, unknown>): ServerEventItem {
  const categories = [
    'Sosial & Lingkungan',
    'Olahraga',
    'Rapat Koordinasi',
    'Keagamaan',
    'Kreativitas',
  ] as const;
  const category = categories.includes(raw.category as (typeof categories)[number])
    ? (raw.category as ServerEventItem['category'])
    : 'Sosial & Lingkungan';
  const statuses = ['Mendatang', 'Berlangsung', 'Selesai'] as const;
  const status = statuses.includes(raw.status as (typeof statuses)[number])
    ? (raw.status as ServerEventItem['status'])
    : 'Mendatang';
  const dateRaw = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : new Date().toISOString().slice(0, 10);
  const title = String(raw.title || 'Agenda RW 06').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 140) || 'Agenda RW 06';
  const location = String(raw.location || 'Balai RW 06').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 160) || 'Balai RW 06';
  const desc = String(raw.desc || '').replace(/[<>]/g, '').trim().slice(0, 500);
  const participants = Math.min(10000, Math.max(0, Math.round(Number(raw.participants) || 0)));
  return { id, title, date, category, location, status, desc, participants };
}

function sanitizeOfficer(id: string, raw: Record<string, unknown>): ServerOfficer {
  const rts = ['RT 01 / RW 06', 'RT 02 / RW 06', 'RT 03 / RW 06'] as const;
  const rt = rts.includes(raw.rt as (typeof rts)[number])
    ? (raw.rt as ServerOfficer['rt'])
    : 'RT 01 / RW 06';
  const rawPhone = String(raw.phone || '').replace(/[^0-9+\-\s]/g, '').trim().slice(0, 20);
  const phone = rawPhone.length >= 8 ? rawPhone : '081200000000';
  const role = String(raw.role || 'Pengurus').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 80) || 'Pengurus';
  const name = String(raw.name || 'Pengurus RW 06').replace(/[\r\n\t<>]/g, ' ').trim().slice(0, 100) || 'Pengurus RW 06';
  const icon = String(raw.icon || 'award').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'award';
  const gradient = String(raw.gradient || 'from-orange-500 to-amber-500').replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 80) || 'from-orange-500 to-amber-500';
  const signature = typeof raw.signature === 'string' ? raw.signature.slice(0, 50000) : '';
  return { id, role, name, rt, phone, icon, gradient, signature };
}

function readPortalState(): PortalStoreState {
  try {
    if (!PORTAL_STATE_FILE.startsWith(DATA_DIR + path.sep)) {
      return structuredClone(INITIAL_PORTAL_STATE);
    }
    if (!fs.existsSync(PORTAL_STATE_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(PORTAL_STATE_FILE, JSON.stringify(INITIAL_PORTAL_STATE), { mode: 0o600 });
      return structuredClone(INITIAL_PORTAL_STATE);
    }
    const raw = fs.readFileSync(PORTAL_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalStoreState>;
    return {
      version: typeof parsed.version === 'number' && parsed.version >= 1 ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      youthMembers: Array.isArray(parsed.youthMembers) ? parsed.youthMembers : structuredClone(INITIAL_PORTAL_STATE.youthMembers),
      financeEntries: Array.isArray(parsed.financeEntries) ? parsed.financeEntries : structuredClone(INITIAL_PORTAL_STATE.financeEntries),
      events: Array.isArray(parsed.events) ? parsed.events : structuredClone(INITIAL_PORTAL_STATE.events),
      officers: Array.isArray(parsed.officers) ? parsed.officers : structuredClone(INITIAL_PORTAL_STATE.officers),
    };
  } catch {
    return structuredClone(INITIAL_PORTAL_STATE);
  }
}

function writePortalState(state: PortalStoreState): void {
  if (!PORTAL_STATE_FILE.startsWith(DATA_DIR + path.sep)) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `portal-state.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) return;
  fs.writeFileSync(tmpFile, JSON.stringify(state), { mode: 0o600 });
  fs.renameSync(tmpFile, PORTAL_STATE_FILE);
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function readClaimedAdmin(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: String(parsed.createdAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function hashPasswordScrypt(password: string, saltHex: string): Buffer {
  return crypto.scryptSync(password, saltHex, 64);
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');

    const bufA = Buffer.from(providedSig, 'utf8');
    const bufB = Buffer.from(expectedSig, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;

    if (!decoded || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    if (decoded.role !== 'admin' && decoded.role !== 'member') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || forwarded.includes('https');
}

function setSessionCookie(req: Request, res: Response, token: string, maxAgeMs: number): void {
  const maxAgeSec = Math.max(60, Math.floor(maxAgeMs / 1000));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function verifyOriginForCookieMutation(req: Request): boolean {
  if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    return Boolean(expectedHost) && originHost === expectedHost;
  } catch {
    return false;
  }
}

function authenticateRequest(req: Request, res: Response): SessionPayload | null {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const payload = verifyToken(bearer);
    if (!payload) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir.' });
      return null;
    }
    return payload;
  }

  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (!cookieToken) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return null;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD' && !verifyOriginForCookieMutation(req)) {
    res.status(403).json({ error: 'Permintaan lintas origin ditolak.' });
    return null;
  }

  const payload = verifyToken(cookieToken);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir.' });
    return null;
  }
  return payload;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  // Auth Status
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envConfigured = getEnvAdminPassword().length > 0;
    const adminClaimed = envConfigured || readClaimedAdmin() !== null;
    res.json({ envConfigured, adminClaimed });
  });

  // First-Run Admin Password Setup (locks automatically once claimed or env configured)
  app.post('/api/auth/admin/setup', (req: Request, res: Response) => {
    if (getEnvAdminPassword().length > 0) {
      res.status(409).json({
        error: 'Password admin sudah dikonfigurasi melalui pengaturan environment.',
      });
      return;
    }

    if (readClaimedAdmin() !== null) {
      res.status(409).json({
        error: 'Password admin sudah pernah dibuat. Silakan login menggunakan password admin.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password admin harus terdiri dari 6 sampai 128 karakter.',
      });
      return;
    }

    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      if (!ADMIN_AUTH_FILE.startsWith(DATA_DIR + path.sep)) {
        res.status(500).json({ error: 'Konfigurasi path tidak valid.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const derived = hashPasswordScrypt(password, salt).toString('hex');
      const record: StoredAdminCredential = {
        salt,
        hash: derived,
        createdAt: new Date().toISOString(),
      };

      fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record), { flag: 'wx', mode: 0o600 });

      const position = sanitizePosition(req.body?.position);
      const now = Date.now();
      const maxAgeMs = 1000 * 60 * 60 * 24 * 7; // 7 days
      const expiresAt = now + maxAgeMs;
      const token = signToken({ role: 'admin', position, iat: now, exp: expiresAt });

      setSessionCookie(req, res, token, maxAgeMs);
      res.status(201).json({ token, role: 'admin', position, expiresAt });
    } catch {
      res.status(409).json({
        error: 'Password admin sudah diklaim. Silakan masuk dengan password tersebut.',
      });
    }
  });

  // Admin & Officer Shared Account Login
  app.post('/api/auth/admin/login', (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ error: 'Masukkan password akun bersama yang valid.' });
      return;
    }

    const envPass = getEnvAdminPassword();
    let isValid = false;

    if (envPass.length > 0) {
      isValid = constantTimeCompareStrings(password, envPass);
    } else {
      const stored = readClaimedAdmin();
      if (!stored) {
        res.status(404).json({
          error: 'Password akun bersama belum diatur. Silakan buat terlebih dahulu.',
        });
        return;
      }
      const computed = hashPasswordScrypt(password, stored.salt);
      const saved = Buffer.from(stored.hash, 'hex');
      isValid = computed.length === saved.length && crypto.timingSafeEqual(computed, saved);
    }

    if (!isValid) {
      res.status(401).json({ error: 'Password akun bersama salah.' });
      return;
    }

    const position = sanitizePosition(req.body?.position);
    const now = Date.now();
    const maxAgeMs = 1000 * 60 * 60 * 24 * 7; // 7 days
    const expiresAt = now + maxAgeMs;
    const token = signToken({ role: 'admin', position, iat: now, exp: expiresAt });
    setSessionCookie(req, res, token, maxAgeMs);
    res.json({ token, role: 'admin', position, expiresAt });
  });

  // Member Access Login (Name + WhatsApp Number)
  app.post('/api/auth/member/login', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.replace(/[\r\n\t<>]/g, ' ').trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const phone = rawPhone.replace(/[^0-9+\-\s]/g, '');

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi (2–100 karakter).' });
      return;
    }
    if (phone.length < 8 || phone.length > 20) {
      res.status(400).json({ error: 'Nomor WhatsApp wajib diisi dengan benar (8–20 digit).' });
      return;
    }

    const now = Date.now();
    const maxAgeMs = 1000 * 60 * 60 * 24 * 14; // 14 days
    const expiresAt = now + maxAgeMs;
    const token = signToken({ role: 'member', name, phone, iat: now, exp: expiresAt });
    setSessionCookie(req, res, token, maxAgeMs);
    res.json({ token, role: 'member', name, phone, expiresAt });
  });

  // Logout (clears HttpOnly session cookie)
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Verify Current Bearer Token or HttpOnly Cookie (restores session across refresh)
  app.get('/api/auth/verify', (req: Request, res: Response) => {
    const bearer = extractBearerToken(req);
    const cookieToken = parseCookies(req)[SESSION_COOKIE_NAME];
    const token = bearer || cookieToken;
    if (!token) {
      res.status(401).json({ valid: false });
      return;
    }
    const payload = verifyToken(token);
    if (!payload) {
      clearSessionCookie(req, res);
      res.status(401).json({ valid: false });
      return;
    }
    res.json({
      valid: true,
      token: bearer ? undefined : token,
      role: payload.role,
      position: payload.position,
      name: payload.name,
      phone: payload.phone,
      expiresAt: payload.exp,
    });
  });

  // --- Shared Portal State & Sync Endpoints (Authenticated for ALL users: Admin & Member) ---
  app.get('/api/portal/state', (req: Request, res: Response) => {
    const session = authenticateRequest(req, res);
    if (!session) return;

    const state = readPortalState();
    const since = Number(req.query.since);
    if (Number.isFinite(since) && since === state.version) {
      res.json({ unchanged: true, version: state.version, updatedAt: state.updatedAt });
      return;
    }

    res.json({
      unchanged: false,
      version: state.version,
      updatedAt: state.updatedAt,
      youthMembers: state.youthMembers,
      financeEntries: state.financeEntries,
      events: state.events,
      officers: state.officers,
    });
  });

  app.post('/api/portal/mutate', (req: Request, res: Response) => {
    const session = authenticateRequest(req, res);
    if (!session) return;

    const rawList = Array.isArray(req.body?.mutations)
      ? req.body.mutations
      : req.body?.collectionName
        ? [req.body]
        : [];

    if (rawList.length === 0 || rawList.length > 50) {
      res.status(400).json({ error: 'Daftar mutasi tidak valid.' });
      return;
    }

    const state = readPortalState();
    let changed = false;

    for (const entry of rawList) {
      const col = entry?.collectionName as SyncCollection;
      const docId = entry?.docId;
      const action = entry?.action;
      const payload =
        entry?.payload && typeof entry.payload === 'object'
          ? (entry.payload as Record<string, unknown>)
          : undefined;

      if (!isValidDocId(docId)) {
        res.status(400).json({ error: 'ID dokumen tidak valid.' });
        return;
      }
      if (action !== 'upsert' && action !== 'delete') {
        res.status(400).json({ error: 'Aksi mutasi tidak valid.' });
        return;
      }
      if (
        col !== 'youthMembers' &&
        col !== 'financeEntries' &&
        col !== 'events' &&
        col !== 'officers'
      ) {
        res.status(400).json({ error: 'Koleksi tidak valid.' });
        return;
      }

      // Server-side RBAC: Members can ONLY register themselves or edit their own registration
      if (session.role === 'member') {
        if (col !== 'youthMembers' || action !== 'upsert' || !payload) {
          res.status(403).json({
            error: 'Akses anggota hanya diperbolehkan mendaftar atau mengubah data miliknya sendiri.',
          });
          return;
        }
        const existing = state.youthMembers.find((m) => m.id === docId);
        const sessionPhone = normalizePhoneDigits(session.phone || '');
        if (existing) {
          const ownerPhone =
            existing.registeredByPhone || normalizePhoneDigits(existing.phone || '');
          if (!sessionPhone || ownerPhone !== sessionPhone) {
            res.status(403).json({
              error: 'Akses anggota terbatas: tidak dapat mengubah data anggota lain.',
            });
            return;
          }
        }
        const sanitized = sanitizeMember(docId, payload, sessionPhone);
        if (existing) {
          state.youthMembers = state.youthMembers.map((m) => (m.id === docId ? sanitized : m));
        } else {
          state.youthMembers = [sanitized, ...state.youthMembers];
        }
        changed = true;
        continue;
      }

      // Admin / Shared Pengurus mutations
      if (col === 'youthMembers') {
        if (action === 'delete') {
          state.youthMembers = state.youthMembers.filter((m) => m.id !== docId);
          changed = true;
        } else if (payload) {
          const existing = state.youthMembers.find((m) => m.id === docId);
          const sanitized = sanitizeMember(docId, payload, existing?.registeredByPhone);
          state.youthMembers = existing
            ? state.youthMembers.map((m) => (m.id === docId ? sanitized : m))
            : [sanitized, ...state.youthMembers];
          changed = true;
        }
      } else if (col === 'financeEntries') {
        if (action === 'delete') {
          state.financeEntries = state.financeEntries.filter((f) => f.id !== docId);
          changed = true;
        } else if (payload) {
          const exists = state.financeEntries.some((f) => f.id === docId);
          const sanitized = sanitizeFinance(docId, payload);
          state.financeEntries = exists
            ? state.financeEntries.map((f) => (f.id === docId ? sanitized : f))
            : [sanitized, ...state.financeEntries];
          changed = true;
        }
      } else if (col === 'events') {
        if (action === 'delete') {
          state.events = state.events.filter((e) => e.id !== docId);
          changed = true;
        } else if (payload) {
          const exists = state.events.some((e) => e.id === docId);
          const sanitized = sanitizeEvent(docId, payload);
          state.events = exists
            ? state.events.map((e) => (e.id === docId ? sanitized : e))
            : [sanitized, ...state.events];
          changed = true;
        }
      } else if (col === 'officers') {
        if (action === 'delete') {
          state.officers = state.officers.filter((o) => o.id !== docId);
          changed = true;
        } else if (payload) {
          const exists = state.officers.some((o) => o.id === docId);
          const sanitized = sanitizeOfficer(docId, payload);
          state.officers = exists
            ? state.officers.map((o) => (o.id === docId ? sanitized : o))
            : [...state.officers, sanitized];
          changed = true;
        }
      }
    }

    if (changed) {
      state.version += 1;
      state.updatedAt = Date.now();
      writePortalState(state);
    }

    res.json({
      ok: true,
      version: state.version,
      updatedAt: state.updatedAt,
      youthMembers: state.youthMembers,
      financeEntries: state.financeEntries,
      events: state.events,
      officers: state.officers,
    });
  });

  // Admin-only Cloud Mirror: pushes authoritative Firestore snapshot to server shared state
  app.post('/api/portal/cloud-sync', (req: Request, res: Response) => {
    const session = authenticateRequest(req, res);
    if (!session) return;
    if (session.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin/Pengurus yang dapat menyelaraskan cloud.' });
      return;
    }

    const state = readPortalState();
    const incomingMembers = Array.isArray(req.body?.youthMembers) ? req.body.youthMembers : null;
    const incomingFinance = Array.isArray(req.body?.financeEntries) ? req.body.financeEntries : null;
    const incomingEvents = Array.isArray(req.body?.events) ? req.body.events : null;
    const incomingOfficers = Array.isArray(req.body?.officers) ? req.body.officers : null;

    if (incomingMembers) {
      state.youthMembers = incomingMembers
        .filter((m: unknown) => m && typeof m === 'object' && isValidDocId((m as { id?: unknown }).id))
        .slice(0, 500)
        .map((m: Record<string, unknown>) => sanitizeMember(String(m.id), m));
    }
    if (incomingFinance) {
      state.financeEntries = incomingFinance
        .filter((f: unknown) => f && typeof f === 'object' && isValidDocId((f as { id?: unknown }).id))
        .slice(0, 500)
        .map((f: Record<string, unknown>) => sanitizeFinance(String(f.id), f));
    }
    if (incomingEvents) {
      state.events = incomingEvents
        .filter((e: unknown) => e && typeof e === 'object' && isValidDocId((e as { id?: unknown }).id))
        .slice(0, 300)
        .map((e: Record<string, unknown>) => sanitizeEvent(String(e.id), e));
    }
    if (incomingOfficers) {
      state.officers = incomingOfficers
        .filter((o: unknown) => o && typeof o === 'object' && isValidDocId((o as { id?: unknown }).id))
        .slice(0, 100)
        .map((o: Record<string, unknown>) => sanitizeOfficer(String(o.id), o));
    }

    state.version += 1;
    state.updatedAt = Date.now();
    writePortalState(state);

    res.json({
      ok: true,
      version: state.version,
      updatedAt: state.updatedAt,
    });
  });

  // Download clean static web package (.zip) for free static hosting (Netlify Drop, Cloudflare Pages, Firebase Hosting)
  app.get('/api/download/web-zip', (_req: Request, res: Response) => {
    const bundleDir = path.resolve(import.meta.dirname, 'web-bundle');
    const zipPath = path.resolve(bundleDir, 'big-family-cimangir-06-web.zip');
    if (!zipPath.startsWith(bundleDir + path.sep) || !fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Paket ZIP versi web belum tersedia. Silakan jalankan build terlebih dahulu.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="big-family-cimangir-06-web.zip"');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(zipPath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname, 'dist');
    app.use('/api', (_req: Request, res: Response) => {
      res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
    });
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
