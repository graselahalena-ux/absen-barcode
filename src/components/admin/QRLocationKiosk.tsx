import { useMemo, useState } from 'react';
import { Printer, Search, Copy, Check, Download, ShieldCheck } from 'lucide-react';
import type { DatabaseState } from '../../types';
import { QRCodeCanvas } from '../QRCodeCanvas';
import { Avatar } from '../Avatar';

interface Props {
  db: DatabaseState;
  onToast: (type: 'success' | 'info', title: string, description?: string) => void;
}

export function QRLocationKiosk({ db, onToast }: Props) {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});

  const filteredGuru = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.guru.filter((g) => {
      if (!q) return true;
      return (
        g.nama.toLowerCase().includes(q) ||
        g.guruId.toLowerCase().includes(q) ||
        (g.nip || '').toLowerCase().includes(q) ||
        (g.mapel || '').toLowerCase().includes(q)
      );
    });
  }, [db.guru, search]);

  function handleCopy(guruId: string) {
    navigator.clipboard?.writeText(guruId);
    setCopiedId(guruId);
    onToast('info', 'ID Guru disalin', `Kode QR permanen ${guruId} siap digunakan.`);
    window.setTimeout(() => setCopiedId((prev) => (prev === guruId ? null : prev)), 1800);
  }

  function handleDownload(guruId: string, nama: string) {
    const url = qrUrls[guruId];
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `QR-${guruId}-${nama.replace(/[^a-z0-9]/gi, '_')}.png`;
    link.click();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Kartu Identitas Absensi · {db.pengaturan.namaSekolah}</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">QR Code Permanen Guru</h1>
          <p className="text-sm text-slate-500 mt-1">
            Setiap guru memiliki 1 QR Code tetap berdasarkan ID Guru. Tidak diperbarui dan tidak pernah kedaluwarsa.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          Cetak Semua Kartu QR
        </button>
      </div>

      {/* Info Banner */}
      <div className="no-print flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <p className="font-bold">QR Code Permanen — Tanpa Masa Berlaku</p>
          <p className="mt-0.5 text-emerald-800">
            Sistem tidak lagi menggunakan token yang berganti atau kedaluwarsa. Unduh atau cetak kartu di bawah agar guru cukup memindai QR Code pribadinya setiap hari (Datang {db.pengaturan.jamMasuk}–{db.pengaturan.jamMasukSelesai || '09:00'} · Pulang {db.pengaturan.jamPulang}–{db.pengaturan.jamPulangSelesai || '16:00'} WITA).
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="no-print relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, ID Guru, NIP, atau mapel..."
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
      </div>

      {/* Cards Grid */}
      {filteredGuru.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Tidak ada data guru yang cocok dengan pencarian Anda.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGuru.map((g) => (
            <div
              key={g.guruId}
              className="print-break-inside-avoid bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-sky-300 truncate">{db.pengaturan.namaSekolah}</p>
                  <p className="text-xs font-bold truncate">Kartu QR Absensi Guru</p>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    g.status === 'AKTIF' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {g.status}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col items-center text-center">
                <Avatar src={g.foto} name={g.nama} size="md" />
                <p className="text-sm font-bold text-slate-900 mt-2.5">{g.nama}</p>
                <p className="text-xs text-slate-500">{g.jabatan}{g.mapel ? ` · ${g.mapel}` : ''}</p>
                {g.nip && <p className="text-[11px] font-mono text-slate-400 mt-0.5">NIP: {g.nip}</p>}

                <div className="mt-4 p-3 border border-slate-200 rounded-xl bg-white">
                  <QRCodeCanvas
                    value={g.guruId.trim().toUpperCase()}
                    size={168}
                    darkColor="#0f172a"
                    onDataUrlReady={(url) =>
                      setQrUrls((prev) => (prev[g.guruId] === url ? prev : { ...prev, [g.guruId]: url }))
                    }
                  />
                </div>

                <p className="font-mono text-sm font-bold text-slate-900 mt-2.5 tracking-wide">
                  {g.guruId.trim().toUpperCase()}
                </p>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5">Permanen · Tanpa Kedaluwarsa</p>

                <div className="no-print mt-4 grid grid-cols-2 gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => handleCopy(g.guruId.trim().toUpperCase())}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    {copiedId === g.guruId.trim().toUpperCase() ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Salin ID
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(g.guruId, g.nama)}
                    disabled={!qrUrls[g.guruId]}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PNG
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
