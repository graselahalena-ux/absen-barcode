import { useMemo, useState } from 'react';
import { Search, CheckCircle2, X } from 'lucide-react';
import type { DatabaseState, GuruRecord, StatusMasuk } from '../../types';
import { formatIndonesianDate, getTodayStr } from '../../lib/time';
import { getStatusMasukLabel } from '../../lib/store';
import { Avatar } from '../Avatar';

interface Props {
  db: DatabaseState;
  onManualRecord: (payload: {
    guruId: string;
    tanggal: string;
    statusMasuk: StatusMasuk;
    jamMasuk: string;
    jamPulang: string;
    keterangan: string;
  }) => void;
}

export function AbsensiMonitoring({ db, onManualRecord }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const [selectedDate, setSelectedDate] = useState(getTodayStr(tz));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [editing, setEditing] = useState<{ guru: GuruRecord; statusMasuk: StatusMasuk; jamMasuk: string; jamPulang: string; keterangan: string } | null>(null);

  const combinedRows = useMemo(() => {
    const activeGuru = db.guru.filter((g) => g.status === 'AKTIF');
    const q = search.trim().toLowerCase();
    return activeGuru
      .map((g) => {
        const rec = db.absensi.find((a) => a.tanggal === selectedDate && a.guruId === g.guruId);
        return { guru: g, rec };
      })
      .filter(({ guru, rec }) => {
        if (q && !`${guru.nama} ${guru.guruId} ${guru.mapel}`.toLowerCase().includes(q)) return false;
        if (statusFilter === 'BELUM') return !rec;
        if (statusFilter !== 'ALL') return rec?.statusMasuk === statusFilter;
        return true;
      });
  }, [db.guru, db.absensi, selectedDate, search, statusFilter]);

  function openVerify(guru: GuruRecord) {
    const rec = db.absensi.find((a) => a.tanggal === selectedDate && a.guruId === guru.guruId);
    setEditing({
      guru,
      statusMasuk: rec?.statusMasuk || 'TEPAT_WAKTU',
      jamMasuk: rec?.jamMasuk || `${db.pengaturan.jamMasuk}:00`,
      jamPulang: rec?.jamPulang || '',
      keterangan: rec?.keterangan || 'Verifikasi manual administrator',
    });
  }

  function handleSaveManual() {
    if (!editing) return;
    onManualRecord({
      guruId: editing.guru.guruId,
      tanggal: selectedDate,
      statusMasuk: editing.statusMasuk,
      jamMasuk: editing.jamMasuk,
      jamPulang: editing.jamPulang,
      keterangan: editing.keterangan,
    });
    setEditing(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Pemantauan & Verifikasi · Sheet ABSENSI</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Kehadiran Harian Guru</h1>
          <p className="text-sm text-slate-500 mt-1">{formatIndonesianDate(selectedDate)}</p>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
        />
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama guru atau mata pelajaran..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
        >
          <option value="ALL">Semua Status</option>
          <option value="TEPAT_WAKTU">Hadir Tepat Waktu</option>
          <option value="TERLAMBAT">Terlambat</option>
          <option value="IZIN">Izin</option>
          <option value="SAKIT">Sakit</option>
          <option value="DINAS_LUAR">Dinas Luar</option>
          <option value="BELUM">Belum Absen</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Guru</th>
                <th className="py-3 px-4">Masuk</th>
                <th className="py-3 px-4">Pulang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Lokasi / Perangkat</th>
                <th className="py-3 px-5 text-right">Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {combinedRows.map(({ guru, rec }) => {
                const colorCls = !rec
                  ? 'text-slate-400'
                  : rec.statusMasuk === 'TEPAT_WAKTU'
                    ? 'text-emerald-700'
                    : rec.statusMasuk === 'TERLAMBAT'
                      ? 'text-amber-700'
                      : ['IZIN', 'SAKIT', 'DINAS_LUAR', 'CUTI'].includes(rec.statusMasuk)
                        ? 'text-sky-700'
                        : 'text-rose-700';

                return (
                  <tr key={guru.guruId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <Avatar src={guru.foto} name={guru.nama} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{guru.nama}</p>
                          <p className="text-xs text-slate-500">{guru.mapel}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {rec?.jamMasuk || '-'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {rec?.jamPulang || '-'}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${colorCls}`}>
                      {rec ? getStatusMasukLabel(rec.statusMasuk) : 'Belum Tercatat'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      <p className="font-mono truncate max-w-[200px]">{rec?.lokasiMasuk || '-'}</p>
                      <p className="truncate max-w-[200px]">{rec?.keterangan || rec?.deviceInfo || ''}</p>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openVerify(guru)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {rec ? 'Koreksi' : 'Catat Manual'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Verification Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Verifikasi Manual Kehadiran</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              <span className="font-semibold text-slate-800">{editing.guru.nama}</span> · {formatIndonesianDate(selectedDate)}
            </p>
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status Kehadiran</label>
                <select
                  value={editing.statusMasuk}
                  onChange={(e) => setEditing({ ...editing, statusMasuk: e.target.value as StatusMasuk })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="TEPAT_WAKTU">Hadir Tepat Waktu</option>
                  <option value="TERLAMBAT">Terlambat</option>
                  <option value="IZIN">Izin</option>
                  <option value="SAKIT">Sakit</option>
                  <option value="DINAS_LUAR">Dinas Luar</option>
                  <option value="CUTI">Cuti</option>
                  <option value="TIDAK_HADIR">Tidak Hadir</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Masuk</label>
                  <input
                    type="text"
                    value={editing.jamMasuk}
                    onChange={(e) => setEditing({ ...editing, jamMasuk: e.target.value })}
                    placeholder="07:00:00"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jam Pulang</label>
                  <input
                    type="text"
                    value={editing.jamPulang}
                    onChange={(e) => setEditing({ ...editing, jamPulang: e.target.value })}
                    placeholder="14:00:00"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Verifikasi Admin</label>
                <textarea
                  rows={2}
                  value={editing.keterangan}
                  onChange={(e) => setEditing({ ...editing, keterangan: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveManual}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
