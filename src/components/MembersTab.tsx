import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  calculateExactAge,
  formatWaNumber,
  isEligibleYouth,
} from '../lib/defaultData';
import type { Gender, JobType, MemberStatus, RTCode, YouthMember } from '../types/portal';
import { ConfirmDialog } from './ConfirmDialog';

interface MembersTabProps {
  externalOpenCreate: boolean;
  onConsumeExternalCreate: () => void;
  onOpenDirectoryPoster: () => void;
}

export function MembersTab({
  externalOpenCreate,
  onConsumeExternalCreate,
  onOpenDirectoryPoster,
}: MembersTabProps) {
  const {
    isAdmin,
    isMember,
    accessSession,
    ownRegisteredIds,
    members,
    saveMember,
    deleteMember,
    showToast,
  } = usePortal();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterRt, setFilterRt] = useState<string>('');
  const [filterGender, setFilterGender] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<YouthMember | null>(null);
  const [name, setName] = useState('');
  const [rt, setRt] = useState<RTCode>('RT 01');
  const [gender, setGender] = useState<Gender>('Laki-laki');
  const [dob, setDob] = useState('');
  const [job, setJob] = useState<JobType>('Pelajar');
  const [status, setStatus] = useState<MemberStatus>('Aktif');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (externalOpenCreate) {
      onConsumeExternalCreate();
      setEditingId(null);
      setName(isMember && accessSession?.name ? accessSession.name : '');
      setRt('RT 01');
      setGender('Laki-laki');
      setDob('');
      setJob('Pelajar');
      setStatus('Aktif');
      setPhone(isMember && accessSession?.phone ? accessSession.phone : '');
      setModalOpen(true);
    }
  }, [accessSession, externalOpenCreate, isMember, onConsumeExternalCreate]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (!isEligibleYouth(m)) return false;
      const matchQ = !q || m.name.toLowerCase().includes(q) || m.job.toLowerCase().includes(q);
      const matchRt = !filterRt || m.rt === filterRt;
      const matchGender = !filterGender || m.gender === filterGender;
      const matchStatus = !filterStatus || m.status === filterStatus;
      return matchQ && matchRt && matchGender && matchStatus;
    });
  }, [filterGender, filterRt, filterStatus, members, searchQuery]);

  const openCreate = () => {
    setEditingId(null);
    setName(isMember && accessSession?.name ? accessSession.name : '');
    setRt('RT 01');
    setGender('Laki-laki');
    setDob('');
    setJob('Pelajar');
    setStatus('Aktif');
    setPhone(isMember && accessSession?.phone ? accessSession.phone : '');
    setModalOpen(true);
  };

  const sessionPhone = formatWaNumber(accessSession?.phone || '');
  const isOwnMemberRecord = (m: YouthMember) =>
    ownRegisteredIds.includes(m.id) ||
    Boolean(
      isMember &&
        sessionPhone &&
        formatWaNumber(m.registeredByPhone || m.phone) === sessionPhone
    );

  const openEdit = (m: YouthMember) => {
    if (!isAdmin && !isOwnMemberRecord(m)) return;
    setEditingId(m.id);
    setName(m.name);
    setRt(m.rt);
    setGender(m.gender);
    setDob(m.dob);
    setJob(m.job);
    setStatus(m.status);
    setPhone(m.phone);
    setModalOpen(true);
  };

  const liveAge = dob ? calculateExactAge(dob) : null;
  const dobInvalid = liveAge !== null && liveAge < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dob || dobInvalid) return;
    await saveMember({
      id: editingId ?? undefined,
      name: name.trim(),
      rt,
      gender,
      dob,
      job,
      status,
      phone: phone.trim(),
    });
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const eligible = members.filter(isEligibleYouth);
    let csv =
      'Nama Lengkap,Wilayah RT,Jenis Kelamin,Tanggal Lahir,Usia (Tahun),Status/Kesibukan,No WhatsApp,Keaktifan\n';
    eligible.forEach((m) => {
      csv += `"${m.name}","${m.rt} / RW 06","${m.gender}","${m.dob}",${calculateExactAge(
        m.dob
      )},"${m.job}","${m.phone}","${m.status}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Data-Pemuda-TBF-Cimangir-06-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV data pemuda berhasil diunduh');
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900">
            Direktori Pemuda RW 06
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Warga RW 06 · Kp. Cimangir, Dusun II, Desa Gunungsindur (RT 01 – RT 03)
            {!isAdmin && ' · Mode Anggota: lihat direktori & daftar sebagai anggota kepemudaan'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Ekspor CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDirectoryPoster}
            className="min-h-[40px] px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4 text-orange-600" />
            <span>Kartu PNG WA</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isAdmin ? 'Tambah Pemuda' : 'Daftar Anggota Kepemudaan'}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau kesibukan..."
            className="w-full min-h-[40px] pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <select
          value={filterRt}
          onChange={(e) => setFilterRt(e.target.value)}
          className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm font-medium focus:outline-none"
        >
          <option value="">Semua RT (RW 06 Cimangir)</option>
          <option value="RT 01">RT 01 / RW 06</option>
          <option value="RT 02">RT 02 / RW 06</option>
          <option value="RT 03">RT 03 / RW 06</option>
        </select>
        <select
          value={filterGender}
          onChange={(e) => setFilterGender(e.target.value)}
          className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm font-medium focus:outline-none"
        >
          <option value="">Semua Jenis Kelamin</option>
          <option value="Laki-laki">Laki-laki</option>
          <option value="Perempuan">Perempuan</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm font-medium focus:outline-none"
        >
          <option value="">Semua Status Keaktifan</option>
          <option value="Aktif">Aktif</option>
          <option value="Pasif">Pasif</option>
        </select>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filteredMembers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            Tidak ada data anggota RW 06 yang sesuai filter.
          </div>
        ) : (
          filteredMembers.map((m) => {
            const age = calculateExactAge(m.dob);
            const canEditRow = isAdmin || isOwnMemberRecord(m);
            const waUrl = `https://wa.me/${formatWaNumber(m.phone)}?text=${encodeURIComponent(
              `Halo ${m.name}, salam pemuda The Big Family Cimangir 06!`
            )}`;
            return (
              <div
                key={m.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3"
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{m.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                      {m.rt} · {m.gender} · {age} Thn
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      m.status === 'Aktif' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                  <span className="text-xs text-slate-600 font-medium">{m.job}</span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WA</span>
                    </a>
                    {canEditRow && (
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label={`Edit ${m.name}`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-100 text-slate-700 rounded-xl"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(m)}
                        aria-label={`Hapus ${m.name}`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-100 text-rose-600 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-4">Nama Lengkap</th>
                <th className="py-3.5 px-4">Wilayah</th>
                <th className="py-3.5 px-4">Gender</th>
                <th className="py-3.5 px-4">Usia & Tgl Lahir</th>
                <th className="py-3.5 px-4">Kesibukan</th>
                <th className="py-3.5 px-4">Keaktifan</th>
                <th className="py-3.5 px-4 text-right">{isAdmin ? 'Aksi' : 'Kontak'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Tidak ada data anggota RW 06 yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => {
                  const age = calculateExactAge(m.dob);
                  const canEditRow = isAdmin || isOwnMemberRecord(m);
                  const waUrl = `https://wa.me/${formatWaNumber(m.phone)}?text=${encodeURIComponent(
                    `Halo ${m.name}, salam pemuda The Big Family Cimangir 06!`
                  )}`;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">{m.name}</td>
                      <td className="py-3 px-4 text-slate-700 font-mono-num">{m.rt} / RW 06</td>
                      <td className="py-3 px-4 text-slate-600">{m.gender}</td>
                      <td className="py-3 px-4 font-mono-num">
                        <span className="font-semibold text-slate-900">{age} Thn</span>
                        <span className="text-slate-400"> · {m.dob}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{m.job}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            m.status === 'Aktif' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Chat WhatsApp"
                            className="p-2 hover:bg-emerald-50 text-emerald-700 rounded-lg"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          {canEditRow && (
                            <button
                              type="button"
                              onClick={() => openEdit(m)}
                              title="Edit Data"
                              className="p-2 hover:bg-slate-100 text-slate-700 rounded-lg"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setPendingDelete(m)}
                              title="Hapus Data"
                              className="p-2 hover:bg-rose-50 text-rose-600 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 text-xs text-slate-500 flex justify-between items-center">
        <span className="font-mono-num">
          Menampilkan {filteredMembers.length} anggota RW 06
        </span>
        <span>The Big Family Cimangir 06</span>
      </div>

      {/* Add / Edit Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-xl overflow-hidden my-6">
            <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingId
                  ? 'Edit Data Pemuda RW 06'
                  : isAdmin
                    ? 'Tambah Data Pemuda RW 06'
                    : 'Daftar Anggota Kepemudaan RW 06'}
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
                <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzi"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Wilayah RT *</label>
                  <select
                    value={rt}
                    onChange={(e) => setRt(e.target.value as RTCode)}
                    className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="RT 01">RT 01 / RW 06</option>
                    <option value="RT 02">RT 02 / RW 06</option>
                    <option value="RT 03">RT 03 / RW 06</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Kelamin *</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-semibold text-slate-700">Tanggal Lahir *</label>
                  {liveAge !== null && liveAge >= 0 && (
                    <span className="font-bold font-mono-num text-emerald-700">
                      Usia: {liveAge} Tahun
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  required
                  max={new Date().toISOString().slice(0, 10)}
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
                {dobInvalid && (
                  <div className="mt-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-medium flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Tanggal lahir tidak boleh melebihi tanggal hari ini.</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kesibukan *</label>
                  <select
                    value={job}
                    onChange={(e) => setJob(e.target.value as JobType)}
                    className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Pelajar">Pelajar</option>
                    <option value="Mahasiswa">Mahasiswa</option>
                    <option value="Bekerja">Bekerja</option>
                    <option value="Wirausaha">Wirausaha</option>
                    <option value="Belum Bekerja">Belum Bekerja</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Keaktifan *</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MemberStatus)}
                    className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pasif">Pasif</option>
                  </select>
                </div>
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
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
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
                  disabled={dobInvalid}
                  className="min-h-[40px] px-5 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-xl font-semibold"
                >
                  Simpan Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Data Pemuda"
        description={`Yakin ingin menghapus data "${pendingDelete?.name || ''}" dari direktori kepemudaan RW 06?`}
        confirmLabel="Ya, Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteMember(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
