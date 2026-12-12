import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatRupiah } from '../lib/defaultData';
import type { FinanceEntry, FinanceType } from '../types/portal';
import { ConfirmDialog } from './ConfirmDialog';

interface FinanceTabProps {
  externalOpenCreate?: boolean;
  onConsumeExternalCreate?: () => void;
}

export function FinanceTab({
  externalOpenCreate = false,
  onConsumeExternalCreate,
}: FinanceTabProps) {
  const { isAdmin, finance, saveFinance, deleteFinance, showToast } = usePortal();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<FinanceEntry | null>(null);

  const [type, setType] = useState<FinanceType>('Pemasukan');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [pic, setPic] = useState('');

  useEffect(() => {
    if (externalOpenCreate && isAdmin) {
      onConsumeExternalCreate?.();
      setType('Pemasukan');
      setDate(new Date().toISOString().slice(0, 10));
      setAmount('');
      setDesc('');
      setPic('');
      setModalOpen(true);
    } else if (externalOpenCreate) {
      onConsumeExternalCreate?.();
    }
  }, [externalOpenCreate, isAdmin, onConsumeExternalCreate]);

  const summary = useMemo(() => {
    const totalMasuk = finance
      .filter((f) => f.type === 'Pemasukan')
      .reduce((s, f) => s + Number(f.amount || 0), 0);
    const totalKeluar = finance
      .filter((f) => f.type === 'Pengeluaran')
      .reduce((s, f) => s + Number(f.amount || 0), 0);
    return {
      totalMasuk,
      totalKeluar,
      saldoAkhir: totalMasuk - totalKeluar,
    };
  }, [finance]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return finance.filter((f) => {
      const matchQ = !q || f.desc.toLowerCase().includes(q) || f.pic.toLowerCase().includes(q);
      const matchType = !filterType || f.type === filterType;
      return matchQ && matchType;
    });
  }, [filterType, finance, searchQuery]);

  const handleOpenModal = () => {
    if (!isAdmin) return;
    setType('Pemasukan');
    setDate(new Date().toISOString().slice(0, 10));
    setAmount('');
    setDesc('');
    setPic('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 100) return;
    await saveFinance({
      date,
      type,
      amount: numericAmount,
      desc: desc.trim(),
      pic: pic.trim(),
    });
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    let csv = 'Tanggal,Jenis,Keterangan,Penanggung Jawab,Nominal (Rp)\n';
    finance.forEach((f) => {
      csv += `"${f.date}","${f.type}","${f.desc.replace(/"/g, '""')}","${f.pic}",${f.amount}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kas-Kepemudaan-RW06-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File CSV kas kepemudaan berhasil diunduh');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900">
            Kas Kepemudaan RW 06
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Transparansi pemasukan dan pengeluaran kas The Big Family Cimangir 06
            {!isAdmin && ' · Mode lihat saja'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Ekspor Kas CSV</span>
            </button>
            <button
              type="button"
              onClick={handleOpenModal}
              className="min-h-[40px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Catat Transaksi</span>
            </button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800">
          <p className="text-xs font-medium text-slate-300">Saldo Akhir Kas</p>
          <h3 className="text-2xl font-extrabold text-white mt-1 font-mono-num">
            {formatRupiah(summary.saldoAkhir)}
          </h3>
          <p className="text-xs text-slate-400 mt-2">Dana siap pakai organisasi</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <h3 className="text-xl font-extrabold text-emerald-700 mt-1 font-mono-num">
            {formatRupiah(summary.totalMasuk)}
          </h3>
          <p className="text-xs text-slate-500 mt-2">Iuran rutin & pemasukan lain</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <h3 className="text-xl font-extrabold text-rose-700 mt-1 font-mono-num">
            {formatRupiah(summary.totalKeluar)}
          </h3>
          <p className="text-xs text-slate-500 mt-2">Operasional & kegiatan RW 06</p>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari keterangan transaksi atau penanggung jawab..."
            className="w-full min-h-[40px] pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="min-h-[40px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs md:text-sm font-medium focus:outline-none"
        >
          <option value="">Semua Jenis Transaksi</option>
          <option value="Pemasukan">Pemasukan (+)</option>
          <option value="Pengeluaran">Pengeluaran (-)</option>
        </select>
      </div>

      {/* Mobile Finance Cards */}
      <div className="md:hidden space-y-3">
        {filteredEntries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            Belum ada transaksi kas yang sesuai filter.
          </div>
        ) : (
          filteredEntries.map((entry) => (
            <div
              key={entry.id}
              className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-mono-num text-slate-500">
                    {entry.date} ·{' '}
                    <span
                      className={`font-semibold ${
                        entry.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.type}
                    </span>
                  </p>
                  <h4 className="font-bold text-slate-900 text-sm mt-1 leading-snug">
                    {entry.desc}
                  </h4>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPendingDelete(entry)}
                    aria-label={`Hapus transaksi ${entry.desc}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-slate-100 text-rose-600 rounded-xl shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-600 truncate pr-2">{entry.pic}</span>
                <span
                  className={`font-extrabold font-mono-num whitespace-nowrap shrink-0 ${
                    entry.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {entry.type === 'Pemasukan' ? '+' : '-'} {formatRupiah(entry.amount)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Finance Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-4">Tanggal</th>
                <th className="py-3.5 px-4">Jenis</th>
                <th className="py-3.5 px-4">Keterangan</th>
                <th className="py-3.5 px-4">Penanggung Jawab</th>
                <th className="py-3.5 px-4 text-right">Nominal</th>
                {isAdmin && <th className="py-3.5 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-10 text-center text-slate-500">
                    Belum ada transaksi kas yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono-num text-slate-600 whitespace-nowrap">
                      {entry.date}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          entry.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-900 font-medium">{entry.desc}</td>
                    <td className="py-3 px-4 text-slate-600">{entry.pic}</td>
                    <td
                      className={`py-3 px-4 text-right font-bold font-mono-num whitespace-nowrap ${
                        entry.type === 'Pemasukan' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.type === 'Pemasukan' ? '+' : '-'} {formatRupiah(entry.amount)}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete(entry)}
                          aria-label={`Hapus transaksi ${entry.desc}`}
                          className="p-2 hover:bg-rose-50 text-rose-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Transaction Modal */}
      {isAdmin && modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Catat Transaksi Kas Pemuda</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as FinanceType)}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                  >
                    <option value="Pemasukan">Pemasukan (+)</option>
                    <option value="Pengeluaran">Pengeluaran (-)</option>
                  </select>
                </div>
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
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nominal (Rp) *</label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Contoh: 50000"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Keterangan *</label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Contoh: Iuran Kas Bulanan RT 01"
                  className="w-full min-h-[40px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Penyetor / Penerima *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={pic}
                  onChange={(e) => setPic(e.target.value)}
                  placeholder="Contoh: Siti Nurhaliza (Bendahara)"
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
                  className="min-h-[40px] px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold"
                >
                  Simpan Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Transaksi Kas"
        description={`Yakin ingin menghapus transaksi "${pendingDelete?.desc || ''}"? Saldo kas akan dihitung ulang.`}
        confirmLabel="Ya, Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteFinance(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
