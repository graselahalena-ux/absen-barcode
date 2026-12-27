import { useEffect, useState, useCallback, useRef } from 'react';
import {
  LayoutDashboard,
  QrCode,
  Users,
  ClipboardCheck,
  CalendarOff,
  FileSpreadsheet,
  Settings,
  ScrollText,
  Code2,
  Table2,
  ExternalLink,
  LogOut,
  Menu,
  X,
  ScanLine,
  History,
  UserCircle,
  Loader2,
} from 'lucide-react';
import type {
  AdminRoute,
  DatabaseState,
  DeviceStatus,
  GuruRecord,
  GuruRoute,
  JenisIzin,
  PengaturanConfig,
  ScanResultPayload,
  SessionToken,
  StatusMasuk,
  StatusPersetujuan,
  ToastMessage,
} from './types';
import {
  appendLog,
  authenticateUser,
  buildSeedDatabase,
  createQRTokenRecord,
  izinTypeToStatusMasuk,
  loadDatabaseSync,
  loadSession,
  processQrAttendance,
  saveDatabaseSync,
  saveSession,
} from './lib/store';
import { generateSalt, generateUniqueId, hashPassword } from './lib/crypto';
import { getNowTimeStr, getTzShortLabel } from './lib/time';
import { clearGoogleAccessToken, getGoogleAccessToken } from './lib/googleAuth';
import { SheetsApiError, syncDatabaseToSheets } from './lib/googleSheets';
import { LoginView } from './components/LoginView';
import { ToastContainer } from './components/ToastContainer';
import { Avatar } from './components/Avatar';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { QRLocationKiosk } from './components/admin/QRLocationKiosk';
import { GuruManagement } from './components/admin/GuruManagement';
import { AbsensiMonitoring } from './components/admin/AbsensiMonitoring';
import { IzinApproval } from './components/admin/IzinApproval';
import { LaporanView } from './components/admin/LaporanView';
import { PengaturanView } from './components/admin/PengaturanView';
import { LogsView } from './components/admin/LogsView';
import { GoogleSheetsPanel } from './components/admin/GoogleSheetsPanel';
import { AppsScriptHub } from './components/admin/AppsScriptHub';
import { GuruScanView } from './components/guru/GuruScanView';
import { GuruRiwayatView } from './components/guru/GuruRiwayatView';
import { GuruIzinView } from './components/guru/GuruIzinView';
import { GuruProfilView } from './components/guru/GuruProfilView';

const ADMIN_NAV: Array<{ id: AdminRoute; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'qr-lokasi', label: 'QR Lokasi Sekolah', icon: QrCode },
  { id: 'guru', label: 'Data Guru', icon: Users },
  { id: 'absensi', label: 'Monitoring Absensi', icon: ClipboardCheck },
  { id: 'izin', label: 'Izin & Cuti', icon: CalendarOff },
  { id: 'laporan', label: 'Laporan & Ekspor', icon: FileSpreadsheet },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  { id: 'logs', label: 'Log Aktivitas', icon: ScrollText },
  { id: 'spreadsheet', label: 'Database Spreadsheet', icon: Table2 },
  { id: 'apps-script', label: 'Google Apps Script', icon: Code2 },
];

const GURU_NAV: Array<{ id: GuruRoute; label: string; icon: typeof ScanLine }> = [
  { id: 'scan', label: 'Scan QR', icon: ScanLine },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'izin', label: 'Ajukan Izin', icon: CalendarOff },
  { id: 'profil', label: 'Profil & QR', icon: UserCircle },
];

export default function App() {
  const [db, setDb] = useState<DatabaseState | null>(null);
  const [session, setSession] = useState<SessionToken | null>(() => loadSession());
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('dashboard');
  const [guruRoute, setGuruRoute] = useState<GuruRoute>('scan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [clockStr, setClockStr] = useState(() => getNowTimeStr('Asia/Makassar'));
  const [sheetSyncStatus, setSheetSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const syncTimerRef = useRef<number | null>(null);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateUniqueId('TST');
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Initialize database once
  useEffect(() => {
    let active = true;
    const init = async () => {
      const existing = loadDatabaseSync();
      if (existing) {
        if (active) setDb(existing);
        return;
      }
      const seeded = await buildSeedDatabase();
      saveDatabaseSync(seeded);
      if (active) setDb(seeded);
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  // Real-time zoned clock
  useEffect(() => {
    const tz = db?.pengaturan.zonaWaktu || 'Asia/Makassar';
    setClockStr(getNowTimeStr(tz));
    const id = window.setInterval(() => {
      setClockStr(getNowTimeStr(tz));
    }, 1000);
    return () => window.clearInterval(id);
  }, [db?.pengaturan.zonaWaktu]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const commitDb = useCallback(
    (next: DatabaseState, options?: { skipSheetSync?: boolean }) => {
      saveDatabaseSync(next);
      setDb(next);

      if (options?.skipSheetSync) return;
      const token = getGoogleAccessToken();
      const spreadsheetId = next.pengaturan.spreadsheetId?.trim();
      if (!token || !spreadsheetId) return;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      setSheetSyncStatus('syncing');
      syncTimerRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            await syncDatabaseToSheets(token, spreadsheetId, next);
            setSheetSyncStatus('synced');
          } catch (err) {
            setSheetSyncStatus('error');
            if (err instanceof SheetsApiError && err.status === 401) {
              clearGoogleAccessToken();
              pushToast(
                'error',
                'Sesi Google Sheets berakhir',
                'Hubungkan kembali di menu Database Spreadsheet agar CRUD otomatis tersinkron.'
              );
            } else {
              pushToast(
                'error',
                'Gagal sinkron ke Google Spreadsheet',
                err instanceof Error ? err.message : 'Coba sinkronkan ulang di menu Database Spreadsheet.'
              );
            }
          }
        })();
      }, 700);
    },
    [pushToast]
  );

  const handleLogin = async (username: string, password: string) => {
    if (!db) return { ok: false, error: 'Sistem sedang memuat database.' };
    const res = await authenticateUser(db, username, password);
    if (!res.ok || !res.session) return { ok: false, error: res.error };
    if (res.updatedDb) setDb(res.updatedDb);
    setSession(res.session);
    setAdminRoute('dashboard');
    setGuruRoute('scan');
    pushToast('success', `Selamat datang, ${res.session.nama}`, `Masuk sebagai ${res.session.role}.`);
    return { ok: true };
  };

  const handleLogout = () => {
    if (db && session) {
      const next = appendLog(db, session.userId, session.nama, 'Logout', 'Pengguna keluar dari sesi.');
      commitDb(next, { skipSheetSync: true });
    }
    saveSession(null);
    setSession(null);
    setMobileMenuOpen(false);
    pushToast('info', 'Anda telah keluar', 'Sesi login telah ditutup dengan aman.');
  };

  const handleRotateQR = async () => {
    if (!db) throw new Error('Database belum siap');
    const nextToken = await createQRTokenRecord(db.pengaturan.masaBerlakuQR);
    const updatedTokens = [
      ...db.qrTokens.map((t) => (t.status === 'AKTIF' ? { ...t, status: 'KEDALUWARSA' as const } : t)),
      nextToken,
    ];
    let nextDb: DatabaseState = { ...db, qrTokens: updatedTokens };
    if (session) {
      nextDb = appendLog(nextDb, session.userId, session.nama, 'Generate QR Lokasi', `Token ${nextToken.tokenId} aktif.`);
    }
    commitDb(nextDb, { skipSheetSync: true });
    return nextToken;
  };

  const handleSaveGuru = async (guru: GuruRecord, isNew: boolean, customPassword?: string) => {
    if (!db || !session) return;
    let nextGuru = [...db.guru];
    let nextUsers = [...db.users];

    if (isNew) {
      if (nextGuru.some((g) => g.guruId === guru.guruId)) {
        pushToast('error', 'ID Guru sudah digunakan', 'Gunakan ID Guru yang unik.');
        return;
      }
      nextGuru.push(guru);
      const salt = generateSalt(12);
      const hash = await hashPassword(customPassword || 'guru123', salt);
      const username = (guru.email ? guru.email.split('@')[0] : guru.guruId).toLowerCase();
      nextUsers.push({
        userId: generateUniqueId('USR'),
        username,
        passwordHash: hash,
        passwordSalt: salt,
        role: 'GURU',
        guruId: guru.guruId,
        status: guru.status,
        createdAt: new Date().toISOString(),
      });
    } else {
      nextGuru = nextGuru.map((g) => (g.guruId === guru.guruId ? guru : g));
      const userIdx = nextUsers.findIndex((u) => u.guruId === guru.guruId);
      if (userIdx >= 0) {
        const updatedUser = { ...nextUsers[userIdx], status: guru.status };
        if (customPassword) {
          const salt = generateSalt(12);
          updatedUser.passwordSalt = salt;
          updatedUser.passwordHash = await hashPassword(customPassword, salt);
        }
        nextUsers[userIdx] = updatedUser;
      }
    }

    const nextDb = appendLog(
      { ...db, guru: nextGuru, users: nextUsers },
      session.userId,
      session.nama,
      isNew ? 'Tambah Guru' : 'Edit Guru',
      `${guru.nama} (${guru.guruId})`
    );
    commitDb(nextDb);
    pushToast('success', isNew ? 'Guru berhasil ditambahkan' : 'Data guru diperbarui', guru.nama);
  };

  const handleDeleteGuru = (guruId: string) => {
    if (!db || !session) return;
    const target = db.guru.find((g) => g.guruId === guruId);
    const nextDb = appendLog(
      {
        ...db,
        guru: db.guru.filter((g) => g.guruId !== guruId),
        users: db.users.filter((u) => u.guruId !== guruId),
      },
      session.userId,
      session.nama,
      'Hapus Guru',
      `Menghapus ${target?.nama || guruId} beserta akun login terkait.`
    );
    commitDb(nextDb);
    pushToast('success', 'Data guru dihapus', target?.nama || guruId);
  };

  const handleManualAttendance = (payload: {
    guruId: string;
    tanggal: string;
    statusMasuk: StatusMasuk;
    jamMasuk: string;
    jamPulang: string;
    keterangan: string;
  }) => {
    if (!db || !session) return;
    const guru = db.guru.find((g) => g.guruId === payload.guruId);
    if (!guru) return;
    const idx = db.absensi.findIndex((a) => a.tanggal === payload.tanggal && a.guruId === payload.guruId);
    const nextAbs = [...db.absensi];
    const rec = {
      absensiId: idx >= 0 ? nextAbs[idx].absensiId : generateUniqueId('ABS'),
      tanggal: payload.tanggal,
      guruId: guru.guruId,
      nama: guru.nama,
      jamMasuk: ['IZIN', 'SAKIT', 'DINAS_LUAR', 'CUTI', 'TIDAK_HADIR'].includes(payload.statusMasuk) ? '' : payload.jamMasuk,
      jamPulang: ['IZIN', 'SAKIT', 'DINAS_LUAR', 'CUTI', 'TIDAK_HADIR'].includes(payload.statusMasuk) ? '' : payload.jamPulang,
      statusMasuk: payload.statusMasuk,
      statusPulang: payload.jamPulang ? ('PULANG' as const) : ('BELUM_PULANG' as const),
      keterlambatan: idx >= 0 ? nextAbs[idx].keterlambatan : 0,
      lokasiMasuk: 'Verifikasi Admin',
      lokasiPulang: payload.jamPulang ? 'Verifikasi Admin' : '-',
      deviceInfo: 'Portal Admin',
      keterangan: payload.keterangan,
      createdAt: new Date().toISOString(),
    };
    if (idx >= 0) nextAbs[idx] = rec;
    else nextAbs.unshift(rec);

    const nextDb = appendLog(
      { ...db, absensi: nextAbs },
      session.userId,
      session.nama,
      'Verifikasi Manual Absensi',
      `${guru.nama} (${payload.tanggal}) -> ${payload.statusMasuk}`
    );
    commitDb(nextDb);
    pushToast('success', 'Kehadiran diperbarui', guru.nama);
  };

  const handleUpdateIzinStatus = (izinId: string, status: StatusPersetujuan, catatanAdmin: string) => {
    if (!db || !session) return;
    const target = db.izin.find((i) => i.izinId === izinId);
    if (!target) return;

    const nextIzin = db.izin.map((i) => (i.izinId === izinId ? { ...i, statusPersetujuan: status, catatanAdmin } : i));
    let nextAbs = [...db.absensi];

    // If approved, automatically sync attendance rows across the date range
    if (status === 'DISETUJUI') {
      const statusMasuk = izinTypeToStatusMasuk(target.jenisIzin);
      const start = new Date(`${target.tanggalMulai}T12:00:00Z`);
      const end = new Date(`${target.tanggalSelesai}T12:00:00Z`);
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const dtStr = d.toISOString().slice(0, 10);
        const existingIdx = nextAbs.findIndex((a) => a.tanggal === dtStr && a.guruId === target.guruId);
        const entry = {
          absensiId: existingIdx >= 0 ? nextAbs[existingIdx].absensiId : generateUniqueId('ABS'),
          tanggal: dtStr,
          guruId: target.guruId,
          nama: target.namaGuru,
          jamMasuk: '',
          jamPulang: '',
          statusMasuk,
          statusPulang: '-' as const,
          keterlambatan: 0,
          lokasiMasuk: '-',
          lokasiPulang: '-',
          deviceInfo: '-',
          keterangan: `${target.jenisIzin} disetujui: ${target.keterangan.slice(0, 60)}`,
          createdAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) nextAbs[existingIdx] = entry;
        else nextAbs.unshift(entry);
      }
    }

    const nextDb = appendLog(
      { ...db, izin: nextIzin, absensi: nextAbs },
      session.userId,
      session.nama,
      status === 'DISETUJUI' ? 'Persetujuan Izin' : 'Penolakan Izin',
      `${target.namaGuru} (${target.jenisIzin}) -> ${status}`
    );
    commitDb(nextDb);
    pushToast(status === 'DISETUJUI' ? 'success' : 'info', `Izin ${status === 'DISETUJUI' ? 'disetujui' : 'ditolak'}`, target.namaGuru);
  };

  const handleSavePengaturan = (cfg: PengaturanConfig) => {
    if (!db || !session) return;
    const nextDb = appendLog({ ...db, pengaturan: cfg }, session.userId, session.nama, 'Ubah Pengaturan', 'Jam kerja, GPS, dan aturan QR diperbarui.');
    commitDb(nextDb);
    pushToast('success', 'Pengaturan tersimpan', 'Konfigurasi baru langsung berlaku.');
  };

  const handleAddHoliday = (tanggal: string, namaLibur: string, keterangan: string) => {
    if (!db || !session) return;
    const entry = { liburId: generateUniqueId('LBR'), tanggal, namaLibur, keterangan };
    const nextDb = appendLog(
      { ...db, hariLibur: [...db.hariLibur, entry].sort((a, b) => a.tanggal.localeCompare(b.tanggal)) },
      session.userId,
      session.nama,
      'Tambah Hari Libur',
      `${namaLibur} (${tanggal})`
    );
    commitDb(nextDb);
    pushToast('success', 'Hari libur ditambahkan', namaLibur);
  };

  const handleDeleteHoliday = (liburId: string) => {
    if (!db || !session) return;
    const nextDb = appendLog(
      { ...db, hariLibur: db.hariLibur.filter((h) => h.liburId !== liburId) },
      session.userId,
      session.nama,
      'Hapus Hari Libur',
      liburId
    );
    commitDb(nextDb);
    pushToast('info', 'Hari libur dihapus');
  };

  const handleUpdateDeviceStatus = (deviceId: string, status: DeviceStatus) => {
    if (!db || !session) return;
    const nextDb = appendLog(
      { ...db, devices: db.devices.map((d) => (d.deviceId === deviceId ? { ...d, status } : d)) },
      session.userId,
      session.nama,
      'Ubah Status Perangkat',
      `${deviceId} -> ${status}`
    );
    commitDb(nextDb);
    pushToast('success', 'Status perangkat diperbarui');
  };

  const handleUpdateApiConfig = (mode: 'LOCAL' | 'APPS_SCRIPT', url: string) => {
    if (!db || !session) return;
    const nextDb = appendLog(
      { ...db, pengaturan: { ...db.pengaturan, apiMode: mode, appsScriptUrl: url } },
      session.userId,
      session.nama,
      'Konfigurasi API',
      `Mode: ${mode}`
    );
    commitDb(nextDb);
  };

  const handleSaveSpreadsheetLink = (spreadsheetId: string, spreadsheetUrl: string) => {
    if (!db || !session) return;
    const nextDb = appendLog(
      { ...db, pengaturan: { ...db.pengaturan, spreadsheetId, spreadsheetUrl } },
      session.userId,
      session.nama,
      'Tautan Google Spreadsheet',
      `Terhubung ke ${spreadsheetId}`
    );
    commitDb(nextDb);
  };

  const handleResetDemoData = async () => {
    const fresh = await buildSeedDatabase();
    commitDb(fresh);
    pushToast('success', 'Database lokal direset', 'Data awal sekolah telah dipulihkan.');
  };

  const handleScanSubmit = async (
    code: string,
    action: 'MASUK' | 'PULANG',
    coords: { lat: number; lng: number } | null
  ): Promise<ScanResultPayload> => {
    if (!db || !session) return { ok: false, message: 'Sesi tidak tersedia.' };
    const { result, updatedDb } = await processQrAttendance(db, session, code, action, coords);
    setDb(updatedDb);
    pushToast(result.ok ? 'success' : 'error', result.message, result.detail);
    return result;
  };

  const handleSubmitIzin = (payload: {
    tanggalMulai: string;
    tanggalSelesai: string;
    jenisIzin: JenisIzin;
    keterangan: string;
    lampiranNama: string;
    lampiranDataUrl: string;
  }) => {
    if (!db || !session) return;
    const entry = {
      izinId: generateUniqueId('IZN'),
      guruId: session.guruId,
      namaGuru: session.nama,
      ...payload,
      statusPersetujuan: 'MENUNGGU' as const,
      catatanAdmin: '',
      createdAt: new Date().toISOString(),
    };
    const nextDb = appendLog(
      { ...db, izin: [entry, ...db.izin] },
      session.userId,
      session.nama,
      'Pengajuan Izin',
      `${payload.jenisIzin} (${payload.tanggalMulai})`
    );
    commitDb(nextDb);
    pushToast('success', 'Pengajuan izin dikirim', 'Menunggu persetujuan administrator.');
  };

  const handleChangePassword = async (oldPass: string, newPass: string) => {
    if (!db || !session) return { ok: false, message: 'Sesi tidak valid.' };
    const userIdx = db.users.findIndex((u) => u.userId === session.userId);
    if (userIdx < 0) return { ok: false, message: 'Akun tidak ditemukan.' };
    const user = db.users[userIdx];
    const check = await hashPassword(oldPass, user.passwordSalt);
    if (check !== user.passwordHash) return { ok: false, message: 'Password saat ini tidak sesuai.' };
    const newSalt = generateSalt(12);
    const newHash = await hashPassword(newPass, newSalt);
    const nextUsers = [...db.users];
    nextUsers[userIdx] = { ...user, passwordSalt: newSalt, passwordHash: newHash };
    const nextDb = appendLog({ ...db, users: nextUsers }, session.userId, session.nama, 'Ubah Password', 'Password akun diperbarui.');
    commitDb(nextDb);
    pushToast('success', 'Password berhasil diperbarui');
    return { ok: true, message: 'Password berhasil diperbarui.' };
  };

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 gap-2.5 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-slate-900" />
        Memuat sistem absensi...
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
        <LoginView
          schoolName={db.pengaturan.namaSekolah}
          schoolAddress={db.pengaturan.alamatSekolah}
          onLogin={handleLogin}
        />
      </>
    );
  }

  const pendingIzinCount = db.izin.filter((i) => i.statusPersetujuan === 'MENUNGGU').length;
  const tzLabel = getTzShortLabel(db.pengaturan.zonaWaktu);
  const currentNav = session.role === 'ADMIN' ? ADMIN_NAV : GURU_NAV;
  const currentRoute = session.role === 'ADMIN' ? adminRoute : guruRoute;
  const activeLabel = currentNav.find((n) => n.id === currentRoute)?.label || '';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Navy Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500 flex items-center justify-center text-white shrink-0">
              <QrCode className="w-4.5 h-4.5" />
            </div>
            <span className="text-sm font-bold text-white tracking-tight truncate">AbsensiQR Sekolah</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white p-1"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto thin-scroll">
          {currentNav.map((item) => {
            const Icon = item.icon;
            const active = item.id === currentRoute;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (session.role === 'ADMIN') setAdminRoute(item.id as AdminRoute);
                  else setGuruRoute(item.id as GuruRoute);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'izin' && session.role === 'ADMIN' && pendingIzinCount > 0 && (
                  <span className={`font-mono text-[11px] font-bold tabular-nums ${active ? 'text-sky-100' : 'text-sky-400'}`}>
                    {pendingIzinCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar src={session.foto} name={session.nama} size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{session.nama}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {session.role === 'ADMIN' ? 'Administrator' : 'Guru'} · {session.username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate">{db.pengaturan.namaSekolah}</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {session.role === 'ADMIN' && db.pengaturan.spreadsheetUrl && (
              <div className="hidden sm:inline-flex items-center gap-3">
                {sheetSyncStatus === 'syncing' && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Menyinkronkan...
                  </span>
                )}
                {sheetSyncStatus === 'synced' && (
                  <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                    Tersinkron
                  </span>
                )}
                {sheetSyncStatus === 'error' && (
                  <button
                    type="button"
                    onClick={() => setAdminRoute('spreadsheet')}
                    className="text-xs font-medium text-rose-600 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Cek Koneksi Sheets
                  </button>
                )}
                <a
                  href={db.pengaturan.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Spreadsheet
                </a>
              </div>
            )}
            <span className="hidden md:inline font-mono tabular-nums text-xs font-medium text-slate-600 whitespace-nowrap">
              {clockStr} {tzLabel}
            </span>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className={`flex-1 p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto ${session.role === 'GURU' ? 'pb-24 lg:pb-8' : ''}`}>
          {session.role === 'ADMIN' ? (
            <>
              {adminRoute === 'dashboard' && <AdminDashboard db={db} clockStr={clockStr} onNavigate={setAdminRoute} />}
              {adminRoute === 'qr-lokasi' && (
                <QRLocationKiosk db={db} clockStr={clockStr} onRotateToken={handleRotateQR} onToast={pushToast} />
              )}
              {adminRoute === 'guru' && (
                <GuruManagement db={db} onSaveGuru={handleSaveGuru} onDeleteGuru={handleDeleteGuru} />
              )}
              {adminRoute === 'absensi' && <AbsensiMonitoring db={db} onManualRecord={handleManualAttendance} />}
              {adminRoute === 'izin' && <IzinApproval db={db} onUpdateStatus={handleUpdateIzinStatus} />}
              {adminRoute === 'laporan' && (
                <LaporanView
                  db={db}
                  onExported={(count) => pushToast('success', 'CSV berhasil diunduh', `${count} baris laporan siap dibuka di Excel.`)}
                />
              )}
              {adminRoute === 'pengaturan' && (
                <PengaturanView
                  db={db}
                  onSavePengaturan={handleSavePengaturan}
                  onAddHoliday={handleAddHoliday}
                  onDeleteHoliday={handleDeleteHoliday}
                  onUpdateDeviceStatus={handleUpdateDeviceStatus}
                  onResetDemoData={handleResetDemoData}
                  onToast={pushToast}
                />
              )}
              {adminRoute === 'logs' && <LogsView db={db} />}
              {adminRoute === 'spreadsheet' && (
                <GoogleSheetsPanel
                  db={db}
                  onSaveSpreadsheetLink={handleSaveSpreadsheetLink}
                  onToast={pushToast}
                />
              )}
              {adminRoute === 'apps-script' && (
                <AppsScriptHub db={db} onUpdateApiConfig={handleUpdateApiConfig} onToast={pushToast} />
              )}
            </>
          ) : (
            <>
              {guruRoute === 'scan' && (
                <GuruScanView db={db} session={session} clockStr={clockStr} onScanSubmit={handleScanSubmit} />
              )}
              {guruRoute === 'riwayat' && <GuruRiwayatView db={db} session={session} />}
              {guruRoute === 'izin' && <GuruIzinView db={db} session={session} onSubmitIzin={handleSubmitIzin} />}
              {guruRoute === 'profil' && (
                <GuruProfilView db={db} session={session} onChangePassword={handleChangePassword} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation for Guru Portal */}
      {session.role === 'GURU' && (
        <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 h-16 bg-white border-t border-slate-200 grid grid-cols-4 z-30">
          {GURU_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.id === guruRoute;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setGuruRoute(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-sky-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
