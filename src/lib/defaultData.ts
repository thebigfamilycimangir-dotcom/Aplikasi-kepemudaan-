import type {
  EventItem,
  FinanceEntry,
  InventoryItem,
  Officer,
  YouthMember,
} from '../types/portal';

export const OFFICIAL_ADMIN_EMAIL = 'thebigfamilycimangir@gmail.com';
export const OFFICIAL_WORKSPACE_ID = 'rw06-cimangir';

export const DEFAULT_MEMBERS: YouthMember[] = [
  { id: '101', name: 'Rian Pratama', rt: 'RT 01', gender: 'Laki-laki', dob: '1999-05-14', job: 'Bekerja', phone: '085712345678', status: 'Aktif' },
  { id: '102', name: 'Bagas Aditya', rt: 'RT 02', gender: 'Laki-laki', dob: '2001-04-12', job: 'Wirausaha', phone: '081298765432', status: 'Aktif' },
  { id: '103', name: 'Siti Nurhaliza', rt: 'RT 03', gender: 'Perempuan', dob: '2003-08-23', job: 'Mahasiswa', phone: '081311223344', status: 'Aktif' },
  { id: '104', name: 'Dhea Ananda', rt: 'RT 01', gender: 'Perempuan', dob: '2008-02-18', job: 'Pelajar', phone: '087890123456', status: 'Aktif' },
  { id: '105', name: 'Fikri Haikal', rt: 'RT 02', gender: 'Laki-laki', dob: '1998-06-30', job: 'Bekerja', phone: '081233445566', status: 'Aktif' },
  { id: '106', name: 'Anisa Rahma', rt: 'RT 01', gender: 'Perempuan', dob: '2002-12-14', job: 'Mahasiswa', phone: '089677889900', status: 'Aktif' },
  { id: '107', name: 'Dimas Saputra', rt: 'RT 03', gender: 'Laki-laki', dob: '2006-09-09', job: 'Pelajar', phone: '085699887766', status: 'Pasif' },
  { id: '108', name: 'Nabila Putri', rt: 'RT 02', gender: 'Perempuan', dob: '2004-11-21', job: 'Mahasiswa', phone: '081355443322', status: 'Aktif' },
];

export const DEFAULT_EVENTS: EventItem[] = [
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
];

export const DEFAULT_INVENTORY: InventoryItem[] = [
  { id: '301', name: 'Sound System Portable Wireless', category: 'Elektronik', qty: 2, condition: 'Baik', location: 'Sekretariat RW 06' },
  { id: '302', name: 'Tenda Lipat Kegiatan (3x3m)', category: 'Perlengkapan Acara', qty: 3, condition: 'Baik', location: 'Gudang RW 06 Cimangir' },
  { id: '303', name: 'Bola Futsal & Net Voli', category: 'Olahraga', qty: 5, condition: 'Baik', location: 'Sekretariat RW 06' },
  { id: '304', name: 'Peralatan Kerja Bakti (Cangkul & Sapu)', category: 'Kebersihan', qty: 8, condition: 'Baik', location: 'Pos Ronda RT 02 / RW 06' },
];

export const DEFAULT_FINANCE: FinanceEntry[] = [
  { id: '401', date: '2026-12-01', type: 'Pemasukan', amount: 1250000, desc: 'Saldo Awal Kas The Big Family Cimangir 06', pic: 'Siti Nurhaliza (Bendahara)' },
  { id: '402', date: '2026-12-05', type: 'Pemasukan', amount: 450000, desc: 'Iuran Wajib Pemuda RT 01 – RT 03 Bulan Desember', pic: 'Bagas Aditya' },
  { id: '403', date: '2026-12-08', type: 'Pengeluaran', amount: 220000, desc: 'Pembelian Bola Futsal & Perlengkapan Latihan', pic: 'Fikri Haikal' },
  { id: '404', date: '2026-12-10', type: 'Pengeluaran', amount: 130000, desc: 'Konsumsi Rapat Koordinasi Pengurus RW 06', pic: 'Anisa Rahma' },
];

export const DEFAULT_OFFICERS: Officer[] = [
  { id: '501', role: 'Ketua Umum', name: 'Rian Pratama', rt: 'RT 01 / RW 06', phone: '085712345678', icon: 'crown', gradient: 'from-orange-500 to-amber-500', signature: '' },
  { id: '502', role: 'Wakil Ketua', name: 'Bagas Aditya', rt: 'RT 02 / RW 06', phone: '081298765432', icon: 'shield-check', gradient: 'from-blue-600 to-indigo-600', signature: '' },
  { id: '503', role: 'Sekretaris', name: 'Anisa Rahma', rt: 'RT 01 / RW 06', phone: '089677889900', icon: 'file-text', gradient: 'from-emerald-500 to-teal-600', signature: '' },
  { id: '504', role: 'Bendahara', name: 'Siti Nurhaliza', rt: 'RT 03 / RW 06', phone: '081311223344', icon: 'wallet', gradient: 'from-purple-500 to-pink-600', signature: '' },
  { id: '505', role: 'Koord. Olahraga & Seni', name: 'Fikri Haikal', rt: 'RT 02 / RW 06', phone: '081233445566', icon: 'trophy', gradient: 'from-rose-500 to-red-600', signature: '' },
  { id: '506', role: 'Koord. Humas & Sosmed', name: 'Dhea Ananda', rt: 'RT 03 / RW 06', phone: '087890123456', icon: 'megaphone', gradient: 'from-cyan-500 to-blue-600', signature: '' },
];

export function calculateExactAge(dobString: string): number {
  if (!dobString) return -1;
  const today = new Date();
  const birthDate = new Date(dobString);
  if (Number.isNaN(birthDate.getTime())) return -1;
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function isEligibleYouth(member: YouthMember): boolean {
  const validRt = member.rt === 'RT 01' || member.rt === 'RT 02' || member.rt === 'RT 03';
  return Boolean(member.name?.trim()) && validRt;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatWaNumber(phone: string): string {
  let clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return clean;
}
