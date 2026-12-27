import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Upload,
  LogIn,
  LogOut,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { DatabaseState, ScanResultPayload, SessionToken } from '../../types';
import {
  formatIndonesianDate,
  getTodayStr,
  getTzShortLabel,
  haversineMeters,
} from '../../lib/time';
import { getStatusMasukLabel } from '../../lib/store';

interface Props {
  db: DatabaseState;
  session: SessionToken;
  clockStr: string;
  onScanSubmit: (
    code: string,
    action: 'MASUK' | 'PULANG',
    coords: { lat: number; lng: number } | null
  ) => Promise<ScanResultPayload>;
}

export function GuruScanView({ db, session, clockStr, onScanSubmit }: Props) {
  const tz = db.pengaturan.zonaWaktu || 'Asia/Makassar';
  const today = getTodayStr(tz);
  const todayRecord = db.absensi.find((a) => a.tanggal === today && a.guruId === session.guruId);

  const defaultAction: 'MASUK' | 'PULANG' = todayRecord?.jamMasuk && !todayRecord?.jamPulang ? 'PULANG' : 'MASUK';
  const [actionType, setActionType] = useState<'MASUK' | 'PULANG'>(defaultAction);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ScanResultPayload | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [gpsMessage, setGpsMessage] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActionType(todayRecord?.jamMasuk && !todayRecord?.jamPulang ? 'PULANG' : 'MASUK');
  }, [todayRecord?.jamMasuk, todayRecord?.jamPulang]);

  function refreshGps() {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      setGpsMessage('Browser tidak mendukung geolokasi GPS.');
      return;
    }
    setGpsStatus('loading');
    setGpsMessage('Memeriksa posisi GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        const dist = haversineMeters(next.lat, next.lng, db.pengaturan.schoolLat, db.pengaturan.schoolLng);
        setGpsStatus('ok');
        setGpsMessage(`Jarak ${dist} m dari titik sekolah (batas ${db.pengaturan.radiusSekolah} m)`);
      },
      (err) => {
        setGpsStatus('error');
        setGpsMessage(
          err.code === 1
            ? 'Izin lokasi ditolak oleh browser.'
            : 'Tidak dapat membaca sinyal GPS saat ini.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  useEffect(() => {
    refreshGps();
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError('');
    setResult(null);
    await stopCamera();
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          await handleProcess(decodedText);
        },
        () => {
          // frame decode miss — normal
        }
      );
    } catch {
      setCameraActive(false);
      setCameraError(
        'Kamera tidak dapat diakses. Pastikan halaman dibuka lewat HTTPS dan izin kamera diizinkan (atau unggah gambar QR / masukkan token di bawah).'
      );
    }
  }

  async function handleFileScan(file: File | null) {
    if (!file) return;
    setCameraError('');
    try {
      const tempScanner = new Html5Qrcode('qr-file-temp');
      const decoded = await tempScanner.scanFile(file, true);
      tempScanner.clear();
      await handleProcess(decoded);
    } catch {
      setCameraError('QR Code tidak terbaca pada gambar tersebut. Gunakan gambar QR yang jelas.');
    }
  }

  async function handleProcess(token: string) {
    setSubmitting(true);
    try {
      const res = await onScanSubmit(token, actionType, coords);
      setResult(res);
      if (res.ok) setManualToken('');
    } finally {
      setSubmitting(false);
    }
  }

  const distNow = coords
    ? haversineMeters(coords.lat, coords.lng, db.pengaturan.schoolLat, db.pengaturan.schoolLng)
    : null;
  const activeLocalToken = [...db.qrTokens].reverse().find((t) => t.status === 'AKTIF' && t.tokenPlain);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header Status */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">{formatIndonesianDate(today)}</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Scan QR Absensi</h1>
          <p className="text-sm text-slate-500 mt-1">
            Halo, <span className="font-semibold text-slate-800">{session.nama}</span>
          </p>
        </div>
        <div className="font-mono tabular-nums text-lg font-bold text-slate-900 bg-white border border-slate-200 px-4 py-2 rounded-lg self-start sm:self-auto whitespace-nowrap">
          {clockStr} <span className="text-xs font-medium text-slate-500">{getTzShortLabel(tz)}</span>
        </div>
      </div>

      {/* Today's Personal Attendance Strip */}
      <div className="grid grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-4">
          <p className="text-[11px] text-slate-500">Jam Masuk</p>
          <p className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {todayRecord?.jamMasuk || '--:--'}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-[11px] text-slate-500">Jam Pulang</p>
          <p className="text-lg font-mono font-bold tabular-nums text-slate-900 mt-0.5">
            {todayRecord?.jamPulang || '--:--'}
          </p>
        </div>
        <div className="bg-white p-4">
          <p className="text-[11px] text-slate-500">Status Hari Ini</p>
          <p
            className={`text-sm sm:text-base font-bold mt-1 ${
              !todayRecord
                ? 'text-slate-400'
                : todayRecord.statusMasuk === 'TEPAT_WAKTU'
                  ? 'text-emerald-700'
                  : todayRecord.statusMasuk === 'TERLAMBAT'
                    ? 'text-amber-700'
                    : 'text-sky-700'
            }`}
          >
            {todayRecord ? getStatusMasukLabel(todayRecord.statusMasuk) : 'Belum Absen'}
          </p>
        </div>
      </div>

      {/* Jadwal Aktif Absensi */}
      <div className="px-4 py-2.5 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          Jadwal: {db.pengaturan.hariKerja.length === 7 ? 'Aktif Setiap Hari (Sen–Min)' : 'Sesuai Hari Kerja Sekolah'}
        </span>
        <span className="font-mono tabular-nums font-medium">
          Datang {db.pengaturan.jamMasuk}–{db.pengaturan.jamMasukSelesai || '09:00'} · Pulang {db.pengaturan.jamPulang}–{db.pengaturan.jamPulangSelesai || '16:00'} {getTzShortLabel(tz)}
        </span>
      </div>

      {/* Action Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => { setActionType('MASUK'); setResult(null); }}
            className={`inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              actionType === 'MASUK' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="w-4 h-4" />
            Absensi Masuk
          </button>
          <button
            type="button"
            onClick={() => { setActionType('PULANG'); setResult(null); }}
            className={`inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              actionType === 'PULANG' ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogOut className="w-4 h-4" />
            Absensi Pulang
          </button>
        </div>

        {/* GPS Validation Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
          <div className="flex items-center gap-2 text-slate-700 min-w-0">
            <MapPin
              className={`w-4 h-4 shrink-0 ${
                !db.pengaturan.validasiGPS
                  ? 'text-slate-400'
                  : gpsStatus === 'ok' && distNow !== null && distNow <= db.pengaturan.radiusSekolah
                    ? 'text-emerald-600'
                    : gpsStatus === 'error'
                      ? 'text-amber-600'
                      : 'text-sky-600'
              }`}
            />
            <span className="truncate">
              {db.pengaturan.validasiGPS ? (
                gpsMessage || 'Validasi lokasi GPS aktif.'
              ) : (
                'Validasi GPS sedang dinonaktifkan oleh administrator.'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={refreshGps}
            className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${gpsStatus === 'loading' ? 'animate-spin' : ''}`} />
            Perbarui GPS
          </button>
        </div>

        {/* Scanner Area */}
        <div className="space-y-3">
          <div id="qr-reader" className={cameraActive ? 'w-full overflow-hidden rounded-xl' : 'hidden'} />
          <div id="qr-file-temp" className="hidden" />

          {!cameraActive && (
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center text-center bg-slate-50/50">
              <div className="w-12 h-12 rounded-full bg-slate-900 text-sky-400 flex items-center justify-center mb-3">
                <Camera className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">Arahkan kamera ke QR Code Lokasi Sekolah</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Gunakan layar kiosk QR yang ditampilkan di ruang guru atau lobi sekolah. Token berubah setiap {db.pengaturan.masaBerlakuQR} detik.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Aktifkan Kamera QR
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Unggah Foto QR
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileScan(e.target.files?.[0] || null)}
                />
              </div>
            </div>
          )}

          {cameraActive && (
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              Hentikan Kamera
            </button>
          )}

          {cameraError && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
              {cameraError}
            </div>
          )}
        </div>

        {/* Result Confirmation Receipt */}
        {result && (
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 ${
              result.ok ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
            }`}
          >
            {result.ok ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
            )}
            <div className="text-xs leading-relaxed">
              <p className={`text-sm font-bold ${result.ok ? 'text-emerald-900' : 'text-rose-900'}`}>
                {result.message}
              </p>
              {result.timestamp && (
                <p className="font-mono font-semibold text-slate-800 mt-1">
                  {result.tanggal} · {result.timestamp} {getTzShortLabel(tz)}
                  {result.statusLabel ? ` · ${result.statusLabel}` : ''}
                </p>
              )}
              {result.detail && <p className="text-slate-700 mt-1">{result.detail}</p>}
            </div>
          </div>
        )}

        {/* Manual Token Input Fallback */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="manual-qr-token" className="text-xs font-semibold text-slate-700">
              Input Token QR Manual (jika kamera terhalang iframe/desktop)
            </label>
            {db.pengaturan.apiMode === 'LOCAL' && activeLocalToken?.tokenPlain && (
              <button
                type="button"
                onClick={() => setManualToken(activeLocalToken.tokenPlain || '')}
                className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 cursor-pointer whitespace-nowrap"
              >
                Isi Token Aktif
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              id="manual-qr-token"
              type="text"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="SCHQR-XXXX-XXXX"
              className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
            />
            <button
              type="button"
              disabled={!manualToken.trim() || submitting}
              onClick={() => void handleProcess(manualToken)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg whitespace-nowrap cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Kirim Absensi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
