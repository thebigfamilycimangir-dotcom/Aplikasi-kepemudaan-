import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CalendarPlus, MapPin, Pencil, Share2, Trash2, Users, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { EventCategory, EventItem, EventStatus } from '../types/portal';
import { ConfirmDialog } from './ConfirmDialog';

interface EventsTabProps {
  externalOpenCreate?: boolean;
  onConsumeExternalCreate?: () => void;
  onOpenEventPoster: (ev: EventItem) => void;
}

export function EventsTab({
  externalOpenCreate = false,
  onConsumeExternalCreate,
  onOpenEventPoster,
}: EventsTabProps) {
  const { isAdmin, events, saveEvent, deleteEvent } = usePortal();

  const [filterStatus, setFilterStatus] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<EventItem | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<EventCategory>('Sosial & Lingkungan');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<EventStatus>('Mendatang');
  const [desc, setDesc] = useState('');
  const [participants, setParticipants] = useState(1);

  useEffect(() => {
    if (externalOpenCreate && isAdmin) {
      onConsumeExternalCreate?.();
      setEditingId(null);
      setTitle('');
      setDate(new Date().toISOString().slice(0, 10));
      setCategory('Sosial & Lingkungan');
      setLocation('Balai RW 06 Kp. Cimangir');
      setStatus('Mendatang');
      setDesc('');
      setParticipants(1);
      setModalOpen(true);
    } else if (externalOpenCreate) {
      onConsumeExternalCreate?.();
    }
  }, [externalOpenCreate, isAdmin, onConsumeExternalCreate]);

  const filteredEvents = useMemo(() => {
    const rank: Record<EventStatus, number> = {
      Berlangsung: 0,
      Mendatang: 1,
      Selesai: 2,
    };
    return [...events]
      .filter((ev) => !filterStatus || ev.status === filterStatus)
      .sort((a, b) => {
        const diff = rank[a.status] - rank[b.status];
        if (diff !== 0) return diff;
        return a.date.localeCompare(b.date);
      });
  }, [events, filterStatus]);

  const openCreate = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setTitle('');
    setDate(new Date().toISOString().slice(0, 10));
    setCategory('Sosial & Lingkungan');
    setLocation('Balai RW 06 Kp. Cimangir');
    setStatus('Mendatang');
    setDesc('');
    setParticipants(1);
    setModalOpen(true);
  };

  const openEdit = (ev: EventItem) => {
    if (!isAdmin) return;
    setEditingId(ev.id);
    setTitle(ev.title);
    setDate(ev.date);
    setCategory(ev.category);
    setLocation(ev.location);
    setStatus(ev.status);
    setDesc(ev.desc || '');
    setParticipants(ev.participants || 0);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    await saveEvent({
      id: editingId ?? undefined,
      title: title.trim(),
      date,
      category,
      location: location.trim(),
      status,
      desc: desc.trim(),
      participants: Math.max(0, Number(participants) || 0),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900">
            Kegiatan & Agenda Pemuda
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Program kerja RW 06 Kp. Cimangir · Bagikan undangan langsung dalam bentuk Poster PNG
            {!isAdmin && ' · Mode lihat saja'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter status agenda"
            className="min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="Berlangsung">Berlangsung</option>
            <option value="Mendatang">Mendatang</option>
            <option value="Selesai">Selesai</option>
          </select>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Buat Agenda</span>
            </button>
          )}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Belum ada agenda kegiatan RW 06 yang sesuai filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents.map((ev) => {
            const formattedDate = new Date(ev.date).toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            });

            return (
              <div
                key={ev.id}
                className="bg-white rounded-2xl border border-slate-200 flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-orange-700">{ev.category}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        ev.status === 'Mendatang'
                          ? 'text-blue-700'
                          : ev.status === 'Berlangsung'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {ev.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base leading-snug">{ev.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ev.desc || '-'}</p>

                  <div className="pt-2 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-orange-600 shrink-0" />
                      <span>{formattedDate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
                      <span>{ev.location}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono-num">
                        Peserta: {ev.participants || 0} pemuda
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenEventPoster(ev)}
                      className="min-h-[40px] py-2 px-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Poster PNG</span>
                    </button>
                  </div>
                  {isAdmin && (
                    <div className="flex justify-end gap-3 pt-1 border-t border-slate-200/70 text-xs">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        className="text-slate-700 hover:text-slate-900 font-medium inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(ev)}
                        className="text-rose-600 hover:text-rose-700 font-medium inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Event Modal */}
      {isAdmin && modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {editingId ? 'Edit Agenda Kepemudaan' : 'Buat Agenda Kepemudaan'}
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
                <label className="block font-semibold text-slate-700 mb-1">Nama Kegiatan *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Kerja Bakti Pemuda RW 06"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EventCategory)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Sosial & Lingkungan">Sosial & Lingkungan</option>
                    <option value="Olahraga">Olahraga</option>
                    <option value="Rapat Koordinasi">Rapat Koordinasi</option>
                    <option value="Keagamaan">Keagamaan</option>
                    <option value="Kreativitas">Kreativitas</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Lokasi (RW 06) *</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jumlah Peserta</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={participants}
                    onChange={(e) => setParticipants(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status *</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EventStatus)}
                  className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="Mendatang">Mendatang</option>
                  <option value="Berlangsung">Berlangsung</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Informasi waktu kumpul & perlengkapan..."
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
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
                  className="min-h-[40px] px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold"
                >
                  Simpan Agenda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Agenda Kegiatan"
        description={`Yakin ingin menghapus agenda "${pendingDelete?.title || ''}"?`}
        confirmLabel="Ya, Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteEvent(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
