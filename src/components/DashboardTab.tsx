import { useEffect, useMemo, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Image as ImageIcon,
  MapPin,
  PlusCircle,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatRupiah, formatWaNumber, isEligibleYouth } from '../lib/defaultData';
import type { EventItem, TabId } from '../types/portal';

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

interface DashboardTabProps {
  onSwitchTab: (tab: TabId) => void;
  onOpenNewMember: () => void;
  onOpenNewFinance: () => void;
  onOpenNewEvent: () => void;
  onOpenDirectoryPoster: () => void;
  onOpenEventPoster: (ev: EventItem) => void;
}

export function DashboardTab({
  onSwitchTab,
  onOpenNewMember,
  onOpenNewFinance,
  onOpenNewEvent,
  onOpenDirectoryPoster,
  onOpenEventPoster,
}: DashboardTabProps) {
  const { isAdmin, isMember, accessSession, ownRegisteredIds, members, finance, events } =
    usePortal();

  const rtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const genderCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rtChartRef = useRef<Chart | null>(null);
  const genderChartRef = useRef<Chart | null>(null);

  const memberAlreadyRegistered = useMemo(() => {
    if (!isMember) return false;
    if (ownRegisteredIds.length > 0) return true;
    const sessionPhone = formatWaNumber(accessSession?.phone || '');
    if (!sessionPhone) return false;
    return members.some((m) => formatWaNumber(m.phone) === sessionPhone);
  }, [accessSession?.phone, isMember, members, ownRegisteredIds.length]);

  const upcomingEvents = useMemo(() => {
    const rank: Record<EventItem['status'], number> = {
      Berlangsung: 0,
      Mendatang: 1,
      Selesai: 2,
    };
    return [...events]
      .sort((a, b) => {
        const diff = rank[a.status] - rank[b.status];
        if (diff !== 0) return diff;
        return a.date.localeCompare(b.date);
      })
      .slice(0, 2);
  }, [events]);

  const latestFinance = useMemo(() => {
    if (finance.length === 0) return null;
    return [...finance].sort((a, b) => {
      const dateDiff = b.date.localeCompare(a.date);
      if (dateDiff !== 0) return dateDiff;
      return b.id.localeCompare(a.id);
    })[0];
  }, [finance]);

  const stats = useMemo(() => {
    const validYouth = members.filter(isEligibleYouth);
    const total = validYouth.length;
    const activeCount = validYouth.filter((m) => m.status === 'Aktif').length;
    const activePct = total > 0 ? Math.round((activeCount / total) * 100) : 0;
    const males = validYouth.filter((m) => m.gender === 'Laki-laki').length;
    const females = validYouth.filter((m) => m.gender === 'Perempuan').length;
    const rtCounts = {
      'RT 01': validYouth.filter((m) => m.rt === 'RT 01').length,
      'RT 02': validYouth.filter((m) => m.rt === 'RT 02').length,
      'RT 03': validYouth.filter((m) => m.rt === 'RT 03').length,
    };

    const totalIn = finance
      .filter((f) => f.type === 'Pemasukan')
      .reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const totalOut = finance
      .filter((f) => f.type === 'Pengeluaran')
      .reduce((sum, f) => sum + Number(f.amount || 0), 0);
    const saldoKas = totalIn - totalOut;

    return {
      total,
      activeCount,
      activePct,
      males,
      females,
      rtCounts,
      saldoKas,
      eventCount: events.length,
    };
  }, [events.length, finance, members]);

  useEffect(() => {
    const ctx = rtCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const rtValues = [stats.rtCounts['RT 01'], stats.rtCounts['RT 02'], stats.rtCounts['RT 03']];
    if (rtChartRef.current) {
      rtChartRef.current.data.datasets[0].data = rtValues;
      rtChartRef.current.update('none');
    } else {
      rtChartRef.current = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: ['RT 01 / RW 06', 'RT 02 / RW 06', 'RT 03 / RW 06'],
          datasets: [
            {
              label: 'Jumlah Pemuda',
              data: rtValues,
              backgroundColor: ['#f97316', '#0284c7', '#10b981'],
              borderRadius: 8,
              barThickness: 40,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } },
            x: { grid: { display: false } },
          },
        },
      });
    }
  }, [stats.rtCounts]);

  useEffect(() => {
    const ctx = genderCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const genderValues = [stats.males, stats.females];
    if (genderChartRef.current) {
      genderChartRef.current.data.datasets[0].data = genderValues;
      genderChartRef.current.update('none');
    } else {
      genderChartRef.current = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Laki-laki', 'Perempuan'],
          datasets: [
            {
              data: genderValues,
              backgroundColor: ['#0284c7', '#f97316'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          cutout: '68%',
        },
      });
    }
  }, [stats.females, stats.males]);

  useEffect(() => {
    return () => {
      rtChartRef.current?.destroy();
      rtChartRef.current = null;
      genderChartRef.current?.destroy();
      genderChartRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-5">
      {/* Bright Energetic Hero Card */}
      <section className="rounded-2xl p-5 md:p-6 bg-gradient-to-br from-sky-50 via-white to-orange-50 border border-sky-200/80 text-slate-900">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-xl flex items-start gap-3.5 sm:gap-4">
            <img
              src="/pwa-192x192.png"
              alt="Logo The Big Family Cimangir 06"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover bg-black shrink-0 border border-amber-300/60 shadow-sm"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-sky-700">
                RW 06 · Kp. Cimangir, Dusun II, Desa Gunungsindur
              </p>
              <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 mt-1 tracking-tight text-balance">
                THE BIG FAMILY CIMANGIR 06
              </h2>
              <p className="text-slate-600 mt-1.5 text-xs md:text-sm leading-relaxed">
                Portal terpadu kepemudaan RW 06 (RT 01 – RT 03), Kec. Gunung Sindur, Kab. Bogor.
              </p>
              {isMember && (
                <p className="mt-2.5 text-xs font-semibold inline-flex items-center gap-1.5">
                  {memberAlreadyRegistered ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Nomor WhatsApp Anda sudah tercatat di direktori pemuda RW 06.</span>
                    </span>
                  ) : (
                    <span className="text-orange-700">
                      Anda belum terdaftar di direktori pemuda — ketuk tombol Daftar untuk melengkapi data.
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Uniform 2-column action grid */}
          <div className="grid grid-cols-2 gap-2.5 w-full lg:w-[340px] shrink-0">
            <button
              type="button"
              onClick={onOpenNewMember}
              className="min-h-[42px] px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{isAdmin ? 'Tambah Pemuda' : 'Daftar Anggota'}</span>
            </button>
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={onOpenNewFinance}
                  className="min-h-[42px] px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>Catat Kas</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNewEvent}
                  className="min-h-[42px] px-3 py-2 bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CalendarPlus className="w-4 h-4 shrink-0" />
                  <span>Buat Agenda</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenDirectoryPoster}
                  className="min-h-[42px] px-3 py-2 bg-white hover:bg-orange-50 text-orange-700 border border-orange-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>Kartu Info PNG</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenDirectoryPoster}
                className="min-h-[42px] px-3 py-2 bg-white hover:bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span>Kartu Info PNG</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* KPI Cards (Generous padding & full visibility) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => onSwitchTab('members')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-sky-300 transition-colors flex flex-col justify-between h-full"
        >
          <div className="flex justify-between items-start gap-2 w-full">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Pemuda</p>
              <h3 className="text-2xl md:text-3xl font-extrabold text-slate-900 mt-1 font-mono-num">
                {stats.total}
              </h3>
            </div>
            <Users className="w-5 h-5 text-orange-500 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 mt-3 leading-normal">Warga RW 06 Kp. Cimangir</p>
        </button>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between h-full">
          <div className="flex justify-between items-start gap-2 w-full">
            <div>
              <p className="text-xs font-medium text-slate-500">Pemuda Aktif</p>
              <h3 className="text-2xl md:text-3xl font-extrabold text-emerald-600 mt-1 font-mono-num">
                {stats.activeCount}
              </h3>
            </div>
            <UserCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          </div>
          <p className="text-xs text-slate-600 mt-3 leading-normal font-mono-num">
            {stats.activePct}% partisipasi aktif
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTab('finance')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-sky-300 transition-colors flex flex-col justify-between h-full"
        >
          <div className="flex justify-between items-start gap-2 w-full">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Saldo Kas Pemuda</p>
              <h3 className="text-base sm:text-xl font-extrabold text-slate-900 mt-1.5 leading-snug break-words font-mono-num">
                {formatRupiah(stats.saldoKas)}
              </h3>
            </div>
            <Wallet className="w-5 h-5 text-sky-600 shrink-0" />
          </div>
          <p className="text-xs text-sky-700 font-semibold mt-3 leading-normal">Lihat rincian kas</p>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('events')}
          className="text-left bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-sky-300 transition-colors flex flex-col justify-between h-full"
        >
          <div className="flex justify-between items-start gap-2 w-full">
            <div>
              <p className="text-xs font-medium text-slate-500">Agenda Terjadwal</p>
              <h3 className="text-2xl md:text-3xl font-extrabold text-slate-900 mt-1 font-mono-num">
                {stats.eventCount}
              </h3>
            </div>
            <CalendarDays className="w-5 h-5 text-sky-600 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 mt-3 leading-normal">Program kerja RW 06</p>
        </button>
      </section>

      {/* Two Compact Summary Sections Right Below KPI Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ringkasan Kas Terbaru */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h4 className="font-bold text-slate-900 text-sm md:text-base">
                Ringkasan Kas Terbaru
              </h4>
              <button
                type="button"
                onClick={() => onSwitchTab('finance')}
                className="text-xs font-semibold text-sky-700 hover:text-sky-800 flex items-center gap-1 whitespace-nowrap"
              >
                <span>Detail Kas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pb-3 border-b border-slate-100">
              <p className="text-xs text-slate-500">Saldo Kas Terkini</p>
              <p className="text-xl font-extrabold text-slate-900 font-mono-num mt-0.5">
                {formatRupiah(stats.saldoKas)}
              </p>
            </div>

            {latestFinance ? (
              <div className="pt-3 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2 min-w-0">
                  {latestFinance.type === 'Pemasukan' ? (
                    <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-semibold ${
                        latestFinance.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {latestFinance.type} terakhir ·{' '}
                      <span className="font-mono-num">{latestFinance.date}</span>
                    </p>
                    <p className="text-slate-700 font-medium truncate mt-0.5">
                      {latestFinance.desc}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-bold font-mono-num whitespace-nowrap shrink-0 ${
                    latestFinance.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {latestFinance.type === 'Pemasukan' ? '+' : '-'}{' '}
                  {formatRupiah(latestFinance.amount)}
                </span>
              </div>
            ) : (
              <p className="pt-3 text-xs text-slate-500">Belum ada catatan transaksi kas.</p>
            )}
          </div>
        </div>

        {/* Agenda Terdekat (1–2 nearest events) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h4 className="font-bold text-slate-900 text-sm md:text-base">
                Agenda Terdekat
              </h4>
              <button
                type="button"
                onClick={() => onSwitchTab('events')}
                className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 whitespace-nowrap"
              >
                <span>Semua Agenda</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {upcomingEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Belum ada agenda kegiatan RW 06.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingEvents.map((ev) => {
                  const dt = new Date(ev.date);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onOpenEventPoster(ev)}
                      className="w-full text-left py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <h5 className="font-semibold text-slate-900 text-xs sm:text-sm truncate">
                          {ev.title}
                        </h5>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                          <span className="font-mono-num">
                            {Number.isNaN(dt.getTime())
                              ? ev.date
                              : dt.toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-orange-500 shrink-0" />
                            <span className="truncate">{ev.location}</span>
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          ev.status === 'Berlangsung'
                            ? 'text-amber-700'
                            : ev.status === 'Mendatang'
                              ? 'text-sky-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white p-5 md:p-6 rounded-2xl border border-slate-200">
          <h4 className="font-bold text-slate-900 text-sm md:text-base mb-4">
            Sebaran Pemuda per RT (RT 01 – RT 03)
          </h4>
          <div className="relative h-56 w-full">
            <canvas ref={rtCanvasRef} />
          </div>
        </div>

        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-slate-900 text-sm md:text-base mb-4">
              Rasio Gender Pemuda
            </h4>
            <div className="relative h-44 flex justify-center items-center">
              <canvas ref={genderCanvasRef} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-around text-xs">
            <div>
              <span className="text-slate-500">Laki-laki: </span>
              <span className="font-bold text-slate-900 font-mono-num">{stats.males}</span>
            </div>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <div>
              <span className="text-slate-500">Perempuan: </span>
              <span className="font-bold text-slate-900 font-mono-num">{stats.females}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
