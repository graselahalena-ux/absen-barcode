import { useState, type FormEvent } from 'react';
import { Save, MapPin, Plus, Trash2, Smartphone, RotateCcw } from 'lucide-react';
import type { DatabaseState, DeviceStatus, PengaturanConfig } from '../../types';
import { formatShortDate } from '../../lib/time';

interface Props {
  db: DatabaseState;
  onSavePengaturan: (cfg: PengaturanConfig) => void;
  onAddHoliday: (tanggal: string, namaLibur: string, keterangan: string) => void;
  onDeleteHoliday: (liburId: string) => void;
  onUpdateDeviceStatus: (deviceId: string, status: DeviceStatus) => void;
  onResetDemoData: () => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const DAYS = [
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
  { id: 7, label: 'Min' },
];

export function PengaturanView({
  db,
  onSavePengaturan,
  onAddHoliday,
  onDeleteHoliday,
  onUpdateDeviceStatus,
  onResetDemoData,
  onToast,
}: Props) {
  const [form, setForm] = useState<PengaturanConfig>({ ...db.pengaturan });
  const [holDate, setHolDate] = useState('');
  const [holName, setHolName] = useState('');
  const [holNote, setHolNote] = useState('');
  const [locLoading, setLocLoading] = useState(false);

  function toggleDay(dayId: number) {
    const exists = form.hariKerja.includes(dayId);
    const next = exists ? form.hariKerja.filter((d) => d !== dayId) : [...form.hariKerja, dayId].sort();
    setForm({ ...form, hariKerja: next });
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      onToast('error', 'GPS tidak didukung', 'Perangkat atau browser Anda tidak menyediakan akses geolokasi.');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          schoolLat: Number(pos.coords.latitude.toFixed(6)),
          schoolLng: Number(pos.coords.longitude.toFixed(6)),
        }));
        setLocLoading(false);
        onToast('success', 'Koordinat sekolah diperbarui', 'Jangan lupa klik Simpan Pengaturan.');
      },
      () => {
        setLocLoading(false);
        onToast('error', 'Gagal mengambil lokasi', 'Pastikan izin lokasi browser diaktifkan.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSavePengaturan(form);
  }

  function handleAddHoliday(e: FormEvent) {
    e.preventDefault();
    if (!holDate || !holName.trim()) return;
    onAddHoliday(holDate, holName.trim(), holNote.trim() || 'Libur Sekolah');
    setHolDate('');
    setHolName('');
    setHolNote('');
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">Konfigurasi Sistem · Sheet PENGATURAN, HARI_LIBUR & DEVICE</p>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Pengaturan Sekolah & Absensi</h1>
        <p className="text-sm text-slate-500 mt-1">
          Atur jam masuk, toleransi keterlambatan, validasi radius GPS, masa berlaku QR Code, serta kalender hari libur.
        </p>
      </div>

      {/* Main Config Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
            <input
              type="text"
              value={form.namaSekolah}
              onChange={(e) => setForm({ ...form, namaSekolah: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Sekolah</label>
            <input
              type="text"
              value={form.alamatSekolah}
              onChange={(e) => setForm({ ...form, alamatSekolah: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Jadwal Absensi & Zona Waktu</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Datang Mulai</label>
              <input
                type="time"
                value={form.jamMasuk}
                onChange={(e) => setForm({ ...form, jamMasuk: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Datang Selesai</label>
              <input
                type="time"
                value={form.jamMasukSelesai || '09:00'}
                onChange={(e) => setForm({ ...form, jamMasukSelesai: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Terlambat</label>
              <input
                type="time"
                value={form.batasTerlambat}
                onChange={(e) => setForm({ ...form, batasTerlambat: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pulang Mulai</label>
              <input
                type="time"
                value={form.jamPulang}
                onChange={(e) => setForm({ ...form, jamPulang: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pulang Selesai</label>
              <input
                type="time"
                value={form.jamPulangSelesai || '16:00'}
                onChange={(e) => setForm({ ...form, jamPulangSelesai: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Zona Waktu</label>
              <select
                value={form.zonaWaktu}
                onChange={(e) => setForm({ ...form, zonaWaktu: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-2">Hari Kerja Aktif (pilih semua untuk setiap hari)</label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const active = form.hariKerja.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      active ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Keamanan QR Code & Validasi Lokasi GPS</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Masa Berlaku Token QR (detik)</label>
              <input
                type="number"
                min={15}
                max={600}
                value={form.masaBerlakuQR}
                onChange={(e) => setForm({ ...form, masaBerlakuQR: Number(e.target.value) || 60 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Radius Maksimal GPS (meter)</label>
              <input
                type="number"
                min={20}
                max={5000}
                value={form.radiusSekolah}
                onChange={(e) => setForm({ ...form, radiusSekolah: Number(e.target.value) || 150 })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude Sekolah</label>
              <input
                type="number"
                step="0.000001"
                value={form.schoolLat}
                onChange={(e) => setForm({ ...form, schoolLat: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude Sekolah</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.000001"
                  value={form.schoolLng}
                  onChange={(e) => setForm({ ...form, schoolLng: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={locLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {locLoading ? '...' : 'Lokasi Saat Ini'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-1">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.validasiGPS}
                onChange={(e) => setForm({ ...form, validasiGPS: e.target.checked })}
                className="w-4 h-4 accent-slate-900 rounded"
              />
              Aktifkan validasi radius GPS saat absensi
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.verifikasiPerangkat}
                onChange={(e) => setForm({ ...form, verifikasiPerangkat: e.target.checked })}
                className="w-4 h-4 accent-slate-900 rounded"
              />
              Terapkan pembatasan perangkat yang diblokir
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void onResetDemoData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data Awal Lokal
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Kalender Hari Libur */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Kalender Hari Libur Sekolah (Sheet HARI_LIBUR)</h2>
          <p className="text-xs text-slate-500 mt-0.5">Absensi QR otomatis ditutup pada tanggal yang terdaftar di sini.</p>
        </div>

        <form onSubmit={handleAddHoliday} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="date"
            value={holDate}
            onChange={(e) => setHolDate(e.target.value)}
            required
            className="sm:col-span-3 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={holName}
            onChange={(e) => setHolName(e.target.value)}
            required
            placeholder="Nama hari libur"
            className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={holNote}
            onChange={(e) => setHolNote(e.target.value)}
            placeholder="Keterangan (opsional)"
            className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah
          </button>
        </form>

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {db.hariLibur.map((h) => (
            <div key={h.liburId} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-slate-900">{h.namaLibur}</p>
                <p className="text-xs text-slate-500 font-mono">{formatShortDate(h.tanggal)} · {h.keterangan}</p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteHoliday(h.liburId)}
                className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                title="Hapus hari libur"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Perangkat Terdaftar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-sky-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">Perangkat Guru Terdaftar (Sheet DEVICE)</h2>
            <p className="text-xs text-slate-500">Opsional — gunakan dengan kebijakan privasi sekolah yang jelas.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-6">Guru</th>
                <th className="py-2.5 px-4">Nama Perangkat</th>
                <th className="py-2.5 px-4">Fingerprint</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-6 text-right">Ubah Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.devices.map((d) => (
                <tr key={d.deviceId}>
                  <td className="py-3 px-6 font-medium text-slate-900 whitespace-nowrap">{d.namaGuru}</td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{d.deviceName}</td>
                  <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">{d.deviceFingerprint}</td>
                  <td
                    className={`py-3 px-4 font-semibold whitespace-nowrap ${
                      d.status === 'AKTIF' ? 'text-emerald-700' : d.status === 'DIBLOKIR' ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {d.status === 'AKTIF' ? 'Aktif' : d.status === 'DIBLOKIR' ? 'Diblokir' : 'Menunggu'}
                  </td>
                  <td className="py-3 px-6 text-right whitespace-nowrap">
                    <select
                      value={d.status}
                      onChange={(e) => onUpdateDeviceStatus(d.deviceId, e.target.value as DeviceStatus)}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="AKTIF">Aktif</option>
                      <option value="MENUNGGU">Menunggu</option>
                      <option value="DIBLOKIR">Blokir</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
