import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck, Smartphone, QrCode } from 'lucide-react';
import { IMG_LOGIN_HERO } from '../lib/store';

interface Props {
  schoolName: string;
  schoolAddress: string;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
}

export function LoginView({ schoolName, schoolAddress, onLogin }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Masukkan username dan password Anda.');
      return;
    }
    setLoading(true);
    try {
      const res = await onLogin(username, password);
      if (!res.ok) {
        setError(res.error || 'Gagal masuk ke sistem.');
      }
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(role: 'admin' | 'guru') {
    setError('');
    if (role === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('budi.santoso');
      setPassword('guru123');
    }
  }

  return (
    <div className="min-h-screen w-full bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Architectural Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 bg-slate-900 overflow-hidden flex-col justify-between p-10 xl:p-14">
        <img
          src={IMG_LOGIN_HERO}
          alt={schoolName}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/45 to-slate-950/40" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-sky-500 flex items-center justify-center text-white shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white">AbsensiQR Sekolah</span>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium text-sky-300 tracking-wide mb-3">
            Sistem Informasi Kehadiran Guru · Zona Waktu Asia/Makassar
          </p>
          <h1 className="text-3xl xl:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
            Pencatatan kehadiran guru yang akurat, transparan, dan terverifikasi.
          </h1>
          <p className="text-sm xl:text-base text-slate-200 mt-4 leading-relaxed">
            {schoolName} — {schoolAddress}. Setiap guru memindai QR Code lokasi dinamis menggunakan smartphone pribadi dengan validasi waktu server dan radius GPS sekolah.
          </p>

          <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-2 gap-6 text-slate-200">
            <div>
              <div className="flex items-center gap-2 text-white text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                QR Token Dinamis
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Kode berubah otomatis setiap 60 detik untuk mencegah duplikasi foto QR.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-white text-sm font-semibold">
                <Smartphone className="w-4 h-4 text-sky-400" />
                Absensi Personal
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Akses mudah lewat HP guru, terintegrasi penuh dengan Google Sheets & Apps Script.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14 xl:px-20 bg-white">
        <div className="w-full max-w-sm mx-auto">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-lg bg-slate-900 flex items-center justify-center text-sky-400 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <span className="text-base font-bold text-slate-900 tracking-tight">AbsensiQR Sekolah</span>
          </div>

          <p className="text-xs font-medium text-sky-700 mb-1.5">{schoolName}</p>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Masuk ke Portal</h2>
          <p className="text-sm text-slate-500 mt-1.5">
            Gunakan akun administrator atau akun guru Anda untuk mengakses sistem.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: admin atau budi.santoso"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 transition-colors"
                  aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
            </button>
          </form>

          {/* Quick Account Fillers for Evaluation */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-3">Akses cepat akun uji (mode lokal):</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-sky-400 hover:bg-sky-50/50 transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-slate-900">Administrator</p>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">admin / admin123</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('guru')}
                className="text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-sky-400 hover:bg-sky-50/50 transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-slate-900">Guru</p>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">budi.santoso / guru123</p>
              </button>
            </div>
          </div>

          <p className="mt-8 text-[11px] text-slate-400 leading-relaxed">
            Password disimpan dalam format hash SHA-256 bersalt. Sesi berlaku 24 jam.
          </p>
        </div>
      </div>
    </div>
  );
}
