import { useMemo, useState } from 'react';
import { Download, Printer, Search } from 'lucide-react';
import type { DatabaseState } from '../../types';
import { formatIndonesianDate, formatShortDate, getOffsetDateStr, getTodayStr } from '../../lib/time';
import { exportCsv, getStatusMasukLabel } from '../../lib/store';

interface Props {
  db: DatabaseState;
  onExported: (count: number) => void;
}

type PeriodMode = 'harian' | 'mingguan' | 'bulanan' | 'tahunan' | 'custom';

export function LaporanView({ db, onExported }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const today = getTodayStr(tz);

  const [period, setPeriod] = useState<PeriodMode>('mingguan');
  const [startDate, setStartDate] = useState(getOffsetDateStr(6, today));
  const [endDate, setEndDate] = useState(today);
  const [guruFilter, setGuruFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  function applyPeriod(next: PeriodMode) {
    setPeriod(next);
    if (next === 'harian') {
      setStartDate(today);
      setEndDate(today);
    } else if (next === 'mingguan') {
      setStartDate(getOffsetDateStr(6, today));
      setEndDate(today);
    } else if (next === 'bulanan') {
      setStartDate(`${today.slice(0, 7)}-01`);
      setEndDate(today);
    } else if (next === 'tahunan') {
      setStartDate(`${today.slice(0, 4)}-01-01`);
      setEndDate(today);
    }
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.absensi
      .filter((a) => {
        if (startDate && a.tanggal < startDate) return false;
        if (endDate && a.tanggal > endDate) return false;
        if (guruFilter !== 'ALL' && a.guruId !== guruFilter) return false;
        if (statusFilter !== 'ALL' && a.statusMasuk !== statusFilter) return false;
        if (q && !`${a.nama} ${a.guruId} ${a.tanggal}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.tanggal + b.jamMasuk).localeCompare(a.tanggal + a.jamMasuk));
  }, [db.absensi, startDate, endDate, guruFilter, statusFilter, search]);

  const summary = useMemo(() => {
    const tepat = rows.filter((r) => r.statusMasuk === 'TEPAT_WAKTU').length;
    const terlambat = rows.filter((r) => r.statusMasuk === 'TERLAMBAT').length;
    const izin = rows.filter((r) => r.statusMasuk === 'IZIN' || r.statusMasuk === 'DINAS_LUAR' || r.statusMasuk === 'CUTI').length;
    const sakit = rows.filter((r) => r.statusMasuk === 'SAKIT').length;
    const alpha = rows.filter((r) => r.statusMasuk === 'TIDAK_HADIR').length;
    return { total: rows.length, tepat, terlambat, izin, sakit, alpha };
  }, [rows]);

  const kepalaSekolah = useMemo(() => {
    const isKepsek = (jabatan: string) => {
      const j = String(jabatan || '').trim().toLowerCase();
      return j.includes('kepala sekolah') && !j.includes('wakil');
    };
    return (
      db.guru.find((g) => g.status === 'AKTIF' && isKepsek(g.jabatan)) ||
      db.guru.find((g) => isKepsek(g.jabatan)) ||
      null
    );
  }, [db.guru]);

  function handleExportCsv() {
    const headers = ['No', 'Tanggal', 'ID Guru', 'Nama Guru', 'Jam Masuk', 'Jam Pulang', 'Status Kehadiran', 'Keterlambatan (Menit)', 'Lokasi Masuk', 'Keterangan'];
    const data = rows.map((r, i) => [
      i + 1,
      r.tanggal,
      r.guruId,
      r.nama,
      r.jamMasuk || '-',
      r.jamPulang || '-',
      getStatusMasukLabel(r.statusMasuk),
      r.keterlambatan,
      r.lokasiMasuk,
      r.keterangan || '-',
    ]);
    exportCsv(`laporan-absensi-${startDate}-sd-${endDate}.csv`, headers, data);
    onExported(rows.length);
  }

  return (
    <div className="space-y-6">
      {/* Print-only Formal School Letterhead */}
      <div className="print-only border-b-2 border-slate-900 pb-4 mb-5">
        <h1 className="text-lg font-bold text-slate-900">{db.pengaturan.namaSekolah}</h1>
        <p className="text-xs text-slate-600">{db.pengaturan.alamatSekolah}</p>
        <p className="text-sm font-semibold text-slate-900 mt-3">Laporan Rekapitulasi Kehadiran Guru</p>
        <p className="text-xs text-slate-600">
          Periode: {formatShortDate(startDate)} s.d. {formatShortDate(endDate)} · Dicetak pada {formatIndonesianDate(today)}
        </p>
      </div>

      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Riwayat & Rekapitulasi · Export Excel/CSV & PDF</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Laporan Absensi Guru</h1>
          <p className="text-sm text-slate-500 mt-1">
            Filter laporan harian, mingguan, bulanan, tahunan, per guru, maupun status kehadiran.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak PDF
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['harian', 'Harian'],
                ['mingguan', 'Mingguan'],
                ['bulanan', 'Bulanan'],
                ['tahunan', 'Tahunan'],
              ] as Array<[PeriodMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPeriod(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  period === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={startDate}
              onChange={(e) => { setPeriod('custom'); setStartDate(e.target.value); }}
              className="px-2.5 py-1.5 font-mono border border-slate-300 rounded-lg bg-white"
            />
            <span className="text-slate-400">s.d.</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => { setPeriod('custom'); setEndDate(e.target.value); }}
              className="px-2.5 py-1.5 font-mono border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama guru atau ID guru..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <select
            value={guruFilter}
            onChange={(e) => setGuruFilter(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">Semua Guru</option>
            {db.guru.map((g) => (
              <option key={g.guruId} value={g.guruId}>{g.nama}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="TEPAT_WAKTU">Hadir Tepat Waktu</option>
            <option value="TERLAMBAT">Terlambat</option>
            <option value="IZIN">Izin</option>
            <option value="SAKIT">Sakit</option>
            <option value="DINAS_LUAR">Dinas Luar</option>
            <option value="TIDAK_HADIR">Tidak Hadir</option>
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {[
          ['Total Catatan', summary.total, 'text-slate-900'],
          ['Tepat Waktu', summary.tepat, 'text-emerald-700'],
          ['Terlambat', summary.terlambat, 'text-amber-700'],
          ['Izin / Dinas', summary.izin, 'text-sky-700'],
          ['Sakit', summary.sakit, 'text-sky-700'],
          ['Tidak Hadir', summary.alpha, 'text-rose-700'],
        ].map(([lbl, val, cls]) => (
          <div key={lbl as string} className="bg-white px-4 py-3.5">
            <p className="text-[11px] text-slate-500">{lbl}</p>
            <p className={`text-xl font-bold tabular-nums mt-0.5 ${cls}`}>{val}</p>
          </div>
        ))}
      </div>

      {/* Report Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-reset">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-12">No.</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">ID Guru</th>
                <th className="py-3 px-4">Nama Guru</th>
                <th className="py-3 px-4">Jam Masuk</th>
                <th className="py-3 px-4">Jam Pulang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Keterangan Keterlambatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                    Tidak ada catatan absensi pada rentang filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.absensiId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">{formatShortDate(r.tanggal)}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">{r.guruId}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">{r.nama}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">{r.jamMasuk || '-'}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">{r.jamPulang || '-'}</td>
                    <td
                      className={`py-2.5 px-4 font-semibold whitespace-nowrap ${
                        r.statusMasuk === 'TEPAT_WAKTU'
                          ? 'text-emerald-700'
                          : r.statusMasuk === 'TERLAMBAT'
                            ? 'text-amber-700'
                            : r.statusMasuk === 'TIDAK_HADIR'
                              ? 'text-rose-700'
                              : 'text-sky-700'
                      }`}
                    >
                      {getStatusMasukLabel(r.statusMasuk)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-600 whitespace-nowrap">
                      {r.keterlambatan > 0 ? `Terlambat ${r.keterlambatan} menit` : r.keterangan || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formal Signature Area: Kepala Sekolah Only (visible on screen & print) */}
      <div className="print-break-inside-avoid pt-6 flex justify-end text-xs text-slate-800">
        <div className="text-center w-64">
          <p>{formatIndonesianDate(today)}</p>
          <p className="mt-1">Kepala Sekolah,</p>
          <div className="h-16" />
          <p className="font-bold text-slate-900 underline">
            {kepalaSekolah ? kepalaSekolah.nama : '___________________________'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-700">
            NIP. {kepalaSekolah?.nip?.trim() ? kepalaSekolah.nip.trim() : '________________________'}
          </p>
          {!kepalaSekolah && (
            <p className="no-print mt-2 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
              Isi jabatan &ldquo;Kepala Sekolah&rdquo; pada menu Data Guru agar nama &amp; NIP tampil otomatis.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
