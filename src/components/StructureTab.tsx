import React, { useState } from 'react';
import {
  Award,
  Crown,
  FileText,
  Megaphone,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Trash2,
  Trophy,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatWaNumber } from '../lib/defaultData';
import type { Officer, OfficerRT } from '../types/portal';
import { ConfirmDialog } from './ConfirmDialog';
import { SyncStatusBar } from './SyncStatusBar';

const ICON_OPTIONS = [
  { value: 'crown', label: 'Mahkota (Ketua)' },
  { value: 'shield-check', label: 'Perisai (Wakil)' },
  { value: 'file-text', label: 'Dokumen (Sekretaris)' },
  { value: 'wallet', label: 'Dompet (Bendahara)' },
  { value: 'trophy', label: 'Piala (Olahraga/Seni)' },
  { value: 'megaphone', label: 'Megafon (Humas)' },
  { value: 'award', label: 'Penghargaan (Umum)' },
];

const GRADIENT_OPTIONS = [
  { value: 'from-orange-500 to-amber-500', label: 'Oranye Emas' },
  { value: 'from-blue-600 to-indigo-600', label: 'Biru Indigo' },
  { value: 'from-emerald-500 to-teal-600', label: 'Hijau Zamrud' },
  { value: 'from-purple-500 to-pink-600', label: 'Ungu Magenta' },
  { value: 'from-rose-500 to-red-600', label: 'Merah Marun' },
  { value: 'from-cyan-500 to-blue-600', label: 'Biru Langit' },
];

function OfficerIcon({ name }: { name: string }) {
  switch (name) {
    case 'crown':
      return <Crown className="w-6 h-6" />;
    case 'shield-check':
      return <ShieldCheck className="w-6 h-6" />;
    case 'file-text':
      return <FileText className="w-6 h-6" />;
    case 'wallet':
      return <Wallet className="w-6 h-6" />;
    case 'trophy':
      return <Trophy className="w-6 h-6" />;
    case 'megaphone':
      return <Megaphone className="w-6 h-6" />;
    default:
      return <Award className="w-6 h-6" />;
  }
}

export function StructureTab() {
  const { isAdmin, officers, saveOfficer, deleteOfficer } = usePortal();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOfficer, setEditingOfficer] = useState<Officer | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Officer | null>(null);
  const [role, setRole] = useState('');
  const [name, setName] = useState('');
  const [rt, setRt] = useState<OfficerRT>('RT 01 / RW 06');
  const [phone, setPhone] = useState('');
  const [icon, setIcon] = useState('award');
  const [gradient, setGradient] = useState('from-orange-500 to-amber-500');

  const openCreate = () => {
    if (!isAdmin) return;
    setEditingOfficer(null);
    setRole('');
    setName('');
    setRt('RT 01 / RW 06');
    setPhone('');
    setIcon('award');
    setGradient('from-orange-500 to-amber-500');
    setModalOpen(true);
  };

  const openEdit = (officer: Officer) => {
    if (!isAdmin) return;
    setEditingOfficer(officer);
    setRole(officer.role);
    setName(officer.name);
    setRt(officer.rt);
    setPhone(officer.phone);
    setIcon(officer.icon || 'award');
    setGradient(officer.gradient || 'from-orange-500 to-amber-500');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    await saveOfficer({
      id: editingOfficer?.id,
      role: role.trim(),
      name: name.trim(),
      rt,
      phone: phone.trim(),
      icon,
      gradient,
      signature: editingOfficer?.signature || '',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900">
            Struktur Pengurus Inti
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            RW 06, Kp. Cimangir, Dusun II, Desa Gunungsindur
            {isAdmin ? ' · Kelola jabatan dan kontak pengurus RW 06' : ' · Mode lihat saja'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah Pengurus</span>
          </button>
        )}
      </div>

      <SyncStatusBar />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {officers.map((st) => {
          const waUrl = `https://wa.me/${formatWaNumber(st.phone)}?text=${encodeURIComponent(
            `Halo Kak ${st.name} (${st.role} The Big Family Cimangir 06), izin koordinasi.`
          )}`;
          return (
            <div
              key={st.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center text-center relative"
            >
              {isAdmin && (
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(st)}
                    aria-label={`Edit ${st.name}`}
                    className="p-2 hover:bg-slate-100 text-slate-600 rounded-lg"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(st)}
                    aria-label={`Hapus ${st.name}`}
                    className="p-2 hover:bg-rose-50 text-rose-600 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div
                className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${
                  st.gradient || 'from-orange-500 to-amber-500'
                } flex items-center justify-center text-white mb-3 mt-1`}
              >
                <OfficerIcon name={st.icon} />
              </div>

              <p className="text-xs font-bold text-orange-700">{st.role}</p>
              <h4 className="font-bold text-slate-900 text-base mt-0.5">{st.name}</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {st.rt} · Kp. Cimangir
              </p>

              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 w-full min-h-[40px] py-2 px-4 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Hubungi WhatsApp</span>
              </a>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Officer Modal */}
      {isAdmin && modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden my-6">
            <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingOfficer ? 'Edit Struktur Pengurus' : 'Tambah Pengurus Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jabatan *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Contoh: Ketua Umum / Sekretaris"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Pengurus *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Rian Pratama"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Wilayah RT *</label>
                  <select
                    value={rt}
                    onChange={(e) => setRt(e.target.value as OfficerRT)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="RT 01 / RW 06">RT 01 / RW 06</option>
                    <option value="RT 02 / RW 06">RT 02 / RW 06</option>
                    <option value="RT 03 / RW 06">RT 03 / RW 06</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">No. WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    minLength={8}
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ikon Jabatan</label>
                  <select
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warna Kartu</label>
                  <select
                    value={gradient}
                    onChange={(e) => setGradient(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    {GRADIENT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 border border-slate-300 text-slate-700 rounded-xl font-semibold hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold"
                >
                  Simpan Pengurus
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Pengurus"
        description={`Yakin ingin menghapus "${pendingDelete?.name || ''}" (${pendingDelete?.role || ''}) dari struktur pengurus?`}
        confirmLabel="Ya, Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteOfficer(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
