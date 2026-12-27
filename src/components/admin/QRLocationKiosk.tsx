import { useEffect, useState, useRef } from 'react';
import { RefreshCw, Maximize2, Minimize2, Copy, Check, ShieldCheck, MapPin } from 'lucide-react';
import type { DatabaseState, QRTokenRecord } from '../../types';
import { QRCodeCanvas } from '../QRCodeCanvas';
import { formatDateTimeWita, formatIndonesianDate, getTodayStr, getTzShortLabel } from '../../lib/time';

interface Props {
  db: DatabaseState;
  clockStr: string;
  onRotateToken: () => Promise<QRTokenRecord>;
  onToast: (type: 'success' | 'info', title: string, description?: string) => void;
}

export function QRLocationKiosk({ db, clockStr, onRotateToken, onToast }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const ttl = Math.max(15, db.pengaturan.masaBerlakuQR || 60);
  const [activeToken, setActiveToken] = useState<QRTokenRecord | null>(() => {
    const sorted = [...db.qrTokens].reverse();
    return sorted.find((t) => t.status === 'AKTIF' && t.tokenPlain) || null;
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(ttl);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const kioskRef = useRef<HTMLDivElement | null>(null);
  const rotatingRef = useRef(false);

  const triggerRotate = async (manual = false) => {
    if (rotatingRef.current) return;
    rotatingRef.current = true;
    setRotating(true);
    try {
      const next = await onRotateToken();
      setActiveToken(next);
      setSecondsLeft(ttl);
      if (manual) {
        onToast('success', 'Token QR lokasi diperbarui', `Berlaku selama ${ttl} detik ke depan.`);
      }
    } finally {
      rotatingRef.current = false;
      setRotating(false);
    }
  };

  // Ensure a fresh token exists on mount
  useEffect(() => {
    if (!activeToken || new Date(activeToken.expiresAt).getTime() <= Date.now()) {
      void triggerRotate(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown tick & auto-rotation
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!activeToken) return;
      const diffSec = Math.max(0, Math.ceil((new Date(activeToken.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diffSec);
      if (diffSec === 0) {
        void triggerRotate(false);
      }
    }, 500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeToken, ttl]);

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  async function toggleFullscreen() {
    if (!document.fullscreenElement && kioskRef.current?.requestFullscreen) {
      await kioskRef.current.requestFullscreen();
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  }

  function handleCopyToken() {
    if (!activeToken?.tokenPlain) return;
    navigator.clipboard?.writeText(activeToken.tokenPlain);
    setCopied(true);
    onToast('info', 'Token QR disalin', 'Gunakan untuk pengujian input manual di portal guru.');
    window.setTimeout(() => setCopied(false), 1800);
  }

  const progressPct = Math.min(100, Math.max(0, (secondsLeft / ttl) * 100));
  const recentTokens = [...db.qrTokens].reverse().slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Kiosk Absensi Personal · {formatIndonesianDate(getTodayStr(tz))}</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">QR Code Lokasi Sekolah</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tampilkan halaman ini pada tablet atau monitor ruang guru agar setiap guru memindainya menggunakan HP pribadi.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void triggerRotate(true)}
            disabled={rotating}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rotating ? 'animate-spin' : ''}`} />
            Perbarui Token
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}
          </button>
        </div>
      </div>

      {/* Main Kiosk Display Surface */}
      <div
        ref={kioskRef}
        className={`grid grid-cols-1 lg:grid-cols-12 gap-6 ${
          isFullscreen ? 'bg-slate-950 p-10 items-center justify-center min-h-screen' : ''
        }`}
      >
        <div
          className={`${
            isFullscreen ? 'lg:col-span-12 max-w-2xl mx-auto w-full' : 'lg:col-span-7'
          } bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center`}
        >
          <p className="text-xs font-semibold text-sky-700">{db.pengaturan.namaSekolah}</p>
          <h2 className="text-xl font-bold text-slate-900 mt-1">Pindai untuk Absensi Masuk & Pulang</h2>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
            {clockStr} <span className="text-base font-medium text-slate-500">{getTzShortLabel(tz)}</span>
          </p>

          <div className="mt-6 p-4 bg-white border border-slate-200 rounded-2xl inline-block">
            {activeToken?.tokenPlain ? (
              <QRCodeCanvas value={activeToken.tokenPlain} size={isFullscreen ? 320 : 250} darkColor="#0f172a" />
            ) : (
              <div className="w-[250px] h-[250px] bg-slate-100 rounded-lg animate-pulse" />
            )}
          </div>

          {/* Countdown bar */}
          <div className="w-full max-w-xs mt-5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-500">Berganti otomatis dalam</span>
              <span className={`font-mono font-semibold tabular-nums ${secondsLeft <= 10 ? 'text-rose-600' : 'text-slate-900'}`}>
                {secondsLeft} detik
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${secondsLeft <= 10 ? 'bg-rose-500' : 'bg-sky-600'}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Active Token String for testing */}
          {activeToken?.tokenPlain && (
            <div className="mt-5 flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg max-w-full">
              <code className="text-xs font-mono text-slate-700 truncate">{activeToken.tokenPlain}</code>
              <button
                type="button"
                onClick={handleCopyToken}
                className="text-slate-500 hover:text-slate-900 p-1 rounded transition-colors shrink-0 cursor-pointer"
                title="Salin token untuk pengujian"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}

          {isFullscreen && (
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="mt-6 text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
            >
              Kembali ke Dashboard Admin
            </button>
          )}
        </div>

        {/* Side Security & Recent Token Log */}
        {!isFullscreen && (
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h3 className="text-base font-semibold text-slate-900">Mekanisme Validasi Kehadiran</h3>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">Token Sementara ({ttl} detik)</p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      Hanya hash SHA-256 token yang disimpan di sheet <code className="font-mono text-slate-700">QR_TOKEN</code>. Foto QR lama otomatis ditolak.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Validasi GPS {db.pengaturan.validasiGPS ? `Aktif (${db.pengaturan.radiusSekolah} m)` : 'Nonaktif'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      Titik sekolah: <span className="font-mono">{db.pengaturan.schoolLat.toFixed(5)}, {db.pengaturan.schoolLng.toFixed(5)}</span>. Dapat diubah di menu Pengaturan.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex-1">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Riwayat Token QR (Sheet QR_TOKEN)</h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto thin-scroll">
                {recentTokens.map((t) => {
                  const isActive = t.tokenId === activeToken?.tokenId && new Date(t.expiresAt).getTime() > Date.now();
                  return (
                    <div key={t.tokenId} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-mono font-medium text-slate-900 truncate">{t.tokenId}</p>
                        <p className="text-slate-500 font-mono truncate">{formatDateTimeWita(t.createdAt, tz)}</p>
                      </div>
                      <span className={`font-semibold whitespace-nowrap ${isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {isActive ? 'Aktif' : 'Kedaluwarsa'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
