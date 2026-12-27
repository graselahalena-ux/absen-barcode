import { useMemo, useState } from 'react';
import type { DatabaseState, SessionToken } from '../../types';
import { formatShortDate, getTodayStr } from '../../lib/time';
import { getStatusMasukLabel } from '../../lib/store';

interface Props {
  db: DatabaseState;
  session: SessionToken;
}

export function GuruRiwayatView({ db, session }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const [monthFilter, setMonthFilter] = useState(getTodayStr(tz).slice(0, 7));

  const records = useMemo(() => {
    return db.absensi
      .filter((a) => a.guruId === session.guruId && (!monthFilter || a.tanggal.startsWith(monthFilter)))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [db.absensi, session.guruId, monthFilter]);

  const recap = useMemo(() => {
    const tepat = records.filter((r) => r.statusMasuk === 'TEPAT_WAKTU').length;
    const terlambat = records.filter((r) => r.statusMasuk === 'TERLAMBAT').length;
    const izin = records.filter((r) => ['IZIN', 'DINAS_LUAR', 'CUTI'].includes(r.statusMasuk)).length;
    const sakit = records.filter((r) => r.statusMasuk === 'SAKIT').length;
    const alpha = records.filter((r) => r.statusMasuk === 'TIDAK_HADIR').length;
    const totalMenitTelat = records.reduce((sum, r) => sum + (r.keterlambatan || 0), 0);
    return { tepat, terlambat, izin, sakit, alpha, totalMenitTelat };
  }, [records]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Catatan Pribadi · {session.guruId}</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Riwayat & Rekap Kehadiran</h1>
        </div>
        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {[
          ['Tepat Waktu', recap.tepat, 'text-emerald-700'],
          ['Terlambat', recap.terlambat, 'text-amber-700'],
          ['Izin / Dinas', recap.izin, 'text-sky-700'],
          ['Sakit', recap.sakit, 'text-sky-700'],
          ['Tidak Hadir', recap.alpha, 'text-rose-700'],
          ['Menit Telat', `${recap.totalMenitTelat} m`, 'text-slate-900'],
        ].map(([lbl, val, cls]) => (
          <div key={lbl as string} className="bg-white p-4">
            <p className="text-[11px] text-slate-500">{lbl}</p>
            <p className={`text-xl font-bold tabular-nums mt-0.5 ${cls}`}>{val}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-5">Tanggal</th>
                <th className="py-3 px-4">Masuk</th>
                <th className="py-3 px-4">Pulang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Lokasi</th>
                <th className="py-3 px-5 text-right">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Belum ada riwayat absensi pada bulan ini.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.absensiId}>
                    <td className="py-3 px-5 font-mono tabular-nums text-slate-800 whitespace-nowrap">{formatShortDate(r.tanggal)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">{r.jamMasuk || '-'}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">{r.jamPulang || '-'}</td>
                    <td
                      className={`py-3 px-4 font-semibold whitespace-nowrap ${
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
                    <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">{r.lokasiMasuk}</td>
                    <td className="py-3 px-5 text-right text-slate-600 whitespace-nowrap">
                      {r.keterlambatan > 0 ? `Terlambat ${r.keterlambatan} mnt` : r.keterangan || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
