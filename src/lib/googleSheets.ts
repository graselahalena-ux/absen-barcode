import type { DatabaseState } from '../types';

export const SHEET_HEADERS: Record<string, string[]> = {
  USERS: ['UserID', 'Username', 'PasswordHash', 'Salt', 'Role', 'GuruID', 'Status', 'CreatedAt'],
  GURU: ['GuruID', 'NIP', 'Nama', 'JenisKelamin', 'Jabatan', 'Mapel', 'NoHP', 'Email', 'Alamat', 'Foto', 'Status'],
  ABSENSI: [
    'AbsensiID',
    'Tanggal',
    'GuruID',
    'Nama',
    'JamMasuk',
    'JamPulang',
    'StatusMasuk',
    'StatusPulang',
    'Keterlambatan',
    'LokasiMasuk',
    'LokasiPulang',
    'DeviceInfo',
    'CreatedAt',
  ],
  IZIN: [
    'IzinID',
    'GuruID',
    'TanggalMulai',
    'TanggalSelesai',
    'JenisIzin',
    'Keterangan',
    'Lampiran',
    'StatusPersetujuan',
    'CatatanAdmin',
    'CreatedAt',
  ],
  PENGATURAN: ['SettingID', 'NamaPengaturan', 'NilaiPengaturan', 'Keterangan'],
  QR_TOKEN: ['TokenID', 'TokenHash', 'CreatedAt', 'ExpiresAt', 'Status'],
  LOG_AKTIVITAS: ['LogID', 'UserID', 'Aktivitas', 'Waktu', 'IPInfo', 'Keterangan'],
  HARI_LIBUR: ['LiburID', 'Tanggal', 'NamaLibur', 'Keterangan'],
  DEVICE: ['DeviceID', 'GuruID', 'DeviceName', 'DeviceFingerprint', 'Status', 'RegisteredAt'],
};

export const SHEET_ORDER = Object.keys(SHEET_HEADERS);

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTabs: Array<{ sheetId: number; title: string; rowCount: number }>;
}

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

async function parseError(res: Response): Promise<SheetsApiError> {
  let msg = `Google Sheets API error (${res.status})`;
  try {
    const json = await res.json();
    if (json?.error?.message) msg = json.error.message;
  } catch {
    // ignore json parse failure
  }
  return new SheetsApiError(res.status, msg);
}

export async function createDatabaseSpreadsheet(
  accessToken: string,
  title = 'DB_ABSENSI_GURU'
): Promise<SpreadsheetMeta> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title, locale: 'id_ID', timeZone: 'Asia/Makassar' },
      sheets: SHEET_ORDER.map((name, idx) => ({
        properties: {
          sheetId: idx + 1,
          title: name,
          index: idx,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  if (!createRes.ok) throw await parseError(createRes);
  const created = await createRes.json();
  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string = created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // Style header rows with navy background + white bold text
  const formatRequests = SHEET_ORDER.map((name, idx) => ({
    repeatCell: {
      range: {
        sheetId: idx + 1,
        startRowIndex: 0,
        endRowIndex: 1,
        startColumnIndex: 0,
        endColumnIndex: SHEET_HEADERS[name].length,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.059, green: 0.09, blue: 0.165 }, // #0F172A
          textFormat: {
            foregroundColor: { red: 1, green: 1, blue: 1 },
            bold: true,
          },
          horizontalAlignment: 'LEFT',
        },
      },
      fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
    },
  }));

  await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests: formatRequests }),
  });

  // Write headers into all 9 sheets
  const valueData = SHEET_ORDER.map((name) => ({
    range: `'${name}'!A1`,
    values: [SHEET_HEADERS[name]],
  }));

  const valRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ valueInputOption: 'RAW', data: valueData }),
    }
  );
  if (!valRes.ok) throw await parseError(valRes);

  return {
    spreadsheetId,
    title,
    spreadsheetUrl,
    sheetTabs: SHEET_ORDER.map((name, idx) => ({
      sheetId: idx + 1,
      title: name,
      rowCount: 1,
    })),
  };
}

export async function getSpreadsheetInfo(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties.rowCount)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw await parseError(res);
  const json = await res.json();
  return {
    spreadsheetId: json.spreadsheetId,
    title: json.properties?.title || 'Google Spreadsheet',
    spreadsheetUrl: json.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${json.spreadsheetId}/edit`,
    sheetTabs: (json.sheets || []).map((s: { properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number } } }) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount || 0,
    })),
  };
}

export function buildSheetDataRows(db: DatabaseState): Record<string, Array<Array<string | number>>> {
  const cfg = db.pengaturan;
  return {
    USERS: [
      SHEET_HEADERS.USERS,
      ...db.users.map((u) => [
        u.userId,
        u.username,
        u.passwordHash,
        u.passwordSalt,
        u.role,
        u.guruId,
        u.status,
        u.createdAt,
      ]),
    ],
    GURU: [
      SHEET_HEADERS.GURU,
      ...db.guru.map((g) => [
        g.guruId,
        g.nip,
        g.nama,
        g.jenisKelamin,
        g.jabatan,
        g.mapel,
        g.noHp,
        g.email,
        g.alamat,
        g.foto.startsWith('/src/') ? '' : g.foto,
        g.status,
      ]),
    ],
    ABSENSI: [
      SHEET_HEADERS.ABSENSI,
      ...db.absensi.map((a) => [
        a.absensiId,
        a.tanggal,
        a.guruId,
        a.nama,
        a.jamMasuk,
        a.jamPulang,
        a.statusMasuk,
        a.statusPulang,
        a.keterlambatan,
        a.lokasiMasuk,
        a.lokasiPulang,
        a.deviceInfo,
        a.createdAt,
      ]),
    ],
    IZIN: [
      SHEET_HEADERS.IZIN,
      ...db.izin.map((i) => [
        i.izinId,
        i.guruId,
        i.tanggalMulai,
        i.tanggalSelesai,
        i.jenisIzin,
        i.keterangan,
        i.lampiranNama,
        i.statusPersetujuan,
        i.catatanAdmin,
        i.createdAt,
      ]),
    ],
    PENGATURAN: [
      SHEET_HEADERS.PENGATURAN,
      ['SET001', 'NamaSekolah', cfg.namaSekolah, 'Nama resmi sekolah'],
      ['SET002', 'AlamatSekolah', cfg.alamatSekolah, 'Alamat sekolah'],
      ['SET003', 'JamMasuk', cfg.jamMasuk, 'Jam mulai absensi datang'],
      ['SET004', 'JamMasukSelesai', cfg.jamMasukSelesai || '09:00', 'Batas akhir absensi datang'],
      ['SET005', 'BatasTerlambat', cfg.batasTerlambat, 'Batas toleransi keterlambatan'],
      ['SET006', 'JamPulang', cfg.jamPulang, 'Jam mulai absensi pulang'],
      ['SET007', 'JamPulangSelesai', cfg.jamPulangSelesai || '16:00', 'Batas akhir absensi pulang'],
      ['SET008', 'ZonaWaktu', cfg.zonaWaktu, 'Zona waktu sekolah'],
      ['SET009', 'MasaBerlakuQR', String(cfg.masaBerlakuQR), 'Dalam detik'],
      ['SET010', 'ValidasiGPS', cfg.validasiGPS ? 'TRUE' : 'FALSE', 'Aktifkan validasi GPS'],
      ['SET011', 'RadiusSekolah', String(cfg.radiusSekolah), 'Dalam meter'],
      ['SET012', 'SchoolLat', String(cfg.schoolLat), 'Latitude sekolah'],
      ['SET013', 'SchoolLng', String(cfg.schoolLng), 'Longitude sekolah'],
      ['SET014', 'HariAktif', cfg.hariKerja.length === 7 ? 'SEMUA' : cfg.hariKerja.join(','), 'Hari aktif absensi (1=Sen..7=Min)'],
    ],
    QR_TOKEN: [
      SHEET_HEADERS.QR_TOKEN,
      ...db.qrTokens.map((t) => [t.tokenId, t.tokenHash, t.createdAt, t.expiresAt, t.status]),
    ],
    LOG_AKTIVITAS: [
      SHEET_HEADERS.LOG_AKTIVITAS,
      ...db.logs.slice(0, 100).map((l) => [l.logId, l.userId, l.aktivitas, l.waktu, l.ipInfo, l.keterangan]),
    ],
    HARI_LIBUR: [
      SHEET_HEADERS.HARI_LIBUR,
      ...db.hariLibur.map((h) => [h.liburId, h.tanggal, h.namaLibur, h.keterangan]),
    ],
    DEVICE: [
      SHEET_HEADERS.DEVICE,
      ...db.devices.map((d) => [d.deviceId, d.guruId, d.deviceName, d.deviceFingerprint, d.status, d.registeredAt]),
    ],
  };
}

export async function syncDatabaseToSheets(
  accessToken: string,
  spreadsheetId: string,
  db: DatabaseState
): Promise<{ updatedCells: number; sheetCount: number }> {
  // Always read metadata first so we don't assume tab names blindly
  const meta = await getSpreadsheetInfo(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheetTabs.map((t) => t.title));
  const missingTabs = SHEET_ORDER.filter((name) => !existingTitles.has(name));

  // Create any missing tabs cleanly
  if (missingTabs.length > 0) {
    const addRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
          })),
        }),
      }
    );
    if (!addRes.ok) throw await parseError(addRes);
  }

  // Clear existing ranges first to prevent stale rows
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ranges: SHEET_ORDER.map((name) => `'${name}'!A1:Z1000`),
      }),
    }
  );
  if (!clearRes.ok) throw await parseError(clearRes);

  const rowMap = buildSheetDataRows(db);
  const data = SHEET_ORDER.map((name) => ({
    range: `'${name}'!A1`,
    values: rowMap[name],
  }));

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    }
  );
  if (!updateRes.ok) throw await parseError(updateRes);
  const json = await updateRes.json();
  return {
    updatedCells: json.totalUpdatedCells || 0,
    sheetCount: SHEET_ORDER.length,
  };
}

export async function fetchSheetPreview(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  maxRows = 25
): Promise<string[][]> {
  const range = encodeURIComponent(`'${sheetTitle}'!A1:N${maxRows}`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw await parseError(res);
  const json = await res.json();
  return (json.values as string[][]) || [];
}
