import { useState, type FormEvent } from 'react';
import { Send, Paperclip } from 'lucide-react';
import type { DatabaseState, JenisIzin, SessionToken } from '../../types';
import { formatShortDate, getTodayStr } from '../../lib/time';
import { getStatusIzinLabel } from '../../lib/store';

interface Props {
  db: DatabaseState;
  session: SessionToken;
  onSubmitIzin: (payload: {
    tanggalMulai: string;
    tanggalSelesai: string;
    jenisIzin: JenisIzin;
    keterangan: string;
    lampiranNama: string;
    lampiranDataUrl: string;
  }) => void;
}

export function GuruIzinView({ db, session, onSubmitIzin }: Props) {
  const today = getTodayStr(db.pengaturan.zonaWaktu);
  const [tanggalMulai, setTanggalMulai] = useState(today);
  const [tanggalSelesai, setTanggalSelesai] = useState(today);
  const [jenisIzin, setJenisIzin] = useState<JenisIzin>('Sakit');
  const [keterangan, setKeterangan] = useState('');
  const [lampiranNama, setLampiranNama] = useState('');
  const [lampiranDataUrl, setLampiranDataUrl] = useState('');

  const myIzin = db.izin
    .filter((i) => i.guruId === session.guruId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function handleFile(file: File | null) {
    if (!file) return;
    setLampiranNama(file.name);
    if (file.type.startsWith('image/') && file.size <= 450 * 1024) {
      const reader = new FileReader();
      reader.onload = () => setLampiranDataUrl(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setLampiranDataUrl('');
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!keterangan.trim()) return;
    onSubmitIzin({
      tanggalMulai,
      tanggalSelesai: tanggalSelesai < tanggalMulai ? tanggalMulai : tanggalSelesai,
      jenisIzin,
      keterangan: keterangan.trim(),
      lampiranNama,
      lampiranDataUrl,
    });
    setKeterangan('');
    setLampiranNama('');
    setLampiranDataUrl('');
  }

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">Formulir Ketidakhadiran · Sheet IZIN</p>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Pengajuan Izin & Sakit</h1>
        <p className="text-sm text-slate-500 mt-1">
          Ajukan permohonan sakit, izin pribadi, dinas luar, atau cuti beserta keterangan dan lampiran pendukung.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
          <h2 className="text-base font-bold text-slate-900">Buat Pengajuan Baru</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Izin</label>
            <select
              value={jenisIzin}
              onChange={(e) => setJenisIzin(e.target.value as JenisIzin)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Sakit">Sakit</option>
              <option value="Izin pribadi">Izin pribadi</option>
              <option value="Dinas luar">Dinas luar</option>
              <option value="Cuti">Cuti</option>
              <option value="Keperluan lainnya">Keperluan lainnya</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={tanggalSelesai}
                min={tanggalMulai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Keterangan / Alasan</label>
            <textarea
              rows={3}
              required
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Jelaskan alasan izin atau tugas dinas luar..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lampiran Dokumen / Surat Dokter (opsional)</label>
            <label className="flex items-center gap-2 px-3 py-2.5 border border-dashed border-slate-300 rounded-lg text-xs text-slate-600 hover:bg-slate-50 cursor-pointer">
              <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">{lampiranNama || 'Pilih file gambar atau PDF...'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Kirim Pengajuan
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Status Pengajuan Saya</h2>
          {myIzin.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Anda belum pernah mengirimkan pengajuan izin.
            </div>
          ) : (
            myIzin.map((item) => (
              <div key={item.izinId} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{item.jenisIzin}</span>
                  <span
                    className={`font-semibold ${
                      item.statusPersetujuan === 'DISETUJUI'
                        ? 'text-emerald-700'
                        : item.statusPersetujuan === 'DITOLAK'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {getStatusIzinLabel(item.statusPersetujuan)}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500">
                  {formatShortDate(item.tanggalMulai)}
                  {item.tanggalSelesai !== item.tanggalMulai ? ` s.d. ${formatShortDate(item.tanggalSelesai)}` : ''}
                </p>
                <p className="text-sm text-slate-700">{item.keterangan}</p>
                {item.lampiranNama && <p className="text-xs text-slate-500">Lampiran: {item.lampiranNama}</p>}
                {item.catatanAdmin && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="font-semibold text-slate-800">Catatan Admin:</span> {item.catatanAdmin}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
