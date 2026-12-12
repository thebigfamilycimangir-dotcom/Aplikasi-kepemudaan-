import { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Download,
  LayoutDashboard,
  Network,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import { AccessGate } from './components/AccessGate';
import { DashboardTab } from './components/DashboardTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventsTab } from './components/EventsTab';
import { FinanceTab } from './components/FinanceTab';
import { MembersTab } from './components/MembersTab';
import { PosterModal, type PosterMode } from './components/PosterModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { StructureTab } from './components/StructureTab';
import { PortalProvider, usePortal } from './context/PortalContext';
import { usePWAInstall } from './hooks/usePWAInstall';
import type { TabId } from './types/portal';

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Beranda', mobileLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'members', label: 'Data Pemuda', mobileLabel: 'Pemuda', icon: Users },
  { id: 'finance', label: 'Kas Kepemudaan', mobileLabel: 'Kas', icon: Wallet },
  { id: 'events', label: 'Kegiatan & Agenda', mobileLabel: 'Agenda', icon: CalendarDays },
  { id: 'structure', label: 'Struktur Pengurus', mobileLabel: 'Pengurus', icon: Network },
];

function PortalShell() {
  const { isHydrated, accessSession, isAdmin, toastMessage } = usePortal();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [openCreateMemberFlag, setOpenCreateMemberFlag] = useState(false);
  const [openCreateFinanceFlag, setOpenCreateFinanceFlag] = useState(false);
  const [openCreateEventFlag, setOpenCreateEventFlag] = useState(false);
  const [posterMode, setPosterMode] = useState<PosterMode | null>(null);
  const [pwaModalOpen, setPwaModalOpen] = useState(false);

  const handleSwitchTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInstallAction = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setPwaModalOpen(true);
    } else {
      setPwaModalOpen(true);
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
          Memuat data lokal offline...
        </div>
      </div>
    );
  }

  if (!accessSession) {
    return (
      <>
        <AccessGate
          showInstall={!isInstalled}
          onInstallClick={() => void handleInstallAction()}
        />
        <PWAInstallModal
          open={pwaModalOpen}
          onClose={() => setPwaModalOpen(false)}
          isInstallable={isInstallable}
          isIOS={isIOS}
          onInstall={install}
        />
        {toastMessage && (
          <div className="fixed top-4 right-4 z-[60] max-w-xs bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 text-xs font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900 pb-16 md:pb-0">
      {/* Compact Mobile Top Header (h-14) */}
      <header className="md:hidden h-14 bg-white/95 backdrop-blur-md text-slate-900 px-4 flex justify-between items-center sticky top-0 z-40 border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Logo The Big Family Cimangir 06"
            className="w-8 h-8 rounded-lg object-cover bg-black shrink-0 border border-slate-200"
          />
          <span className="font-extrabold text-sm tracking-tight whitespace-nowrap truncate">
            Big Family 06
          </span>
        </div>
        {!isInstalled && (
          <button
            type="button"
            onClick={() => void handleInstallAction()}
            className="min-h-[38px] px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-4 h-4" />
            <span>Install PWA</span>
          </button>
        )}
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-900 text-slate-300 flex-col justify-between sticky top-0 h-screen shrink-0 z-30 border-r border-slate-800">
        <div>
          <div className="p-5 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <img
                src="/pwa-192x192.png"
                alt="Logo The Big Family Cimangir 06"
                className="w-11 h-11 rounded-xl object-cover bg-black shrink-0 border border-slate-700"
              />
              <div className="min-w-0">
                <h1 className="font-extrabold text-sm text-white leading-tight">
                  THE BIG FAMILY
                </h1>
                <p className="text-xs font-semibold text-orange-400">CIMANGIR 06</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 leading-relaxed">
              RW 06 · Kp. Cimangir, Dusun II, Desa Gunungsindur · Kec. Gunung Sindur, Kab. Bogor
            </p>
            <p className="text-[11px] font-semibold text-emerald-400 mt-1.5 truncate">
              {isAdmin
                ? `Akun Bersama · ${accessSession.position || 'Admin & Pengurus'}`
                : `Anggota: ${accessSession.name || 'Tamu'}`}
            </p>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchTab(item.id)}
                  className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {!isInstalled && (
          <div className="p-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => void handleInstallAction()}
              className="w-full min-h-[42px] py-2.5 px-3 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Install Aplikasi (PWA)</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full space-y-6">
        {activeTab === 'dashboard' && (
          <DashboardTab
            onSwitchTab={handleSwitchTab}
            onOpenNewMember={() => {
              setOpenCreateMemberFlag(true);
              handleSwitchTab('members');
            }}
            onOpenNewFinance={() => {
              setOpenCreateFinanceFlag(true);
              handleSwitchTab('finance');
            }}
            onOpenNewEvent={() => {
              setOpenCreateEventFlag(true);
              handleSwitchTab('events');
            }}
            onOpenDirectoryPoster={() => setPosterMode({ kind: 'directory' })}
            onOpenEventPoster={(ev) => setPosterMode({ kind: 'event', event: ev })}
          />
        )}

        {activeTab === 'members' && (
          <MembersTab
            externalOpenCreate={openCreateMemberFlag}
            onConsumeExternalCreate={() => setOpenCreateMemberFlag(false)}
            onOpenDirectoryPoster={() => setPosterMode({ kind: 'directory' })}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceTab
            externalOpenCreate={openCreateFinanceFlag}
            onConsumeExternalCreate={() => setOpenCreateFinanceFlag(false)}
          />
        )}

        {activeTab === 'events' && (
          <EventsTab
            externalOpenCreate={openCreateEventFlag}
            onConsumeExternalCreate={() => setOpenCreateEventFlag(false)}
            onOpenEventPoster={(ev) => setPosterMode({ kind: 'event', event: ev })}
          />
        )}

        {activeTab === 'structure' && <StructureTab />}
      </main>

      {/* Compact Mobile Bottom Nav (h-14 + safe area) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-40 grid grid-cols-5 items-center px-1 pb-safe">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center py-1 rounded-lg text-[10px] whitespace-nowrap transition-colors ${
                isActive ? 'text-orange-600 font-bold' : 'text-slate-500 font-medium'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <PosterModal mode={posterMode} onClose={() => setPosterMode(null)} />
      <PWAInstallModal
        open={pwaModalOpen}
        onClose={() => setPwaModalOpen(false)}
        isInstallable={isInstallable}
        isIOS={isIOS}
        onInstall={install}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-[60] max-w-xs bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 text-xs font-medium flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalProvider>
        <PortalShell />
      </PortalProvider>
    </ErrorBoundary>
  );
}
