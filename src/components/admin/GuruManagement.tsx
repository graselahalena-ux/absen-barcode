import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Pencil, Trash2, QrCode, Eye, X, Download, Printer } from 'lucide-react';
import type { AccountStatus, DatabaseState, GuruRecord, JenisKelamin } from '../../types';
import { Avatar } from '../Avatar';
import { QRCodeCanvas } from '../QRCodeCanvas';

interface Props {
  db: DatabaseState;
  onSaveGuru: (guru: GuruRecord, isNew: boolean, customPassword?: string) => Promise<void>;
  onDeleteGuru: (guruId: string) => void;
}

const EMPTY_FORM: GuruRecord = {
  guruId: '',
  nip: '',
  nama: '',
  jenisKelamin: 'Laki-laki',
  jabatan: 'Guru Mata Pelajaran',
  mapel: '',
  noHp: '',
  email: '',
  alamat: '',
  foto: '',
  status: 'AKTIF',
};

export function GuruManagement({ db, onSaveGuru, onDeleteGuru }: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [jabatanFilter, setJabatanFilter] = useState('ALL');
  const [modalMode, setModalMode] = useState<'none' | 'add' | 'edit' | 'detail' | 'qr'>('none');
  const [selected, setSelected] = useState<GuruRecord | null>(null);
  const [form, setForm] = useState<GuruRecord>(EMPTY_FORM);
  const [newPassword, setNewPassword] = useState('guru123');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<GuruRecord | null>(null);

  const jabatanOptions = useMemo(() => {
    const set = new Set(db.guru.map((g) => g.jabatan).filter(Boolean));
    return Array.from(set).sort();
  }, [db.guru]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.guru.filter((g) => {
      if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
      if (jabatanFilter !== 'ALL' && g.jabatan !== jabatanFilter) return false;
      if (q) {
        const hay = `${g.guruId} ${g.nip} ${g.nama} ${g.mapel} ${g.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.guru, search, statusFilter, jabatanFilter]);

  function openAdd() {
    const maxNum = db.guru.reduce((acc, g) => {
      const m = g.guruId.match(/(\d+)$/);
      return m ? Math.max(acc, parseInt(m[1], 10)) : acc;
    }, 0);
    setForm({ ...EMPTY_FORM, guruId: `GR-${String(maxNum + 1).padStart(3, '0')}` });
    setNewPassword('guru123');
    setModalMode('add');
  }

  function openEdit(g: GuruRecord) {
    setForm({ ...g });
    setNewPassword('');
    setModalMode('edit');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.nama.trim() || !form.guruId.trim()) return;
    await onSaveGuru(form, modalMode === 'add', newPassword.trim() || undefined);
    setModalMode('none');
  }

  function handleDownloadQr() {
    if (!qrDataUrl || !selected) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR-${selected.guruId}-${selected.nama.replace(/\s+/g, '_')}.png`;
    link.click();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Manajemen Kepegawaian · Sheet GURU & USERS</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Data Guru & Kartu QR</h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola profil guru, akun login otomatis, serta cetak kartu identitas QR Code unik masing-masing guru.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Guru
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="no-print flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIP, ID guru, atau mata pelajaran..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'AKTIF', 'NONAKTIF'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'ALL' ? 'Semua' : s === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
              </button>
            ))}
          </div>

          <select
            value={jabatanFilter}
            onChange={(e) => setJabatanFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          >
            <option value="ALL">Semua Jabatan</option>
            {jabatanOptions.map((j) => (
              <option key={j} value={j}>{j}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Guru</th>
                <th className="py-3 px-4">NIP / NUPTK</th>
                <th className="py-3 px-4">Jabatan & Mapel</th>
                <th className="py-3 px-4">Kontak</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-slate-500">
                    Tidak ada data guru yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.guruId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <Avatar src={g.foto} name={g.nama} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{g.nama}</p>
                          <p className="text-xs font-mono text-slate-500">{g.guruId} · {g.jenisKelamin}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                      {g.nip || '-'}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-slate-800 whitespace-nowrap">{g.jabatan}</p>
                      <p className="text-slate-500 whitespace-nowrap">{g.mapel}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-mono text-slate-700 whitespace-nowrap">{g.noHp || '-'}</p>
                      <p className="text-slate-500 truncate max-w-[180px]">{g.email || '-'}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span className={g.status === 'AKTIF' ? 'text-emerald-700' : 'text-slate-400'}>
                        {g.status === 'AKTIF' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => { setSelected(g); setModalMode('qr'); }}
                          className="p-1.5 text-slate-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                          title="Lihat & Cetak QR Code"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setSelected(g); setModalMode('detail'); }}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Detail Profil"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Edit Data"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(g)}
                          className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Hapus Guru"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-500">
          Menampilkan <span className="font-semibold text-slate-700 tabular-nums">{filtered.length}</span> dari <span className="font-semibold text-slate-700 tabular-nums">{db.guru.length}</span> guru terdaftar
        </div>
      </div>

      {/* Add / Edit Modal */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {modalMode === 'add' ? 'Tambah Data Guru Baru' : 'Edit Data Guru'}
              </h2>
              <button type="button" onClick={() => setModalMode('none')} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto thin-scroll space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="ID Guru" value={form.guruId} onChange={(v) => setForm({ ...form, guruId: v })} disabled={modalMode === 'edit'} required />
                <Field label="NIP / NUPTK" value={form.nip} onChange={(v) => setForm({ ...form, nip: v })} />
                <Field label="Nama Lengkap" value={form.nama} onChange={(v) => setForm({ ...form, nama: v })} required className="sm:col-span-2" />
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select
                    value={form.jenisKelamin}
                    onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as JenisKelamin })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status Kepegawaian</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as AccountStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="AKTIF">Aktif</option>
                    <option value="NONAKTIF">Nonaktif</option>
                  </select>
                </div>
                <Field label="Jabatan" value={form.jabatan} onChange={(v) => setForm({ ...form, jabatan: v })} required />
                <Field label="Mata Pelajaran" value={form.mapel} onChange={(v) => setForm({ ...form, mapel: v })} required />
                <Field label="Nomor HP / WhatsApp" value={form.noHp} onChange={(v) => setForm({ ...form, noHp: v })} />
                <Field label="Email Sekolah" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
                <Field label="Alamat" value={form.alamat} onChange={(v) => setForm({ ...form, alamat: v })} className="sm:col-span-2" />
                <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                  <Field
                    label={modalMode === 'add' ? 'Password Awal Akun Login Guru' : 'Reset Password (kosongkan jika tidak diubah)'}
                    type="text"
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder={modalMode === 'add' ? 'guru123' : 'Kosongkan jika tetap'}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Username otomatis diambil dari prefix email atau ID Guru ({(form.email ? form.email.split('@')[0] : form.guruId).toLowerCase()}).
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalMode('none')}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Simpan Data Guru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {modalMode === 'detail' && selected && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Avatar src={selected.foto} name={selected.nama} size="lg" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">{selected.nama}</h2>
                  <p className="text-xs text-slate-500">{selected.jabatan} · {selected.mapel}</p>
                </div>
              </div>
              <button type="button" onClick={() => setModalMode('none')} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="mt-5 divide-y divide-slate-100 text-sm">
              {[
                ['ID Guru', selected.guruId],
                ['NIP / NUPTK', selected.nip || '-'],
                ['Jenis Kelamin', selected.jenisKelamin],
                ['No. HP', selected.noHp || '-'],
                ['Email', selected.email || '-'],
                ['Alamat', selected.alamat || '-'],
                ['Status', selected.status],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 text-xs">{k}</dt>
                  <dd className="text-slate-900 font-medium text-xs text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode('qr')}
                className="px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg cursor-pointer"
              >
                Lihat Kartu QR
              </button>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable QR ID Card Modal */}
      {modalMode === 'qr' && selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl print-reset">
            <div className="no-print flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Kartu Identitas QR Guru</h2>
              <button type="button" onClick={() => setModalMode('none')} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border border-slate-300 rounded-xl overflow-hidden bg-white text-center print-break-inside-avoid">
              <div className="bg-slate-900 text-white px-4 py-3.5">
                <p className="text-[11px] font-medium text-sky-300">{db.pengaturan.namaSekolah}</p>
                <p className="text-xs font-bold tracking-wide mt-0.5">Kartu Identitas Guru</p>
              </div>
              <div className="p-5 flex flex-col items-center">
                <Avatar src={selected.foto} name={selected.nama} size="lg" />
                <p className="text-sm font-bold text-slate-900 mt-3">{selected.nama}</p>
                <p className="text-xs text-slate-500">{selected.jabatan} · {selected.mapel}</p>
                <p className="text-[11px] font-mono text-slate-500 mt-1">NIP: {selected.nip || '-'}</p>

                <div className="mt-4 p-2.5 border border-slate-200 rounded-xl bg-white">
                  <QRCodeCanvas
                    value={`GURU:${selected.guruId}:${selected.nip}`}
                    size={168}
                    onDataUrlReady={setQrDataUrl}
                  />
                </div>
                <p className="text-xs font-mono font-semibold text-slate-800 mt-2">{selected.guruId}</p>
              </div>
            </div>

            <div className="no-print mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh PNG
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Kartu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Data Guru?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Anda yakin ingin menghapus <span className="font-semibold text-slate-900">{confirmDelete.nama}</span> ({confirmDelete.guruId})? Akun login terkait juga akan dihapus.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => { onDeleteGuru(confirmDelete.guruId); setConfirmDelete(null); }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required,
  disabled,
  placeholder,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600"
      />
    </div>
  );
}
