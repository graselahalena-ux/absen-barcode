export type UserRole = 'ADMIN' | 'GURU';
export type AccountStatus = 'AKTIF' | 'NONAKTIF';
export type JenisKelamin = 'Laki-laki' | 'Perempuan';

export type StatusMasuk = 'TEPAT_WAKTU' | 'TERLAMBAT' | 'IZIN' | 'SAKIT' | 'DINAS_LUAR' | 'CUTI' | 'TIDAK_HADIR';
export type StatusPulang = 'BELUM_PULANG' | 'PULANG' | 'PULANG_CEPAT' | '-';

export type JenisIzin = 'Sakit' | 'Izin pribadi' | 'Dinas luar' | 'Cuti' | 'Keperluan lainnya';
export type StatusPersetujuan = 'MENUNGGU' | 'DISETUJUI' | 'DITOLAK';

export type DeviceStatus = 'AKTIF' | 'MENUNGGU' | 'DIBLOKIR';

// Sheet A: USERS
export interface UserRecord {
  userId: string;
  username: string;
  passwordHash: string;
  passwordSalt: string;
  role: UserRole;
  guruId: string; // empty or 'ADMIN' for principal/admin
  status: AccountStatus;
  createdAt: string;
}

// Sheet B: GURU
export interface GuruRecord {
  guruId: string;
  nip: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  jabatan: string;
  mapel: string;
  noHp: string;
  email: string;
  alamat: string;
  foto: string;
  status: AccountStatus;
}

// Sheet C: ABSENSI
export interface AbsensiRecord {
  absensiId: string;
  tanggal: string; // YYYY-MM-DD (Asia/Makassar)
  guruId: string;
  nama: string;
  jamMasuk: string; // HH:mm:ss or ''
  jamPulang: string; // HH:mm:ss or ''
  statusMasuk: StatusMasuk;
  statusPulang: StatusPulang;
  keterlambatan: number; // minutes
  lokasiMasuk: string; // "lat,lng (dist m)" or label
  lokasiPulang: string;
  deviceInfo: string;
  keterangan?: string;
  createdAt: string;
}

// Sheet D: IZIN
export interface IzinRecord {
  izinId: string;
  guruId: string;
  namaGuru: string;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  jenisIzin: JenisIzin;
  keterangan: string;
  lampiranNama: string;
  lampiranDataUrl: string;
  statusPersetujuan: StatusPersetujuan;
  catatanAdmin: string;
  createdAt: string;
}

// Sheet E: PENGATURAN
export interface PengaturanConfig {
  namaSekolah: string;
  alamatSekolah: string;
  jamMasuk: string; // HH:mm
  jamMasukSelesai?: string; // HH:mm
  batasTerlambat: string; // HH:mm
  jamPulang: string; // HH:mm
  jamPulangSelesai?: string; // HH:mm
  zonaWaktu: string; // 'Asia/Makassar'
  masaBerlakuQR: number; // seconds
  validasiGPS: boolean;
  schoolLat: number;
  schoolLng: number;
  radiusSekolah: number; // meters
  hariKerja: number[]; // 1=Mon..7=Sun
  verifikasiPerangkat: boolean;
  apiMode: 'LOCAL' | 'APPS_SCRIPT';
  appsScriptUrl: string;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
}

// Sheet F: QR_TOKEN
export interface QRTokenRecord {
  tokenId: string;
  tokenPlain?: string; // displayed ONLY on kiosk screen, not persisted in real GAS sheet
  tokenHash: string;
  createdAt: string; // ISO
  expiresAt: string; // ISO
  status: 'AKTIF' | 'KEDALUWARSA' | 'DICABUT';
}

// Sheet G: LOG_AKTIVITAS
export interface LogAktivitasRecord {
  logId: string;
  userId: string;
  userName: string;
  aktivitas: string;
  waktu: string;
  ipInfo: string;
  keterangan: string;
}

// Sheet H: HARI_LIBUR
export interface HariLiburRecord {
  liburId: string;
  tanggal: string; // YYYY-MM-DD
  namaLibur: string;
  keterangan: string;
}

// Sheet I: DEVICE
export interface DeviceRecord {
  deviceId: string;
  guruId: string;
  namaGuru: string;
  deviceName: string;
  deviceFingerprint: string;
  status: DeviceStatus;
  registeredAt: string;
}

export interface SessionToken {
  token: string;
  userId: string;
  username: string;
  role: UserRole;
  guruId: string;
  nama: string;
  foto: string;
  issuedAt: string;
  expiresAt: string;
}

export interface DatabaseState {
  users: UserRecord[];
  guru: GuruRecord[];
  absensi: AbsensiRecord[];
  izin: IzinRecord[];
  pengaturan: PengaturanConfig;
  qrTokens: QRTokenRecord[];
  logs: LogAktivitasRecord[];
  hariLibur: HariLiburRecord[];
  devices: DeviceRecord[];
}

export type AdminRoute =
  | 'dashboard'
  | 'qr-lokasi'
  | 'guru'
  | 'absensi'
  | 'izin'
  | 'laporan'
  | 'pengaturan'
  | 'logs'
  | 'spreadsheet'
  | 'apps-script';

export type GuruRoute = 'scan' | 'riwayat' | 'izin' | 'profil';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface ScanResultPayload {
  ok: boolean;
  action?: 'MASUK' | 'PULANG';
  statusLabel?: string;
  message: string;
  detail?: string;
  timestamp?: string;
  tanggal?: string;
  keterlambatan?: number;
  jarakMeter?: number;
}
