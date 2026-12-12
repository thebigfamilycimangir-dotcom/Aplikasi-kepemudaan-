import React, { useMemo, useState } from 'react';
import { Briefcase, Download, Eye, EyeOff, Lock, LogIn, Phone, ShieldCheck, User, Users } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

interface AccessGateProps {
  showInstall?: boolean;
  onInstallClick?: () => void;
}

const DEFAULT_POSITION_CHOICES = [
  'Admin & Pengurus',
  'Ketua Umum',
  'Wakil Ketua',
  'Sekretaris',
  'Bendahara',
  'Koord. Olahraga & Seni',
  'Koord. Humas & Sosmed',
  'Jabatan Pengurus Lainnya',
];

export function AccessGate({ showInstall = false, onInstallClick }: AccessGateProps) {
  const {
    authServerStatus,
    officers,
    setupAdminPassword,
    loginAdmin,
    loginAdminWithGoogle,
    loginMember,
    syncState,
  } = usePortal();

  const [mode, setMode] = useState<'member' | 'admin'>('member');

  // Member fields
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');

  // Shared Admin & Officer account fields
  const [selectedPosition, setSelectedPosition] = useState('Admin & Pengurus');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const positionOptions = useMemo(() => {
    const merged = new Set<string>(['Admin & Pengurus']);
    officers.forEach((off) => {
      const roleName = off.role?.trim();
      if (roleName) merged.add(roleName);
    });
    DEFAULT_POSITION_CHOICES.forEach((item) => merged.add(item));
    return Array.from(merged);
  }, [officers]);

  const needsFirstAdminSetup =
    !authServerStatus.loading &&
    !authServerStatus.envConfigured &&
    !authServerStatus.adminClaimed;

  const handleMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const res = await loginMember(memberName, memberPhone);
    setSubmitting(false);
    if (!res.ok) setErrorMsg(res.error || 'Gagal masuk sebagai anggota.');
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (needsFirstAdminSetup) {
      if (adminPassword.length < 6) {
        setErrorMsg('Password akun bersama minimal 6 karakter.');
        return;
      }
      if (adminPassword !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
      setSubmitting(true);
      const res = await setupAdminPassword(adminPassword, selectedPosition);
      setSubmitting(false);
      if (!res.ok) setErrorMsg(res.error || 'Gagal membuat password akun bersama.');
      return;
    }

    setSubmitting(true);
    const res = await loginAdmin(adminPassword, selectedPosition);
    setSubmitting(false);
    if (!res.ok) setErrorMsg(res.error || 'Password akun bersama salah.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-gradient-to-br from-sky-50 via-white to-orange-50 border-b border-slate-200 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="Logo The Big Family Cimangir 06"
                className="w-14 h-14 rounded-xl object-cover bg-black shrink-0 border border-slate-200 shadow-sm"
              />
              <div>
                <h1 className="font-extrabold text-base text-slate-900 tracking-tight">
                  THE BIG FAMILY CIMANGIR 06
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  RW 06 · Kp. Cimangir, Dusun II, Desa Gunungsindur
                </p>
              </div>
            </div>
            {showInstall && onInstallClick && (
              <button
                type="button"
                onClick={onInstallClick}
                className="min-h-[36px] px-2.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Web</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('member');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'member'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Akses Anggota</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setErrorMsg(null);
              }}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin & Pengurus</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {mode === 'member' ? (
            <form onSubmit={handleMemberSubmit} className="space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Masukkan nama lengkap dan nomor WhatsApp Anda. Akses anggota bersifat{' '}
                <strong>lihat saja</strong> dan dapat mengisi formulir{' '}
                <strong>Daftar Anggota Kepemudaan</strong>.
              </p>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Contoh: Ahmad Fauzi"
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nomor WhatsApp *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    minLength={8}
                    maxLength={20}
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 border border-slate-300 rounded-xl text-sm font-mono-num focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 px-4 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                {submitting ? 'Memproses...' : 'Masuk Sebagai Anggota'}
              </button>
            </form>
          ) : authServerStatus.staticMode ? (
            <div className="space-y-4 text-xs">
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-900 leading-relaxed">
                <strong>Mode Web Statis:</strong> Masuk ke akun bersama Admin &amp; Pengurus
                menggunakan akun Google resmi pengurus (Firebase Cloud).
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jabatan yang Sedang Mengakses
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <select
                    value={selectedPosition}
                    onChange={(e) => setSelectedPosition(e.target.value)}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-sky-500"
                  >
                    {positionOptions.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !syncState.isOnline}
                onClick={async () => {
                  setErrorMsg(null);
                  setSubmitting(true);
                  const res = await loginAdminWithGoogle(selectedPosition);
                  setSubmitting(false);
                  if (!res.ok) setErrorMsg(res.error || 'Gagal masuk dengan Google.');
                }}
                className="w-full min-h-[44px] py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {submitting ? 'Memverifikasi...' : 'Masuk Akun Bersama via Google'}
                </span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4 text-xs">
              {needsFirstAdminSetup ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 leading-relaxed">
                  <strong>Pengaturan Awal Akun Bersama:</strong> Buat satu password bersama untuk
                  Admin serta seluruh jabatan pengurus lainnya (Ketua, Wakil, Sekretaris,
                  Bendahara, Koordinator).
                </div>
              ) : (
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-sky-900 leading-relaxed">
                  <strong>Satu Akun Bersama:</strong> Admin maupun seluruh jabatan pengurus lainnya
                  (Ketua Umum, Wakil, Sekretaris, Bendahara, Koordinator) masuk menggunakan{' '}
                  <strong>satu akun dan password bersama</strong> yang sama.
                </div>
              )}

              {!syncState.isOnline && (
                <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl text-slate-700">
                  Koneksi internet sedang offline. Verifikasi password akun bersama membutuhkan
                  koneksi ke server.
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jabatan yang Sedang Mengakses
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <select
                    value={selectedPosition}
                    onChange={(e) => setSelectedPosition(e.target.value)}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-sky-500"
                  >
                    {positionOptions.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Semua jabatan di atas memakai akun bersama &amp; hak kelola portal yang sama.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {needsFirstAdminSetup
                    ? 'Buat Password Akun Bersama (Min. 6 Karakter) *'
                    : 'Password Akun Bersama *'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={needsFirstAdminSetup ? 6 : 1}
                    maxLength={128}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Masukkan password akun bersama"
                    className="w-full min-h-[42px] pl-10 pr-10 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-2.5 top-2 p-1.5 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsFirstAdminSetup && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ulangi Password Akun Bersama *
                  </label>
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password akun bersama"
                    className="w-full min-h-[42px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !syncState.isOnline}
                className="w-full min-h-[44px] py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                {submitting
                  ? 'Memverifikasi...'
                  : needsFirstAdminSetup
                    ? 'Simpan Password & Masuk Akun Bersama'
                    : 'Masuk Akun Bersama'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
