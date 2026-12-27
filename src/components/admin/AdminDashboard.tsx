import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { QrCode, Users, FileSpreadsheet, ArrowRight } from 'lucide-react';
import type { AdminRoute, DatabaseState } from '../../types';
import { getOffsetDateStr, getTodayStr, getTzShortLabel, formatIndonesianDate } from '../../lib/time';
import { getStatusMasukLabel } from '../../lib/store';
import { Avatar } from '../Avatar';

interface Props {
  db: DatabaseState;
  clockStr: string;
  onNavigate: (route: AdminRoute) => void;
}

export function AdminDashboard({ db, clockStr, onNavigate }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const today = getTodayStr(tz);
  const activeGuru = useMemo(() => db.guru.filter((g) => g.status === 'AKTIF'), [db.guru]);

  const stats = useMemo(() => {
    const todayRows = db.absensi.filter((a) => a.tanggal === today);
    const hadir = todayRows.filter((a) => a.statusMasuk === 'TEPAT_WAKTU' || a.statusMasuk === 'TERLAMBAT').length;
    const terlambat = todayRows.filter((a) => a.statusMasuk === 'TERLAMBAT').length;
    const izin = todayRows.filter((a) => a.statusMasuk === 'IZIN' || a.statusMasuk === 'DINAS_LUAR' || a.statusMasuk === 'CUTI').length;
    const sakit = todayRows.filter((a) => a.statusMasuk === 'SAKIT').length;
    const sudahPulang = todayRows.filter((a) => a.statusPulang === 'PULANG' || a.statusPulang === 'PULANG_CEPAT').length;
    const tidakHadir = Math.max(0, activeGuru.length - hadir - izin - sakit);
    const persentase = activeGuru.length > 0 ? Math.round((hadir / activeGuru.length) * 100) : 0;
    const pendingIzin = db.izin.filter((i) => i.statusPersetujuan === 'MENUNGGU').length;
    return { total: activeGuru.length, hadir, terlambat, izin, sakit, sudahPulang, tidakHadir, persentase, pendingIzin, todayRows };
  }, [db.absensi, db.izin, activeGuru.length, today]);

  const dailyChartData = useMemo(() => {
    const result: Array<{ label: string; tepat: number; terlambat: number; tidakHadir: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const dtStr = getOffsetDateStr(i, today);
      const dayName = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${dtStr}T12:00:00Z`)
      );
      const rows = db.absensi.filter((a) => a.tanggal === dtStr);
      const tepat = rows.filter((a) => a.statusMasuk === 'TEPAT_WAKTU').length;
      const terlambat = rows.filter((a) => a.statusMasuk === 'TERLAMBAT').length;
      const izinSakit = rows.filter((a) => ['IZIN', 'SAKIT', 'DINAS_LUAR', 'CUTI'].includes(a.statusMasuk)).length;
      const isSunday = new Date(`${dtStr}T12:00:00Z`).getUTCDay() === 0;
      const tidakHadir = isSunday ? 0 : Math.max(0, activeGuru.length - tepat - terlambat - izinSakit);
      result.push({ label: dayName, tepat, terlambat, tidakHadir });
    }
    return result;
  }, [db.absensi, activeGuru.length, today]);

  const monthlyChartData = useMemo(() => {
    const result: Array<{ tanggal: string; persen: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dtStr = getOffsetDateStr(i, today);
      if (new Date(`${dtStr}T12:00:00Z`).getUTCDay() === 0) continue;
      const rows = db.absensi.filter((a) => a.tanggal === dtStr);
      const hadir = rows.filter((a) => a.statusMasuk === 'TEPAT_WAKTU' || a.statusMasuk === 'TERLAMBAT').length;
      const persen = activeGuru.length > 0 ? Math.round((hadir / activeGuru.length) * 100) : 0;
      result.push({ tanggal: dtStr.slice(5), persen });
    }
    return result;
  }, [db.absensi, activeGuru.length, today]);

  const latestAttendance = useMemo(() => {
    return [...stats.todayRows]
      .sort((a, b) => (b.jamMasuk || b.createdAt).localeCompare(a.jamMasuk || a.createdAt))
      .slice(0, 7);
  }, [stats.todayRows]);

  const statusTextColor = (status: string) => {
    if (status === 'TEPAT_WAKTU') return 'text-emerald-700';
    if (status === 'TERLAMBAT') return 'text-amber-700';
    if (status === 'SAKIT' || status === 'IZIN' || status === 'DINAS_LUAR' || status === 'CUTI') return 'text-sky-700';
    return 'text-rose-700';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {formatIndonesianDate(today)} · {getTzShortLabel(tz)}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Ringkasan Kehadiran Guru
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {db.pengaturan.namaSekolah} · {db.pengaturan.hariKerja.length === 7 ? 'Aktif setiap hari' : `${db.pengaturan.hariKerja.length} hari kerja`} · Datang {db.pengaturan.jamMasuk}–{db.pengaturan.jamMasukSelesai || '09:00'} · Pulang {db.pengaturan.jamPulang}–{db.pengaturan.jamPulangSelesai || '16:00'} {getTzShortLabel(tz)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2 bg-slate-900 text-white rounded-lg font-mono tabular-nums text-sm font-medium whitespace-nowrap">
            {clockStr} {getTzShortLabel(tz)}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('qr-lokasi')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            Tampilkan QR Lokasi
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <KpiCell label="Total Guru Aktif" value={stats.total} meta="Terdaftar di database" />
        <KpiCell label="Hadir Hari Ini" value={stats.hadir} meta={`${stats.persentase}% kehadiran`} accent="emerald" />
        <KpiCell label="Terlambat" value={stats.terlambat} meta={`Lewat ${db.pengaturan.batasTerlambat} ${getTzShortLabel(tz)}`} accent="amber" />
        <KpiCell label="Sudah Pulang" value={stats.sudahPulang} meta={`Jam ${db.pengaturan.jamPulang}–${db.pengaturan.jamPulangSelesai || '16:00'} ${getTzShortLabel(tz)}`} accent="sky" />
        <KpiCell label="Izin & Dinas Luar" value={stats.izin} meta={`${stats.pendingIzin} menunggu persetujuan`} />
        <KpiCell label="Sakit" value={stats.sakit} meta="Surat/laporan guru" />
        <KpiCell label="Belum Hadir" value={stats.tidakHadir} meta="Belum tercatat masuk" accent={stats.tidakHadir > 0 ? 'rose' : undefined} />
        <KpiCell label="Persentase Hadir" value={`${stats.persentase}%`} meta="Target sekolah 95%" accent="sky" />
      </div>

      {/* Pending Leave Action Row (if any) */}
      {stats.pendingIzin > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 bg-sky-50/70 border border-sky-200 rounded-xl">
          <div className="text-sm text-slate-800">
            <span className="font-semibold text-slate-900">{stats.pendingIzin} pengajuan izin</span> menunggu tinjauan dan persetujuan administrator.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('izin')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 hover:text-sky-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tinjau Pengajuan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Kehadiran Harian (7 Hari Terakhir)</h2>
              <p className="text-xs text-slate-500 mt-0.5">Perbandingan tepat waktu, terlambat, dan tidak hadir</p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-[11px] text-slate-600">
              <span><span className="inline-block w-2.5 h-2.5 rounded-xs bg-slate-900 mr-1.5 align-middle" />Tepat Waktu</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-xs bg-amber-500 mr-1.5 align-middle" />Terlambat</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-xs bg-rose-400 mr-1.5 align-middle" />Belum/Alpha</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                />
                <Bar dataKey="tepat" name="Tepat Waktu" stackId="a" fill="#0f172a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="terlambat" name="Terlambat" stackId="a" fill="#d97706" radius={[0, 0, 0, 0]} />
                <Bar dataKey="tidakHadir" name="Belum/Alpha" stackId="a" fill="#fb7185" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Tren Persentase Kehadiran</h2>
            <p className="text-xs text-slate-500 mt-0.5">Persentase harian guru hadir dalam 2 minggu terakhir</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="tanggal" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, 'Kehadiran']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                />
                <Area type="monotone" dataKey="persen" stroke="#0284c7" strokeWidth={2.2} fill="url(#skyFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Latest Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Absensi Terbaru Hari Ini</h2>
            <p className="text-xs text-slate-500 mt-0.5">Rekaman langsung dari pemindaian QR Code dan pengajuan izin yang tercatat</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('guru')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Data Guru
            </button>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Lihat Semua Laporan
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Guru</th>
                <th className="py-3 px-4">Masuk</th>
                <th className="py-3 px-4">Pulang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Lokasi GPS</th>
                <th className="py-3 px-5 text-right">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {latestAttendance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Belum ada data absensi masuk hari ini.
                  </td>
                </tr>
              ) : (
                latestAttendance.map((row) => {
                  const guru = db.guru.find((g) => g.guruId === row.guruId);
                  return (
                    <tr key={row.absensiId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <Avatar src={guru?.foto} name={row.nama} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{row.nama}</p>
                            <p className="text-xs text-slate-500 font-mono">{row.guruId} · {guru?.mapel || '-'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {row.jamMasuk || '-'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {row.jamPulang || '-'}
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${statusTextColor(row.statusMasuk)}`}>
                        {getStatusMasukLabel(row.statusMasuk)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {row.lokasiMasuk}
                      </td>
                      <td className="py-3 px-5 text-right text-xs text-slate-600 whitespace-nowrap">
                        {row.keterlambatan > 0
                          ? `Terlambat ${row.keterlambatan} mnt`
                          : row.keterangan || (row.statusPulang === 'PULANG' ? 'Selesai' : 'Tepat waktu')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCell({
  label,
  value,
  meta,
  accent,
}: {
  label: string;
  value: number | string;
  meta: string;
  accent?: 'emerald' | 'amber' | 'rose' | 'sky';
}) {
  const numColorMap = {
    emerald: 'text-emerald-700',
    amber: 'text-amber-700',
    rose: 'text-rose-700',
    sky: 'text-sky-700',
  };
  const numColor = accent ? numColorMap[accent] : 'text-slate-900';

  return (
    <div className="bg-white p-4 sm:p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`text-2xl sm:text-3xl font-bold tabular-nums tracking-tight mt-1.5 ${numColor}`}>{value}</p>
      <p className="text-[11px] text-slate-400 mt-1">{meta}</p>
    </div>
  );
}
