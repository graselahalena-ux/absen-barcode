function generateDynamicQRToken(session) {
  const settings = getPengaturanMap();
  const ttlSec = Number(settings.MasaBerlakuQR || 60);
  const now = new Date();
  const expires = new Date(now.getTime() + ttlSec * 1000);

  const plainToken = 'SCHQR-' + Utilities.getUuid().replace(/-/g, '').slice(0, 16).toUpperCase();
  const tokenHash = sha256(plainToken);
  const tokenId = 'QRT-' + Date.now().toString(36).toUpperCase();

  const sheet = getSheet('QR_TOKEN');
  sheet.appendRow([tokenId, tokenHash, now.toISOString(), expires.toISOString(), 'AKTIF']);
  writeLog(session.userId, 'GENERATE_QR', 'Token lokasi ' + tokenId + ' dibuat (TTL ' + ttlSec + ' dtk)');

  return {
    success: true,
    tokenId,
    tokenPlain: plainToken, // Hanya dikirim ke layar kiosk admin
    expiresAt: expires.toISOString(),
    ttlSeconds: ttlSec,
  };
}

function validateQRToken(scannedToken) {
  const hash = sha256(String(scannedToken || '').trim());
  const sheet = getSheet('QR_TOKEN');
  const values = sheet.getDataRange().getValues();
  const nowMs = Date.now();

  for (let i = values.length - 1; i >= 1; i--) {
    const [, tokenHash, , expiresAt, status] = values[i];
    if (tokenHash === hash && status === 'AKTIF') {
      if (new Date(expiresAt).getTime() >= nowMs) {
        return { valid: true };
      }
      return { valid: false, message: 'Token QR Code sudah kedaluwarsa.' };
    }
  }
  return { valid: false, message: 'Token QR Code tidak terdaftar atau tidak valid.' };
}

/**
 * QR Code permanen per guru (tidak berubah / tanpa kedaluwarsa).
 * Dipakai guru untuk absensi datang dan pulang di sekolah.
 */
function getPermanentGuruQr(guruId) {
  return String(guruId || '').trim().toUpperCase();
}

function getGuruQrCards() {
  const gurus = sheetToObjects('GURU');
  const cards = gurus.map((g) => ({
    GuruID: String(g.GuruID || '').trim(),
    NIP: String(g.NIP || ''),
    Nama: String(g.Nama || ''),
    Jabatan: String(g.Jabatan || ''),
    Mapel: String(g.Mapel || ''),
    Email: String(g.Email || ''),
    Status: String(g.Status || 'AKTIF'),
    qrValue: getPermanentGuruQr(g.GuruID),
  }));
  return { success: true, schoolName: CONFIG.SCHOOL_NAME, data: cards };
}

function validateGuruQr(scannedCode) {
  let clean = String(scannedCode || '').trim();
  if (!clean) return { valid: false, message: 'Kode QR kosong.' };
  // Dukung format "GR-001" maupun "QR-GURU:GR-001"
  if (clean.toUpperCase().indexOf('QR-GURU:') === 0) {
    clean = clean.slice(8).trim();
  }
  const normalized = clean.toUpperCase();
  const guru = sheetToObjects('GURU').find(
    (g) => String(g.GuruID || '').trim().toUpperCase() === normalized
  );
  if (!guru) {
    return { valid: false, message: 'QR Code guru (' + clean + ') tidak terdaftar di sheet GURU.' };
  }
  if (String(guru.Status || 'AKTIF').toUpperCase() !== 'AKTIF') {
    return { valid: false, message: 'Guru ' + guru.Nama + ' berstatus NONAKTIF.' };
  }
  return { valid: true, guruId: String(guru.GuruID).trim(), guru: guru };
}