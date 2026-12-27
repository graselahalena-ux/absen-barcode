import type {
  AbsensiRecord,
  DatabaseState,
  DeviceRecord,
  GuruRecord,
  HariLiburRecord,
  IzinRecord,
  JenisIzin,
  LogAktivitasRecord,
  PengaturanConfig,
  QRTokenRecord,
  ScanResultPayload,
  SessionToken,
  StatusMasuk,
  StatusPersetujuan,
  UserRecord,
} from '../types';
import {
  generateQRTokenString,
  generateSalt,
  generateUniqueId,
  getBrowserDeviceInfo,
  hashPassword,
  sha256Hex,
} from './crypto';
import {
  calculateLateMinutes,
  getNowTimeStr,
  getOffsetDateStr,
  getTodayStr,
  getZonedParts,
  haversineMeters,
} from './time';

const STORAGE_KEY = 'absensiqr_db_v1';
const SESSION_KEY = 'absensiqr_session_v1';

export const IMG_PRINCIPAL = '/src/assets/images/avatar_principal_1798339039308.jpg';
export const IMG_TEACHER_FEMALE = '/src/assets/images/avatar_teacher_female_1798339041057.jpg';
export const IMG_TEACHER_MALE = '/src/assets/images/avatar_teacher_male_1798339040129.jpg';
export const IMG_LOGIN_HERO = '/src/assets/images/school_login_hero_1798339040516.jpg';

const SCHEDULE_MIGRATION_KEY = 'absensiqr_schedule_wita_v2';

const DEFAULT_PENGATURAN: PengaturanConfig = {
  namaSekolah: 'SMP Negeri 1 Makassar',
  alamatSekolah: 'Jl. Baji Areng No. 17, Makassar, Sulawesi Selatan',
  jamMasuk: '07:00',
  jamMasukSelesai: '09:00',
  batasTerlambat: '09:00',
  jamPulang: '12:00',
  jamPulangSelesai: '16:00',
  zonaWaktu: 'Asia/Makassar',
  masaBerlakuQR: 60,
  validasiGPS: true,
  schoolLat: -5.147665,
  schoolLng: 119.432732,
  radiusSekolah: 150,
  hariKerja: [1, 2, 3, 4, 5, 6, 7],
  verifikasiPerangkat: false,
  apiMode: 'LOCAL',
  appsScriptUrl: '',
};

const SEED_GURU: GuruRecord[] = [
  {
    guruId: 'GR-001',
    nip: '198604122010011004',
    nama: 'Budi Santoso, S.Pd.',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Guru Kelas',
    mapel: 'Matematika',
    noHp: '081242001101',
    email: 'budi.santoso@smpn1makassar.sch.id',
    alamat: 'Jl. Sultan Alauddin No. 45, Makassar',
    foto: IMG_TEACHER_MALE,
    status: 'AKTIF',
  },
  {
    guruId: 'GR-002',
    nip: '198809232014022003',
    nama: 'Siti Nurhaliza, S.Pd., M.Pd.',
    jenisKelamin: 'Perempuan',
    jabatan: 'Wakil Kepala Sekolah',
    mapel: 'Bahasa Indonesia',
    noHp: '081242001102',
    email: 'siti.nurhaliza@smpn1makassar.sch.id',
    alamat: 'Jl. Rappocini Raya No. 88, Makassar',
    foto: IMG_TEACHER_FEMALE,
    status: 'AKTIF',
  },
  {
    guruId: 'GR-003',
    nip: '197903152006041009',
    nama: 'H. Rahmat Hidayat, S.Si.',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Kepala Laboratorium',
    mapel: 'IPA Terpadu',
    noHp: '081342001103',
    email: 'rahmat.hidayat@smpn1makassar.sch.id',
    alamat: 'Jl. A.P. Pettarani Blok E/12, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-004',
    nip: '199107082019032007',
    nama: 'Andi Tenri Uleng, S.Pd.',
    jenisKelamin: 'Perempuan',
    jabatan: 'Guru Mata Pelajaran',
    mapel: 'Bahasa Inggris',
    noHp: '082192001104',
    email: 'andi.tenri@smpn1makassar.sch.id',
    alamat: 'Jl. Hertasning Barat No. 21, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-005',
    nip: '198311202009021006',
    nama: 'Muh. Syahrul Ramadhan, S.Pd.',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Wali Kelas VIII-A',
    mapel: 'IPS Terpadu',
    noHp: '085242001105',
    email: 'syahrul.r@smpn1makassar.sch.id',
    alamat: 'Jl. Toddopuli Raya No. 9, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-006',
    nip: '199402142022212011',
    nama: 'Dewi Kartika Sari, S.Kom.',
    jenisKelamin: 'Perempuan',
    jabatan: 'Guru Mata Pelajaran',
    mapel: 'Informatika',
    noHp: '081242001106',
    email: 'dewi.kartika@smpn1makassar.sch.id',
    alamat: 'Jl. Tamalate III No. 14, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-007',
    nip: '198006052005011012',
    nama: 'Drs. Abd. Karim',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Wali Kelas IX-B',
    mapel: 'Pendidikan Agama Islam',
    noHp: '081352001107',
    email: 'abd.karim@smpn1makassar.sch.id',
    alamat: 'Jl. Kerung-Kerung No. 63, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-008',
    nip: '199205192019032004',
    nama: 'Rina Puspita, S.Pd.',
    jenisKelamin: 'Perempuan',
    jabatan: 'Guru BK',
    mapel: 'Bimbingan Konseling',
    noHp: '085342001108',
    email: 'rina.puspita@smpn1makassar.sch.id',
    alamat: 'Jl. Landak Baru No. 32, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-009',
    nip: '198708272011011005',
    nama: 'Fajar Pratama, S.Or.',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Pembina OSIS',
    mapel: 'PJOK',
    noHp: '081242001109',
    email: 'fajar.pratama@smpn1makassar.sch.id',
    alamat: 'Jl. Racing Centre No. 18, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-010',
    nip: '199012032018012008',
    nama: 'Nurul Aisyah, S.Sn.',
    jenisKelamin: 'Perempuan',
    jabatan: 'Guru Mata Pelajaran',
    mapel: 'Seni Budaya',
    noHp: '082242001110',
    email: 'nurul.aisyah@smpn1makassar.sch.id',
    alamat: 'Jl. Veteran Selatan No. 104, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-011',
    nip: '198501172009031002',
    nama: 'Agus Salim, S.Pd.',
    jenisKelamin: 'Laki-laki',
    jabatan: 'Guru Mata Pelajaran',
    mapel: 'PPKn',
    noHp: '081342001111',
    email: 'agus.salim@smpn1makassar.sch.id',
    alamat: 'Jl. Antang Raya No. 72, Makassar',
    foto: '',
    status: 'AKTIF',
  },
  {
    guruId: 'GR-012',
    nip: '197509102003122001',
    nama: 'Dra. Hj. Marwah Yusuf',
    jenisKelamin: 'Perempuan',
    jabatan: 'Guru Senior',
    mapel: 'Prakarya',
    noHp: '081242001112',
    email: 'marwah.yusuf@smpn1makassar.sch.id',
    alamat: 'Jl. Bontolempangan No. 29, Makassar',
    foto: '',
    status: 'NONAKTIF',
  },
];

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export async function buildSeedDatabase(): Promise<DatabaseState> {
  const adminSalt = 'adm88salt12';
  const adminHash = await hashPassword('admin123', adminSalt);
  const guruSalt = 'gru77salt34';
  const guruHash = await hashPassword('guru123', guruSalt);

  const nowIso = new Date().toISOString();
  const today = getTodayStr(DEFAULT_PENGATURAN.zonaWaktu);

  const users: UserRecord[] = [
    {
      userId: 'USR-ADMIN',
      username: 'admin',
      passwordHash: adminHash,
      passwordSalt: adminSalt,
      role: 'ADMIN',
      guruId: 'ADMIN',
      status: 'AKTIF',
      createdAt: nowIso,
    },
    ...SEED_GURU.map((g, idx) => ({
      userId: `USR-${String(idx + 1).padStart(3, '0')}`,
      username: g.email.split('@')[0],
      passwordHash: guruHash,
      passwordSalt: guruSalt,
      role: 'GURU' as const,
      guruId: g.guruId,
      status: g.status,
      createdAt: nowIso,
    })),
  ];

  // Build 14 days of realistic attendance records (excluding Sundays)
  const absensi: AbsensiRecord[] = [];
  const activeGuru = SEED_GURU.filter((g) => g.status === 'AKTIF');

  for (let daysAgo = 13; daysAgo >= 1; daysAgo--) {
    const dtStr = getOffsetDateStr(daysAgo, today);
    const weekday = new Date(`${dtStr}T12:00:00Z`).getUTCDay(); // 0 = Sun
    if (weekday === 0) continue;

    activeGuru.forEach((g, idx) => {
      const r = deterministicRand(daysAgo * 31 + idx * 7);
      if (r < 0.04) {
        absensi.push({
          absensiId: `ABS-${dtStr.replace(/-/g, '')}-${g.guruId}`,
          tanggal: dtStr,
          guruId: g.guruId,
          nama: g.nama,
          jamMasuk: '',
          jamPulang: '',
          statusMasuk: 'IZIN',
          statusPulang: '-',
          keterlambatan: 0,
          lokasiMasuk: '-',
          lokasiPulang: '-',
          deviceInfo: '-',
          keterangan: 'Izin keperluan keluarga (Disetujui)',
          createdAt: `${dtStr}T00:05:00.000Z`,
        });
      } else if (r < 0.08) {
        absensi.push({
          absensiId: `ABS-${dtStr.replace(/-/g, '')}-${g.guruId}`,
          tanggal: dtStr,
          guruId: g.guruId,
          nama: g.nama,
          jamMasuk: '',
          jamPulang: '',
          statusMasuk: 'SAKIT',
          statusPulang: '-',
          keterlambatan: 0,
          lokasiMasuk: '-',
          lokasiPulang: '-',
          deviceInfo: '-',
          keterangan: 'Surat keterangan dokter',
          createdAt: `${dtStr}T00:05:00.000Z`,
        });
      } else if (r < 0.11) {
        absensi.push({
          absensiId: `ABS-${dtStr.replace(/-/g, '')}-${g.guruId}`,
          tanggal: dtStr,
          guruId: g.guruId,
          nama: g.nama,
          jamMasuk: '',
          jamPulang: '',
          statusMasuk: 'TIDAK_HADIR',
          statusPulang: '-',
          keterlambatan: 0,
          lokasiMasuk: '-',
          lokasiPulang: '-',
          deviceInfo: '-',
          keterangan: 'Tanpa keterangan',
          createdAt: `${dtStr}T08:00:00.000Z`,
        });
      } else {
        const isLate = r < 0.25;
        const mIn = isLate ? 18 + Math.floor(deterministicRand(daysAgo * 13 + idx) * 28) : Math.floor(deterministicRand(daysAgo * 17 + idx) * 14);
        const sIn = Math.floor(deterministicRand(daysAgo * 5 + idx) * 59);
        const jamMasuk = `07:${String(mIn).padStart(2, '0')}:${String(sIn).padStart(2, '0')}`;
        const mOut = 5 + Math.floor(deterministicRand(daysAgo * 19 + idx) * 35);
        const jamPulang = `14:${String(mOut).padStart(2, '0')}:${String(sIn).padStart(2, '0')}`;
        const lateMins = isLate ? mIn - 15 : 0;
        const dist = 12 + Math.floor(deterministicRand(daysAgo + idx * 11) * 78);
        absensi.push({
          absensiId: `ABS-${dtStr.replace(/-/g, '')}-${g.guruId}`,
          tanggal: dtStr,
          guruId: g.guruId,
          nama: g.nama,
          jamMasuk,
          jamPulang,
          statusMasuk: isLate ? 'TERLAMBAT' : 'TEPAT_WAKTU',
          statusPulang: 'PULANG',
          keterlambatan: lateMins,
          lokasiMasuk: `-5.1476, 119.4327 (${dist} m)`,
          lokasiPulang: `-5.1477, 119.4328 (${dist + 6} m)`,
          deviceInfo: idx % 2 === 0 ? 'Android Smartphone' : 'iPhone (Safari/Mobile)',
          createdAt: `${dtStr}T${jamMasuk}.000Z`,
        });
      }
    });
  }

  // Today's live snapshot (note: leave GR-001 Budi Santoso without today's scan so user can test live QR scan!)
  const todayPlan: Array<{
    guruId: string;
    jamMasuk: string;
    jamPulang: string;
    statusMasuk: StatusMasuk;
    statusPulang: 'BELUM_PULANG' | 'PULANG' | '-';
    keterlambatan: number;
    dist: number;
    device: string;
    keterangan?: string;
  }> = [
    { guruId: 'GR-002', jamMasuk: '06:48:12', jamPulang: '', statusMasuk: 'TEPAT_WAKTU', statusPulang: 'BELUM_PULANG', keterlambatan: 0, dist: 18, device: 'iPhone (Safari/Mobile)' },
    { guruId: 'GR-003', jamMasuk: '06:54:40', jamPulang: '14:12:05', statusMasuk: 'TEPAT_WAKTU', statusPulang: 'PULANG', keterlambatan: 0, dist: 24, device: 'Android Smartphone' },
    { guruId: 'GR-004', jamMasuk: '07:22:09', jamPulang: '', statusMasuk: 'TERLAMBAT', statusPulang: 'BELUM_PULANG', keterlambatan: 7, dist: 41, device: 'iPhone (Safari/Mobile)' },
    { guruId: 'GR-005', jamMasuk: '06:59:55', jamPulang: '14:04:18', statusMasuk: 'TEPAT_WAKTU', statusPulang: 'PULANG', keterlambatan: 0, dist: 33, device: 'Android Smartphone' },
    { guruId: 'GR-006', jamMasuk: '07:08:21', jamPulang: '', statusMasuk: 'TEPAT_WAKTU', statusPulang: 'BELUM_PULANG', keterlambatan: 0, dist: 15, device: 'Android Smartphone' },
    { guruId: 'GR-007', jamMasuk: '', jamPulang: '', statusMasuk: 'IZIN', statusPulang: '-', keterlambatan: 0, dist: 0, device: '-', keterangan: 'Menghadiri rapat MGMP PAI Kota' },
    { guruId: 'GR-008', jamMasuk: '07:31:44', jamPulang: '', statusMasuk: 'TERLAMBAT', statusPulang: 'BELUM_PULANG', keterlambatan: 16, dist: 56, device: 'iPhone (Safari/Mobile)' },
    { guruId: 'GR-009', jamMasuk: '', jamPulang: '', statusMasuk: 'SAKIT', statusPulang: '-', keterlambatan: 0, dist: 0, device: '-', keterangan: 'Demam, surat dokter terlampir' },
    { guruId: 'GR-010', jamMasuk: '06:52:10', jamPulang: '14:08:30', statusMasuk: 'TEPAT_WAKTU', statusPulang: 'PULANG', keterlambatan: 0, dist: 29, device: 'Android Smartphone' },
  ];

  for (const p of todayPlan) {
    const g = SEED_GURU.find((x) => x.guruId === p.guruId);
    if (!g) continue;
    absensi.push({
      absensiId: `ABS-${today.replace(/-/g, '')}-${g.guruId}`,
      tanggal: today,
      guruId: g.guruId,
      nama: g.nama,
      jamMasuk: p.jamMasuk,
      jamPulang: p.jamPulang,
      statusMasuk: p.statusMasuk,
      statusPulang: p.statusPulang,
      keterlambatan: p.keterlambatan,
      lokasiMasuk: p.dist ? `-5.1476, 119.4327 (${p.dist} m)` : '-',
      lokasiPulang: p.jamPulang ? `-5.1476, 119.4328 (${p.dist + 4} m)` : '-',
      deviceInfo: p.device,
      keterangan: p.keterangan,
      createdAt: `${today}T${p.jamMasuk || '07:00:00'}.000Z`,
    });
  }

  const izin: IzinRecord[] = [
    {
      izinId: 'IZN-202612-001',
      guruId: 'GR-007',
      namaGuru: 'Drs. Abd. Karim',
      tanggalMulai: today,
      tanggalSelesai: today,
      jenisIzin: 'Dinas luar',
      keterangan: 'Menghadiri rapat koordinasi MGMP PAI tingkat Kota Makassar di Aula Kemenag.',
      lampiranNama: 'surat-tugas-mgmp.pdf',
      lampiranDataUrl: '',
      statusPersetujuan: 'DISETUJUI',
      catatanAdmin: 'Disetujui, harap lampirkan daftar hadir setelah kegiatan.',
      createdAt: `${getOffsetDateStr(1, today)}T09:15:00.000Z`,
    },
    {
      izinId: 'IZN-202612-002',
      guruId: 'GR-009',
      namaGuru: 'Fajar Pratama, S.Or.',
      tanggalMulai: today,
      tanggalSelesai: today,
      jenisIzin: 'Sakit',
      keterangan: 'Istirahat karena demam sesuai anjuran dokter klinik.',
      lampiranNama: 'surat-dokter-fajar.jpg',
      lampiranDataUrl: '',
      statusPersetujuan: 'MENUNGGU',
      catatanAdmin: '',
      createdAt: `${today}T06:12:00.000Z`,
    },
    {
      izinId: 'IZN-202612-003',
      guruId: 'GR-011',
      namaGuru: 'Agus Salim, S.Pd.',
      tanggalMulai: getOffsetDateStr(-2, today),
      tanggalSelesai: getOffsetDateStr(-3, today),
      jenisIzin: 'Izin pribadi',
      keterangan: 'Keperluan mendampingi wisuda adik di luar kota.',
      lampiranNama: '',
      lampiranDataUrl: '',
      statusPersetujuan: 'MENUNGGU',
      catatanAdmin: '',
      createdAt: `${today}T07:45:00.000Z`,
    },
  ];

  const hariLibur: HariLiburRecord[] = [
    { liburId: 'LBR-001', tanggal: '2026-12-25', namaLibur: 'Hari Raya Natal', keterangan: 'Libur Nasional' },
    { liburId: 'LBR-002', tanggal: '2027-01-01', namaLibur: 'Tahun Baru Masehi', keterangan: 'Libur Nasional' },
    { liburId: 'LBR-003', tanggal: '2026-12-31', namaLibur: 'Libur Semester Ganjil', keterangan: 'Kalender Akademik Sekolah' },
  ];

  const devices: DeviceRecord[] = [
    { deviceId: 'DEV-001', guruId: 'GR-001', namaGuru: 'Budi Santoso, S.Pd.', deviceName: 'Android Smartphone (Samsung A55)', deviceFingerprint: 'DEV-8B41C92A', status: 'AKTIF', registeredAt: `${getOffsetDateStr(20, today)}T08:00:00.000Z` },
    { deviceId: 'DEV-002', guruId: 'GR-002', namaGuru: 'Siti Nurhaliza, S.Pd., M.Pd.', deviceName: 'iPhone 14 (Safari)', deviceFingerprint: 'DEV-4F12E03D', status: 'AKTIF', registeredAt: `${getOffsetDateStr(18, today)}T07:30:00.000Z` },
    { deviceId: 'DEV-003', guruId: 'GR-004', namaGuru: 'Andi Tenri Uleng, S.Pd.', deviceName: 'iPhone 13 (Safari)', deviceFingerprint: 'DEV-7C29A10B', status: 'AKTIF', registeredAt: `${getOffsetDateStr(14, today)}T07:10:00.000Z` },
    { deviceId: 'DEV-004', guruId: 'GR-006', namaGuru: 'Dewi Kartika Sari, S.Kom.', deviceName: 'Android Smartphone (Xiaomi Note 13)', deviceFingerprint: 'DEV-9E71D44C', status: 'MENUNGGU', registeredAt: `${today}T07:05:00.000Z` },
  ];

  const logs: LogAktivitasRecord[] = [
    { logId: 'LOG-001', userId: 'USR-ADMIN', userName: 'Administrator', aktivitas: 'Inisialisasi Sistem', waktu: `${getOffsetDateStr(1, today)}T07:00:00.000Z`, ipInfo: 'Web App', keterangan: '9 sheet DB_ABSENSI_GURU aktif dan terkonfigurasi.' },
    { logId: 'LOG-002', userId: 'USR-ADMIN', userName: 'Administrator', aktivitas: 'Persetujuan Izin', waktu: `${getOffsetDateStr(1, today)}T10:20:00.000Z`, ipInfo: 'Web App', keterangan: 'Menyetujui Dinas luar untuk Drs. Abd. Karim (IZN-202612-001).' },
    { logId: 'LOG-003', userId: 'USR-002', userName: 'Siti Nurhaliza, S.Pd., M.Pd.', aktivitas: 'Absensi Masuk', waktu: `${today}T06:48:12.000Z`, ipInfo: 'iPhone', keterangan: 'Scan QR berhasil (18 m dari titik sekolah, Tepat Waktu).' },
    { logId: 'LOG-004', userId: 'USR-004', userName: 'Andi Tenri Uleng, S.Pd.', aktivitas: 'Absensi Masuk', waktu: `${today}T07:22:09.000Z`, ipInfo: 'iPhone', keterangan: 'Scan QR berhasil (Terlambat 7 menit).' },
  ];

  // Generate one active QR token right away
  const initialToken = await createQRTokenRecord(DEFAULT_PENGATURAN.masaBerlakuQR);

  return {
    users,
    guru: SEED_GURU,
    absensi,
    izin,
    pengaturan: DEFAULT_PENGATURAN,
    qrTokens: [initialToken],
    logs,
    hariLibur,
    devices,
  };
}

export async function createQRTokenRecord(ttlSeconds: number): Promise<QRTokenRecord> {
  const tokenPlain = generateQRTokenString();
  const tokenHash = await sha256Hex(tokenPlain);
  const now = new Date();
  const expires = new Date(now.getTime() + Math.max(15, ttlSeconds) * 1000);
  return {
    tokenId: generateUniqueId('QRT'),
    tokenPlain,
    tokenHash,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    status: 'AKTIF',
  };
}

export function loadDatabaseSync(): DatabaseState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DatabaseState;
    if (parsed && parsed.pengaturan) {
      const migrated = localStorage.getItem(SCHEDULE_MIGRATION_KEY) === '1';
      if (!migrated) {
        parsed.pengaturan = {
          ...parsed.pengaturan,
          hariKerja: [1, 2, 3, 4, 5, 6, 7],
          jamMasuk: '07:00',
          jamMasukSelesai: '09:00',
          batasTerlambat: '09:00',
          jamPulang: '12:00',
          jamPulangSelesai: '16:00',
          zonaWaktu: parsed.pengaturan.zonaWaktu || 'Asia/Makassar',
        };
        try {
          localStorage.setItem(SCHEDULE_MIGRATION_KEY, '1');
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch {
          // ignore quota error
        }
      } else {
        parsed.pengaturan = {
          ...parsed.pengaturan,
          jamMasukSelesai: parsed.pengaturan.jamMasukSelesai || '09:00',
          jamPulangSelesai: parsed.pengaturan.jamPulangSelesai || '16:00',
          hariKerja: Array.isArray(parsed.pengaturan.hariKerja) && parsed.pengaturan.hariKerja.length
            ? parsed.pengaturan.hariKerja
            : [1, 2, 3, 4, 5, 6, 7],
        };
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDatabaseSync(db: DatabaseState): void {
  try {
    // Prune old QR tokens keeping latest 30
    const trimmed: DatabaseState = {
      ...db,
      qrTokens: db.qrTokens.slice(-30),
      logs: db.logs.slice(0, 200),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage quota guard
  }
}

export function loadSession(): SessionToken | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SessionToken;
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session: SessionToken | null): void {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function appendLog(
  db: DatabaseState,
  userId: string,
  userName: string,
  aktivitas: string,
  keterangan: string,
  ipInfo = 'Web App'
): DatabaseState {
  const entry: LogAktivitasRecord = {
    logId: generateUniqueId('LOG'),
    userId,
    userName,
    aktivitas,
    waktu: new Date().toISOString(),
    ipInfo,
    keterangan,
  };
  return {
    ...db,
    logs: [entry, ...db.logs].slice(0, 200),
  };
}

export async function authenticateUser(
  db: DatabaseState,
  username: string,
  password: string
): Promise<{ ok: boolean; session?: SessionToken; error?: string; updatedDb?: DatabaseState }> {
  const cleanUser = username.trim().toLowerCase();
  const user = db.users.find((u) => u.username.toLowerCase() === cleanUser);
  if (!user) {
    return { ok: false, error: 'Username tidak ditemukan dalam sistem.' };
  }
  if (user.status !== 'AKTIF') {
    return { ok: false, error: 'Akun Anda sedang dinonaktifkan. Hubungi Administrator.' };
  }
  const computed = await hashPassword(password, user.passwordSalt);
  if (computed !== user.passwordHash) {
    return { ok: false, error: 'Password tidak sesuai. Periksa kembali kredensial Anda.' };
  }

  let nama = 'Administrator Sekolah';
  let foto = IMG_PRINCIPAL;
  if (user.role === 'GURU') {
    const guru = db.guru.find((g) => g.guruId === user.guruId);
    if (!guru) return { ok: false, error: 'Data guru tidak ditemukan untuk akun ini.' };
    if (guru.status !== 'AKTIF') return { ok: false, error: 'Status kepegawaian guru nonaktif.' };
    nama = guru.nama;
    foto = guru.foto;
  }

  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
  const session: SessionToken = {
    token: await sha256Hex(`${user.userId}:${generateSalt(16)}:${now.getTime()}`),
    userId: user.userId,
    username: user.username,
    role: user.role,
    guruId: user.guruId,
    nama,
    foto,
    issuedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  const updatedDb = appendLog(db, user.userId, nama, 'Login Berhasil', `Masuk sebagai ${user.role} (${user.username}).`);
  saveDatabaseSync(updatedDb);
  saveSession(session);
  return { ok: true, session, updatedDb };
}

export async function processQrAttendance(
  db: DatabaseState,
  session: SessionToken,
  scannedCode: string,
  actionType: 'MASUK' | 'PULANG',
  coords: { lat: number; lng: number } | null
): Promise<{ result: ScanResultPayload; updatedDb: DatabaseState }> {
  const cfg = db.pengaturan;
  const tz = cfg.zonaWaktu || 'Asia/Makassar';
  const parts = getZonedParts(new Date(), tz);
  const today = parts.dateStr;
  const nowTime = parts.timeStr;
  const device = getBrowserDeviceInfo();

  // 1. Validate holiday / active days
  const tzLabel = tz === 'Asia/Makassar' ? 'WITA' : tz === 'Asia/Jakarta' ? 'WIB' : tz === 'Asia/Jayapura' ? 'WIT' : tz;
  const holiday = db.hariLibur.find((h) => h.tanggal === today);
  if (holiday) {
    return {
      result: { ok: false, message: `Hari ini hari libur: ${holiday.namaLibur}.`, detail: 'Absensi tidak dibuka pada hari libur sekolah.' },
      updatedDb: db,
    };
  }
  if (!cfg.hariKerja.includes(parts.weekday)) {
    return {
      result: { ok: false, message: 'Bukan hari kerja aktif.', detail: 'Silakan hubungi operator apabila terdapat jadwal piket khusus.' },
      updatedDb: db,
    };
  }

  // 1b. Validate attendance time window (Datang 07:00-09:00, Pulang 12:00-16:00)
  const toMins = (hhmm: string) => {
    const [h, m] = String(hhmm || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const nowMinsWindow = toMins(nowTime);
  const nowShort = nowTime.slice(0, 5);
  const masukStart = cfg.jamMasuk || '07:00';
  const masukEnd = cfg.jamMasukSelesai || '09:00';
  const pulangStart = cfg.jamPulang || '12:00';
  const pulangEnd = cfg.jamPulangSelesai || '16:00';

  if (actionType === 'MASUK' && (nowMinsWindow < toMins(masukStart) || nowMinsWindow > toMins(masukEnd))) {
    return {
      result: {
        ok: false,
        message: `Absensi datang hanya dibuka pukul ${masukStart} - ${masukEnd} ${tzLabel}.`,
        detail: `Waktu saat ini: ${nowShort} ${tzLabel}. Absensi aktif setiap hari.`,
      },
      updatedDb: db,
    };
  }
  if (actionType === 'PULANG' && (nowMinsWindow < toMins(pulangStart) || nowMinsWindow > toMins(pulangEnd))) {
    return {
      result: {
        ok: false,
        message: `Absensi pulang hanya dibuka pukul ${pulangStart} - ${pulangEnd} ${tzLabel}.`,
        detail: `Waktu saat ini: ${nowShort} ${tzLabel}. Absensi aktif setiap hari.`,
      },
      updatedDb: db,
    };
  }

  // 2. Validate Permanent Teacher QR Code (tanpa token berputar / tanpa kedaluwarsa)
  const cleanCode = scannedCode.trim();
  if (!cleanCode) {
    return {
      result: { ok: false, message: 'QR Code kosong atau tidak terbaca.' },
      updatedDb: db,
    };
  }

  let normalizedGuruId = cleanCode.toUpperCase();
  if (normalizedGuruId.startsWith('QR-GURU:')) {
    normalizedGuruId = normalizedGuruId.slice(8).trim();
  } else if (normalizedGuruId.startsWith('GURU:')) {
    const partsQr = normalizedGuruId.split(':');
    normalizedGuruId = (partsQr[1] || '').trim();
  }

  const targetGuru = db.guru.find((g) => g.guruId.trim().toUpperCase() === normalizedGuruId);
  if (!targetGuru) {
    const updatedDb = appendLog(
      db,
      session.userId,
      session.nama,
      'QR Tidak Valid',
      `Percobaan scan QR tidak terdaftar (${cleanCode.slice(0, 24)}).`,
      device.name
    );
    saveDatabaseSync(updatedDb);
    return {
      result: {
        ok: false,
        message: `QR Code "${cleanCode}" tidak terdaftar sebagai ID Guru.`,
        detail: `Gunakan QR Code permanen pribadi Anda (${session.guruId}).`,
      },
      updatedDb,
    };
  }

  if (targetGuru.status !== 'AKTIF') {
    return {
      result: {
        ok: false,
        message: `Akun guru ${targetGuru.nama} sedang nonaktif.`,
        detail: 'Hubungi administrator sekolah untuk mengaktifkan kembali status kepegawaian.',
      },
      updatedDb: db,
    };
  }

  if (session.role === 'GURU' && targetGuru.guruId.trim().toUpperCase() !== session.guruId.trim().toUpperCase()) {
    return {
      result: {
        ok: false,
        message: 'QR Code ini milik guru lain.',
        detail: `Gunakan QR Code pribadi Anda (${session.guruId}) untuk mencatat kehadiran.`,
      },
      updatedDb: db,
    };
  }

  // 3. Validate GPS if enabled
  let jarakMeter: number | undefined;
  let lokasiLabel = 'GPS tidak aktif';
  if (cfg.validasiGPS) {
    if (!coords) {
      return {
        result: {
          ok: false,
          message: 'Lokasi GPS wajib diaktifkan.',
          detail: 'Izinkan akses lokasi pada browser HP Anda untuk memvalidasi kehadiran di area sekolah.',
        },
        updatedDb: db,
      };
    }
    jarakMeter = haversineMeters(coords.lat, coords.lng, cfg.schoolLat, cfg.schoolLng);
    lokasiLabel = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (${jarakMeter} m)`;
    if (jarakMeter > cfg.radiusSekolah) {
      const updatedDb = appendLog(
        db,
        session.userId,
        session.nama,
        'Absensi Ditolak (Radius GPS)',
        `Jarak ${jarakMeter} m melebihi batas radius ${cfg.radiusSekolah} m.`,
        device.name
      );
      saveDatabaseSync(updatedDb);
      return {
        result: {
          ok: false,
          message: `Di luar radius sekolah (${jarakMeter} meter).`,
          detail: `Batas maksimal jarak absensi adalah ${cfg.radiusSekolah} meter dari titik koordinat ${cfg.namaSekolah}.`,
          jarakMeter,
        },
        updatedDb,
      };
    }
  } else if (coords) {
    jarakMeter = haversineMeters(coords.lat, coords.lng, cfg.schoolLat, cfg.schoolLng);
    lokasiLabel = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (${jarakMeter} m)`;
  }

  // 4. Optional device verification check
  if (cfg.verifikasiPerangkat && session.role === 'GURU') {
    const dev = db.devices.find((d) => d.guruId === session.guruId && d.deviceFingerprint === device.fingerprint);
    if (dev && dev.status === 'DIBLOKIR') {
      return {
        result: { ok: false, message: 'Perangkat ini diblokir oleh administrator.', detail: `ID Perangkat: ${device.fingerprint}` },
        updatedDb: db,
      };
    }
  }

  // 5. Attendance Rules Check
  const existingIdx = db.absensi.findIndex((a) => a.tanggal === today && a.guruId === session.guruId);
  const existing = existingIdx >= 0 ? db.absensi[existingIdx] : null;

  if (actionType === 'MASUK') {
    if (existing && existing.jamMasuk) {
      return {
        result: {
          ok: false,
          message: 'Anda sudah melakukan absensi masuk hari ini.',
          detail: `Tercatat pukul ${existing.jamMasuk} ${tz === 'Asia/Makassar' ? 'WITA' : ''}.`,
          timestamp: existing.jamMasuk,
          tanggal: today,
        },
        updatedDb: db,
      };
    }

    const lateMins = calculateLateMinutes(nowTime, cfg.batasTerlambat);
    const statusMasuk: StatusMasuk = lateMins > 0 ? 'TERLAMBAT' : 'TEPAT_WAKTU';

    const newRecord: AbsensiRecord = {
      absensiId: existing ? existing.absensiId : generateUniqueId('ABS'),
      tanggal: today,
      guruId: session.guruId,
      nama: session.nama,
      jamMasuk: nowTime,
      jamPulang: '',
      statusMasuk,
      statusPulang: 'BELUM_PULANG',
      keterlambatan: lateMins,
      lokasiMasuk: lokasiLabel,
      lokasiPulang: '-',
      deviceInfo: `${device.name} (${device.fingerprint})`,
      keterangan: lateMins > 0 ? `Terlambat ${lateMins} menit` : 'Tepat waktu',
      createdAt: new Date().toISOString(),
    };

    const nextAbsensi = [...db.absensi];
    if (existingIdx >= 0) nextAbsensi[existingIdx] = newRecord;
    else nextAbsensi.unshift(newRecord);

    const updatedDb = appendLog(
      { ...db, absensi: nextAbsensi },
      session.userId,
      session.nama,
      'Absensi Masuk',
      `Status ${statusMasuk === 'TERLAMBAT' ? `Terlambat ${lateMins} mnt` : 'Tepat Waktu'} pukul ${nowTime}.`,
      device.name
    );
    saveDatabaseSync(updatedDb);

    return {
      result: {
        ok: true,
        action: 'MASUK',
        statusLabel: lateMins > 0 ? `Terlambat ${lateMins} menit` : 'Tepat Waktu',
        message: 'Absensi masuk berhasil dicatat.',
        detail: `Tersimpan otomatis pada ${lokasiLabel}.`,
        timestamp: nowTime,
        tanggal: today,
        keterlambatan: lateMins,
        jarakMeter,
      },
      updatedDb,
    };
  }

  // PULANG logic
  if (!existing || !existing.jamMasuk) {
    return {
      result: {
        ok: false,
        message: 'Anda belum melakukan absensi masuk hari ini.',
        detail: 'Absensi pulang hanya dapat dilakukan setelah absensi masuk tercatat.',
      },
      updatedDb: db,
    };
  }

  if (existing.jamPulang) {
    return {
      result: {
        ok: false,
        message: 'Anda sudah melakukan absensi pulang hari ini.',
        detail: `Tercatat pukul ${existing.jamPulang}.`,
        timestamp: existing.jamPulang,
        tanggal: today,
      },
      updatedDb: db,
    };
  }

  const nowMins = parseInt(nowTime.slice(0, 2), 10) * 60 + parseInt(nowTime.slice(3, 5), 10);
  const pulangMins = parseInt(cfg.jamPulang.slice(0, 2), 10) * 60 + parseInt(cfg.jamPulang.slice(3, 5), 10);
  const statusPulang = nowMins < pulangMins ? 'PULANG_CEPAT' : 'PULANG';

  const updatedRecord: AbsensiRecord = {
    ...existing,
    jamPulang: nowTime,
    statusPulang,
    lokasiPulang: lokasiLabel,
  };
  const nextAbsensi = [...db.absensi];
  nextAbsensi[existingIdx] = updatedRecord;

  const updatedDb = appendLog(
    { ...db, absensi: nextAbsensi },
    session.userId,
    session.nama,
    'Absensi Pulang',
    `Pulang pukul ${nowTime} (${statusPulang === 'PULANG_CEPAT' ? 'Lebih awal dari jadwal' : 'Sesuai jadwal'}).`,
    device.name
  );
  saveDatabaseSync(updatedDb);

  return {
    result: {
      ok: true,
      action: 'PULANG',
      statusLabel: statusPulang === 'PULANG_CEPAT' ? 'Pulang Lebih Awal' : 'Absensi Pulang',
      message: 'Absensi pulang berhasil dicatat.',
      detail: `Tersimpan otomatis pada ${lokasiLabel}. Terima kasih atas dedikasi Anda hari ini.`,
      timestamp: nowTime,
      tanggal: today,
      jarakMeter,
    },
    updatedDb,
  };
}

export function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = '\uFEFF' + [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function callLiveAppsScript<T = unknown>(
  url: string,
  action: string,
  payload: Record<string, unknown> = {},
  token?: string
): Promise<{ success: boolean; data?: T; message?: string }> {
  if (!url || !url.startsWith('https://script.google.com/')) {
    return { success: false, message: 'URL Web App Google Apps Script tidak valid.' };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids CORS preflight on GAS
      body: JSON.stringify({ action, token, payload }),
    });
    const json = await res.json();
    return json;
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Gagal terhubung ke endpoint Google Apps Script.',
    };
  }
}

export function getStatusMasukLabel(status: StatusMasuk): string {
  switch (status) {
    case 'TEPAT_WAKTU':
      return 'Hadir';
    case 'TERLAMBAT':
      return 'Terlambat';
    case 'IZIN':
      return 'Izin';
    case 'SAKIT':
      return 'Sakit';
    case 'DINAS_LUAR':
      return 'Dinas Luar';
    case 'CUTI':
      return 'Cuti';
    case 'TIDAK_HADIR':
      return 'Tidak Hadir';
    default:
      return status;
  }
}

export function getStatusIzinLabel(status: StatusPersetujuan): string {
  switch (status) {
    case 'MENUNGGU':
      return 'Menunggu';
    case 'DISETUJUI':
      return 'Disetujui';
    case 'DITOLAK':
      return 'Ditolak';
  }
}

export function izinTypeToStatusMasuk(jenis: JenisIzin): StatusMasuk {
  if (jenis === 'Sakit') return 'SAKIT';
  if (jenis === 'Dinas luar') return 'DINAS_LUAR';
  if (jenis === 'Cuti') return 'CUTI';
  return 'IZIN';
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/\b(Drs|Dra|H|Hj|S\.Pd|M\.Pd|S\.Si|S\.Kom|S\.Or|S\.Sn|Ir|Prof)\.?,?\s*/gi, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
