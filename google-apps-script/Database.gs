const DATABASE_SCHEMA = {
  USERS: ['UserID', 'Username', 'PasswordHash', 'Salt', 'Role', 'GuruID', 'Status', 'CreatedAt'],
  GURU: ['GuruID', 'NIP', 'Nama', 'JenisKelamin', 'Jabatan', 'Mapel', 'NoHP', 'Email', 'Alamat', 'Foto', 'Status'],
  ABSENSI: ['AbsensiID', 'Tanggal', 'GuruID', 'Nama', 'JamMasuk', 'JamPulang', 'StatusMasuk', 'StatusPulang', 'Keterlambatan', 'LokasiMasuk', 'LokasiPulang', 'DeviceInfo', 'CreatedAt'],
  IZIN: ['IzinID', 'GuruID', 'TanggalMulai', 'TanggalSelesai', 'JenisIzin', 'Keterangan', 'Lampiran', 'StatusPersetujuan', 'CatatanAdmin', 'CreatedAt'],
  PENGATURAN: ['SettingID', 'NamaPengaturan', 'NilaiPengaturan', 'Keterangan'],
  QR_TOKEN: ['TokenID', 'TokenHash', 'CreatedAt', 'ExpiresAt', 'Status'],
  LOG_AKTIVITAS: ['LogID', 'UserID', 'Aktivitas', 'Waktu', 'IPInfo', 'Keterangan'],
  HARI_LIBUR: ['LiburID', 'Tanggal', 'NamaLibur', 'Keterangan'],
  DEVICE: ['DeviceID', 'GuruID', 'DeviceName', 'DeviceFingerprint', 'Status', 'RegisteredAt'],
};

function getSpreadsheet() {
  const raw = String((CONFIG && CONFIG.SPREADSHEET_ID) || '').trim();
  // Jika dibuka lewat Extensions -> Apps Script dari dalam Spreadsheet, gunakan spreadsheet aktif
  if (!raw || raw === 'ISI_ID_GOOGLE_SPREADSHEET') {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
    throw new Error('SPREADSHEET_ID belum diisi. Buka Apps Script lewat Extensions -> Apps Script di dalam Google Spreadsheet Anda, atau isi CONFIG.SPREADSHEET_ID di Code.gs.');
  }
  // Jika yang ditempel URL lengkap Google Spreadsheet, ekstrak ID otomatis
  const urlMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  const spreadsheetId = urlMatch ? urlMatch[1] : raw;
  return SpreadsheetApp.openById(spreadsheetId);
}

function getSheet(name) {
  const ss = getSpreadsheet();
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Sheet ' + name + ' belum diinisialisasi.');
  return sheet;
}

function initializeDatabase() {
  const ss = getSpreadsheet();
  Object.entries(DATABASE_SCHEMA).forEach(([sheetName, headers]) => {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) sheet = ss.insertSheet(sheetName);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0F172A')
        .setFontColor('#FFFFFF');
    }
  });
  initializeSettings();
  seedDefaultAdmin();
  return { success: true, message: '9 Sheet DB_ABSENSI_GURU berhasil dibuat.', sheets: Object.keys(DATABASE_SCHEMA) };
}

function initializeSettings() {
  const sheet = getSheet('PENGATURAN');
  if (sheet.getLastRow() >= 2) return;
  const defaults = [
    ['SET001', 'JamMasuk', '07:00', 'Jam mulai absensi datang'],
    ['SET002', 'JamMasukSelesai', '09:00', 'Batas akhir absensi datang'],
    ['SET003', 'BatasTerlambat', '09:00', 'Batas toleransi keterlambatan'],
    ['SET004', 'JamPulang', '12:00', 'Jam mulai absensi pulang'],
    ['SET005', 'JamPulangSelesai', '16:00', 'Batas akhir absensi pulang'],
    ['SET006', 'HariAktif', 'SEMUA', 'Hari aktif absensi (SEMUA = setiap hari)'],
    ['SET007', 'ZonaWaktu', 'Asia/Makassar', 'Zona waktu sekolah (WITA)'],
    ['SET008', 'MasaBerlakuQR', '60', 'Masa berlaku token QR (detik)'],
    ['SET009', 'ValidasiGPS', 'TRUE', 'Aktifkan validasi radius GPS'],
    ['SET010', 'RadiusSekolah', '150', 'Radius area sekolah (meter)'],
    ['SET011', 'SchoolLat', '-5.147665', 'Latitude sekolah'],
    ['SET012', 'SchoolLng', '119.432732', 'Longitude sekolah'],
  ];
  sheet.getRange(2, 1, defaults.length, 4).setValues(defaults);
}

function seedDefaultAdmin() {
  const sheet = getSheet('USERS');
  if (sheet.getLastRow() >= 2) return;
  const salt = Utilities.getUuid().slice(0, 12);
  const hash = hashPassword('admin123', salt); // Segera ganti setelah login pertama!
  sheet.appendRow(['USR-ADMIN', 'admin', hash, salt, 'ADMIN', 'ADMIN', 'AKTIF', new Date().toISOString()]);
}