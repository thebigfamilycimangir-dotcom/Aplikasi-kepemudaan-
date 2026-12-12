export type TabId = 'dashboard' | 'members' | 'finance' | 'events' | 'structure';

export type AccessRole = 'admin' | 'member';

export interface AccessSession {
  role: AccessRole;
  token: string;
  position?: string;
  name?: string;
  phone?: string;
  expiresAt?: number;
  offlineFallback?: boolean;
}

export type RTCode = 'RT 01' | 'RT 02' | 'RT 03';
export type Gender = 'Laki-laki' | 'Perempuan';
export type JobType = 'Pelajar' | 'Mahasiswa' | 'Bekerja' | 'Wirausaha' | 'Belum Bekerja';
export type MemberStatus = 'Aktif' | 'Pasif';

export interface YouthMember {
  id: string;
  name: string;
  rt: RTCode;
  gender: Gender;
  dob: string; // YYYY-MM-DD
  job: JobType;
  phone: string;
  status: MemberStatus;
  registeredByPhone?: string;
}

export type FinanceType = 'Pemasukan' | 'Pengeluaran';

export interface FinanceEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: FinanceType;
  amount: number;
  desc: string;
  pic: string;
}

export type EventCategory =
  | 'Sosial & Lingkungan'
  | 'Olahraga'
  | 'Rapat Koordinasi'
  | 'Keagamaan'
  | 'Kreativitas';

export type EventStatus = 'Mendatang' | 'Berlangsung' | 'Selesai';

export interface EventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: EventCategory;
  location: string;
  status: EventStatus;
  desc: string;
  participants: number;
}

export type InventoryCategory = 'Elektronik' | 'Olahraga' | 'Perlengkapan Acara' | 'Kebersihan';
export type InventoryCondition = 'Baik' | 'Perlu Perbaikan' | 'Rusak';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  qty: number;
  condition: InventoryCondition;
  location: string;
}

export type OfficerRT = 'RT 01 / RW 06' | 'RT 02 / RW 06' | 'RT 03 / RW 06';

export interface Officer {
  id: string;
  role: string;
  name: string;
  rt: OfficerRT;
  phone: string;
  icon: string;
  gradient: string;
  signature: string;
}

export type CollectionName =
  | 'youthMembers'
  | 'financeEntries'
  | 'events'
  | 'inventoryItems'
  | 'officers';

export interface SyncOutboxItem {
  queueId: string;
  collectionName: CollectionName;
  docId: string;
  action: 'upsert' | 'delete';
  payload?: Record<string, unknown>;
  timestamp: number;
  retryCount: number;
  lastError?: string;
}

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: number | null;
  syncError: string | null;
}
