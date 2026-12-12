import { useRef, useState } from 'react';
import { Download, Image as ImageIcon, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { isEligibleYouth } from '../lib/defaultData';
import type { EventItem } from '../types/portal';

export type PosterMode =
  | { kind: 'directory' }
  | { kind: 'event'; event: EventItem };

interface PosterModalProps {
  mode: PosterMode | null;
  onClose: () => void;
}

export function PosterModal({ mode, onClose }: PosterModalProps) {
  const { members, showToast } = usePortal();
  const captureRef = useRef<HTMLDivElement | null>(null);
  const [exporting, setExporting] = useState(false);

  if (!mode) return null;

  const validYouth = members.filter(isEligibleYouth);
  const activeCount = validYouth.filter((m) => m.status === 'Aktif').length;
  const rt1 = validYouth.filter((m) => m.rt === 'RT 01').length;
  const rt2 = validYouth.filter((m) => m.rt === 'RT 02').length;
  const rt3 = validYouth.filter((m) => m.rt === 'RT 03').length;

  const filename =
    mode.kind === 'directory'
      ? 'Rekap-Pemuda-TBF-Cimangir-06.png'
      : `Poster-${mode.event.title.replace(/[^a-zA-Z0-9]/g, '-')}.png`;

  const handleDownload = async () => {
    if (!captureRef.current) return;
    setExporting(true);
    try {
      // Lazy load html2canvas only on demand to keep initial PWA bundle lean
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(captureRef.current, {
        scale: 2,
        backgroundColor: null,
      });
      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Poster PNG siap dibagikan ke grup WhatsApp!');
    } catch {
      showToast('Gagal mengekspor poster PNG');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden my-6">
        <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-orange-400" />
            <h3 className="font-bold text-sm">Pratinjau Poster WhatsApp (PNG)</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 flex justify-center">
          <div
            ref={captureRef}
            className="w-full max-w-[360px] bg-slate-900 text-white rounded-2xl p-6 border border-slate-700"
          >
            <div className="flex items-center gap-3 border-b border-white/15 pb-4 mb-4">
              <img
                src="/pwa-192x192.png"
                alt="Logo The Big Family Cimangir 06"
                className="w-12 h-12 rounded-xl object-cover bg-black shrink-0 border border-amber-400/40"
              />
              <div>
                <p className="text-[11px] font-semibold text-orange-300">
                  Organisasi Kepemudaan RW 06
                </p>
                <h4 className="font-extrabold text-sm tracking-tight">
                  THE BIG FAMILY CIMANGIR 06
                </h4>
              </div>
            </div>

            {mode.kind === 'directory' ? (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold text-emerald-300">
                  DATA KEPEMUDAAN RW 06
                </p>
                <h3 className="text-lg font-extrabold text-white leading-snug">
                  Rekapitulasi Pemuda Kp. Cimangir RW 06
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white/10 p-3 rounded-xl">
                    <p className="text-[11px] text-orange-300 font-semibold">Total Pemuda</p>
                    <p className="text-2xl font-extrabold text-white font-mono-num">
                      {validYouth.length}
                    </p>
                  </div>
                  <div className="bg-white/10 p-3 rounded-xl">
                    <p className="text-[11px] text-emerald-300 font-semibold">Anggota Aktif</p>
                    <p className="text-2xl font-extrabold text-emerald-300 font-mono-num">
                      {activeCount}
                    </p>
                  </div>
                </div>
                <div className="bg-white/10 rounded-xl p-3 text-xs space-y-1.5">
                  <p className="text-[11px] text-orange-300 font-semibold">
                    Sebaran Wilayah (RT 01 – RT 03)
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 font-semibold font-mono-num">
                    <span>RT 01: {rt1}</span>
                    <span>RT 02: {rt2}</span>
                    <span>RT 03: {rt3}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold text-orange-300">
                  UNDANGAN KEGIATAN · {mode.event.category}
                </p>
                <h3 className="text-lg font-extrabold text-white leading-snug">
                  {mode.event.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {mode.event.desc ||
                    'Mari hadir dan ramaikan kegiatan pemuda RW 06 Kp. Cimangir.'}
                </p>
                <div className="bg-white/10 rounded-xl p-3 space-y-2 text-xs">
                  <div>
                    <p className="text-[11px] text-orange-300 font-semibold">Hari & Tanggal</p>
                    <p className="font-bold text-white">
                      {new Date(mode.event.date).toLocaleDateString('id-ID', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-orange-300 font-semibold">Lokasi Kegiatan</p>
                    <p className="font-bold text-white">{mode.event.location}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-orange-300 font-semibold">
                      Peserta Terdaftar
                    </p>
                    <p className="font-bold text-emerald-300 font-mono-num">
                      {mode.event.participants || 0} Anggota Pemuda RW 06
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-slate-300">
              <span>RW 06 · Kp. Cimangir, Gunungsindur</span>
              <span className="text-orange-300 font-semibold">#PemudaCimangir06</span>
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-slate-100 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[42px] py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-50"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownload()}
            className="flex-1 min-h-[42px] py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Memproses...' : 'Unduh PNG'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
