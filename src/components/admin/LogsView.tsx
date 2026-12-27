import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { DatabaseState } from '../../types';
import { formatDateTimeWita } from '../../lib/time';

interface Props {
  db: DatabaseState;
}

export function LogsView({ db }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.logs.filter((l) => {
      if (!q) return true;
      return `${l.userName} ${l.aktivitas} ${l.keterangan} ${l.ipInfo}`.toLowerCase().includes(q);
    });
  }, [db.logs, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Audit Keamanan · Sheet LOG_AKTIVITAS</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Log Aktivitas Sistem</h1>
          <p className="text-sm text-slate-500 mt-1">
            Catatan kronologis login, perubahan data guru, persetujuan izin, rotasi QR, dan verifikasi absensi.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari aktivitas atau pengguna..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-5">Waktu</th>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Aktivitas</th>
                <th className="py-3 px-4">Sumber</th>
                <th className="py-3 px-5">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((l) => (
                <tr key={l.logId} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatDateTimeWita(l.waktu, tz)}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">{l.userName}</td>
                  <td className="py-2.5 px-4 font-semibold text-sky-800 whitespace-nowrap">{l.aktivitas}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">{l.ipInfo}</td>
                  <td className="py-2.5 px-5 text-slate-600">{l.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
