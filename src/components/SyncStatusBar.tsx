import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export function SyncStatusBar() {
  const {
    accessSession,
    isAdmin,
    user,
    syncState,
    logoutAccess,
    signInWithGoogle,
    signOutUser,
    syncNow,
  } = usePortal();

  const lastSyncLabel = syncState.lastSyncedAt
    ? new Date(syncState.lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Belum ada';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          {isAdmin ? (
            <ShieldCheck className="w-4 h-4 text-orange-600 shrink-0" />
          ) : (
            <User className="w-4 h-4 text-slate-600 shrink-0" />
          )}
          <span>
            {isAdmin
              ? `Akun Bersama · ${accessSession?.position || 'Admin & Pengurus'}`
              : `Anggota: ${accessSession?.name || 'Tamu'} (Akses Terbatas)`}
          </span>
        </span>

        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>

        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            syncState.isOnline ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          {syncState.isOnline ? (
            <Cloud className="w-4 h-4 shrink-0" />
          ) : (
            <CloudOff className="w-4 h-4 shrink-0" />
          )}
          <span>{syncState.isOnline ? 'Online' : 'Offline'}</span>
        </span>

        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>

        <span className="text-slate-600 font-mono-num">
          {syncState.isSyncing
            ? 'Menyinkronkan...'
            : syncState.pendingCount > 0
              ? `${syncState.pendingCount} antrean menunggu koneksi stabil`
              : isAdmin
                ? `Tersinkron (${lastSyncLabel})`
                : syncState.lastSyncedAt
                  ? `Tersinkron (${lastSyncLabel})`
                  : 'Data Lokal Siap Offline'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={syncState.isSyncing || !syncState.isOnline}
          className="min-h-[38px] px-3 py-1.5 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncState.isSyncing ? 'animate-spin' : ''}`} />
          <span>Sinkronkan</span>
        </button>

        {isAdmin && (
          <>
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[38px] px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Putus Cloud</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={!syncState.isOnline}
                className="min-h-[38px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Akun Cloud Bersama</span>
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => void logoutAccess()}
          className="min-h-[38px] px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Ganti Akses</span>
        </button>
      </div>
    </div>
  );
}
