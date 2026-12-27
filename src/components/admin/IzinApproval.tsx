import { useMemo, useState } from 'react';
import { Check, X, Paperclip, FileText } from 'lucide-react';
import type { DatabaseState, IzinRecord, StatusPersetujuan } from '../../types';
import { formatShortDate } from '../../lib/time';
import { getStatusIzinLabel } from '../../lib/store';
import { Avatar } from '../Avatar';

interface Props {
  db: DatabaseState;
  onUpdateStatus: (izinId: string, status: StatusPersetujuan, catatanAdmin: string) => void;
}

export function IzinApproval({ db, onUpdateStatus }: Props) {
  const [filter, setFilter] = useState<'ALL' | StatusPersetujuan>('ALL');
  const [reviewing, setReviewing] = useState<{ izin: IzinRecord; action: 'DISETUJUI' | 'DITOLAK'; note: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ title: string; url: string } | null>(null);

  const items = useMemo(() => {
    return db.izin
      .filter((i) => (filter === 'ALL' ? true : i.statusPersetujuan === filter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.izin, filter]);

  const counts = useMemo(() => {
    return {
      all: db.izin.length,
      pending: db.izin.filter((i) => i.statusPersetujuan === 'MENUNGGU').length,
      approved: db.izin.filter((i) => i.statusPersetujuan === 'DISETUJUI').length,
      rejected: db.izin.filter((i) => i.statusPersetujuan === 'DITOLAK').length,
    };
  }, [db.izin]);

  function handleConfirm() {
    if (!reviewing) return;
    onUpdateStatus(reviewing.izin.izinId, reviewing.action, reviewing.note.trim());
    setReviewing(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Pengajuan Ketidakhadiran · Sheet IZIN</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Manajemen Izin & Cuti</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tinjau pengajuan sakit, izin pribadi, dinas luar, atau cuti dari guru. Persetujuan otomatis memperbarui rekap kehadiran.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {[
            { id: 'ALL', label: `Semua (${counts.all})` },
            { id: 'MENUNGGU', label: `Menunggu (${counts.pending})` },
            { id: 'DISETUJUI', label: `Disetujui (${counts.approved})` },
            { id: 'DITOLAK', label: `Ditolak (${counts.rejected})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'ALL' | StatusPersetujuan)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
            Tidak ada pengajuan izin pada kategori ini.
          </div>
        ) : (
          items.map((item) => {
            const guru = db.guru.find((g) => g.guruId === item.guruId);
            const statusCls =
              item.statusPersetujuan === 'DISETUJUI'
                ? 'text-emerald-700'
                : item.statusPersetujuan === 'DITOLAK'
                  ? 'text-rose-700'
                  : 'text-amber-700';

            return (
              <div key={item.izinId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <Avatar src={guru?.foto} name={item.namaGuru} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900 text-sm">{item.namaGuru}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.jenisIzin}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${statusCls}`}>{getStatusIzinLabel(item.statusPersetujuan)}</span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-1">
                      {item.izinId} · {formatShortDate(item.tanggalMulai)}
                      {item.tanggalSelesai !== item.tanggalMulai ? ` s.d. ${formatShortDate(item.tanggalSelesai)}` : ''}
                    </p>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed">{item.keterangan}</p>

                    {item.lampiranNama && (
                      <div className="mt-2.5">
                        {item.lampiranDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewUrl({ title: item.lampiranNama, url: item.lampiranDataUrl })}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            Lihat lampiran: {item.lampiranNama}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <FileText className="w-3.5 h-3.5" />
                            {item.lampiranNama}
                          </span>
                        )}
                      </div>
                    )}

                    {item.catatanAdmin && (
                      <p className="mt-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <span className="font-semibold text-slate-800">Catatan Admin:</span> {item.catatanAdmin}
                      </p>
                    )}
                  </div>
                </div>

                {item.statusPersetujuan === 'MENUNGGU' && (
                  <div className="flex items-center gap-2 shrink-0 lg:self-center">
                    <button
                      type="button"
                      onClick={() => setReviewing({ izin: item, action: 'DITOLAK', note: '' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewing({ izin: item, action: 'DISETUJUI', note: '' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Setujui
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Review Decision Modal */}
      {reviewing && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              {reviewing.action === 'DISETUJUI' ? 'Setujui Pengajuan Izin' : 'Tolak Pengajuan Izin'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {reviewing.izin.namaGuru} · {reviewing.izin.jenisIzin} ({formatShortDate(reviewing.izin.tanggalMulai)})
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan Persetujuan Administrator</label>
              <textarea
                rows={3}
                value={reviewing.note}
                onChange={(e) => setReviewing({ ...reviewing, note: e.target.value })}
                placeholder="Tambahkan arahan, instruksi guru pengganti, atau alasan penolakan..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${
                  reviewing.action === 'DISETUJUI' ? 'bg-slate-900 hover:bg-slate-800' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Konfirmasi {reviewing.action === 'DISETUJUI' ? 'Setujui' : 'Tolak'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-slate-900 truncate">{previewUrl.title}</p>
              <button type="button" onClick={() => setPreviewUrl(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewUrl.url.startsWith('data:image/') ? (
              <img src={previewUrl.url} alt={previewUrl.title} className="w-full max-h-[65vh] object-contain rounded-lg border border-slate-200" />
            ) : (
              <p className="text-sm text-slate-600 py-6 text-center">Pratinjau hanya tersedia untuk file gambar.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
