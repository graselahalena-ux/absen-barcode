function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sha256(str) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return digest.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

function sheetToObjects(sheetName) {
  const sheet = getSheet(sheetName);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).map((row) => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function getPengaturanMap() {
  const map = {};
  sheetToObjects('PENGATURAN').forEach((r) => { map[r.NamaPengaturan] = r.NilaiPengaturan; });
  return map;
}

function getPengaturan() {
  return { success: true, data: getPengaturanMap() };
}

function updatePengaturan(payload, session) {
  const sheet = getSheet('PENGATURAN');
  const values = sheet.getDataRange().getValues();
  Object.entries(payload || {}).forEach(([key, val]) => {
    let found = false;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][1] || '').trim() === String(key).trim()) {
        sheet.getRange(i + 1, 3).setValue(String(val));
        found = true;
        break;
      }
    }
    if (!found) sheet.appendRow(['SET-' + Date.now().toString(36), String(key).trim(), String(val), 'Diperbarui dari aplikasi']);
  });
  SpreadsheetApp.flush();
  writeLog(session.userId, 'UPDATE_PENGATURAN', 'Konfigurasi sistem diperbarui.');
  return { success: true, message: 'Pengaturan disimpan ke Google Spreadsheet.' };
}

function calcLateMinutes(actualHHMMSS, limitHHMM) {
  const a = String(actualHHMMSS).split(':').map(Number);
  const l = String(limitHHMM).split(':').map(Number);
  const diff = (a[0] * 60 + a[1]) - (l[0] * 60 + l[1]);
  return diff > 0 ? diff : 0;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function writeLog(userId, aktivitas, keterangan) {
  try {
    getSheet('LOG_AKTIVITAS').appendRow([
      'LOG-' + Date.now().toString(36).toUpperCase(),
      userId || 'SYSTEM',
      aktivitas,
      new Date().toISOString(),
      'GAS WebApp',
      String(keterangan || ''),
    ]);
  } catch (e) {}
}