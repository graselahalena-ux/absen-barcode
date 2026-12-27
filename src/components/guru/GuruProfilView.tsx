import { useState, type FormEvent } from 'react';
import { Download, Printer, KeyRound, Smartphone } from 'lucide-react';
import type { DatabaseState, SessionToken } from '../../types';
import { Avatar } from '../Avatar';
import { QRCodeCanvas } from '../QRCodeCanvas';
import { getBrowserDeviceInfo } from '../../lib/crypto';

interface Props {
  db: DatabaseState;
  session: SessionToken;
  onChangePassword: (oldPass: string, newPass: string) => Promise<{ ok: boolean; message: string }>;
}

export function GuruProfilView({ db, session, onChangePassword }: Props) {
  const guru = db.guru.find((g) => g.guruId === session.guruId);
  const [qrUrl, setQrUrl] = useState('');
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const device = getBrowserDeviceInfo();

  async function handlePw(e: FormEvent) {
    e.preventDefault();
    if (newPass.length < 6) {
      setPwMsg({ ok: false, text: 'Password baru minimal 6 karakter.' });
      return;
    }
    const res = await onChangePassword(oldPass, newPass);
    setPwMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setOldPass('');
      setNewPass('');
    }
  }

  function handleDownloadQr() {
    if (!qrUrl || !guru) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `Kartu-QR-${guru.guruId}.png`;
    link.click();
  }

  if (!guru) {
    return <p className="text-sm text-slate-500">Data profil guru tidak ditemukan.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="no-print pb-5 border-b border-slate-200">
        <p className="text-xs font-medium text-slate-500">Akun Pribadi · {guru.guruId}</p>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Profil & Kartu QR Identitas</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Personal Details */}
        <div className="no-print lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
              <Avatar src={guru.foto} name={guru.nama} size="xl" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">{guru.nama}</h2>
                <p className="text-sm text-slate-500">{guru.jabatan} · {guru.mapel}</p>
                <p className="text-xs font-mono text-slate-400 mt-1">NIP: {guru.nip || '-'}</p>
              </div>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              {[
                ['Username Login', session.username],
                ['ID Guru', guru.guruId],
                ['Jenis Kelamin', guru.jenisKelamin],
                ['Email', guru.email || '-'],
                ['Nomor HP', guru.noHp || '-'],
                ['Alamat', guru.alamat || '-'],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5 flex justify-between gap-4">
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="text-xs font-medium text-slate-900 text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <KeyRound className="w-4 h-4 text-sky-600" />
              <h2 className="text-base font-bold text-slate-900">Ubah Password Akun</h2>
            </div>
            <form onSubmit={handlePw} className="space-y-3">
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder="Password saat ini"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="password"
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Password baru (min. 6 karakter)"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {pwMsg && (
                <p className={`text-xs ${pwMsg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{pwMsg.text}</p>
              )}
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Simpan Password Baru
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-slate-500 shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">Perangkat Saat Ini: {device.name}</p>
              <p className="font-mono text-slate-500 mt-0.5">ID Perangkat: {device.fingerprint}</p>
            </div>
          </div>
        </div>

        {/* Printable Personal QR ID Card */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden text-center print-break-inside-avoid">
            <div className="bg-slate-900 text-white px-5 py-4">
              <p className="text-[11px] font-medium text-sky-300">{db.pengaturan.namaSekolah}</p>
              <p className="text-sm font-bold mt-0.5">Kartu Identitas QR Guru</p>
            </div>
            <div className="p-6 flex flex-col items-center">
              <Avatar src={guru.foto} name={guru.nama} size="lg" />
              <p className="text-base font-bold text-slate-900 mt-3">{guru.nama}</p>
              <p className="text-xs text-slate-500">{guru.mapel} · {guru.jabatan}</p>
              <div className="mt-5 p-3 border border-slate-200 rounded-xl bg-white">
                <QRCodeCanvas value={guru.guruId.trim().toUpperCase()} size={184} onDataUrlReady={setQrUrl} />
              </div>
              <p className="font-mono text-xs font-semibold text-slate-800 mt-2.5">{guru.guruId.trim().toUpperCase()}</p>
              <p className="text-[11px] text-emerald-700 font-medium mt-0.5">Permanen · Tidak Kedaluwarsa</p>
              <div className="no-print mt-5 grid grid-cols-2 gap-2.5 w-full">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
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
        </div>
      </div>
    </div>
  );
}
