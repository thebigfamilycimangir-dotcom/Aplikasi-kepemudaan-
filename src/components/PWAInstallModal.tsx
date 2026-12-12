import { Compass, Download, Smartphone, X } from 'lucide-react';

interface PWAInstallModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
}

export function PWAInstallModal({
  open,
  onClose,
  isInstallable,
  isIOS,
  onInstall,
}: PWAInstallModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Ikon Aplikasi The Big Family Cimangir 06"
              className="w-10 h-10 rounded-xl object-cover bg-black shrink-0 border border-slate-700"
            />
            <div>
              <h3 className="font-bold text-sm">Pasang Aplikasi PWA</h3>
              <p className="text-xs text-slate-300 mt-0.5">THE BIG FAMILY CIMANGIR 06</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan install"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-600">
          {isInstallable && (
            <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">Perangkat Mendukung Install Langsung</p>
                <p className="text-slate-600 mt-0.5">
                  Tambahkan pintasan aplikasi agar dapat dibuka secara offline.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await onInstall();
                  if (ok) onClose();
                }}
                className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl shrink-0 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Install</span>
              </button>
            </div>
          )}

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <p className="font-bold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>Android (Google Chrome)</span>
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600">
              <li>Ketuk ikon menu titik tiga di pojok kanan atas browser.</li>
              <li>Pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Install aplikasi</strong>.</li>
              <li>Konfirmasi dengan menekan <strong>Install</strong>.</li>
            </ol>
          </div>

          <div className={`p-4 rounded-xl border space-y-2 ${isIOS ? 'bg-orange-50/50 border-orange-200' : 'bg-slate-50 border-slate-200'}`}>
            <p className="font-bold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-blue-600" />
              <span>iPhone / iPad (Safari)</span>
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600">
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bar bawah Safari.</li>
              <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
              <li>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas.</li>
            </ol>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
