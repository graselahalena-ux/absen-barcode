function getIzin(session) {
  const rows = sheetToObjects('IZIN');
  const gurus = sheetToObjects('GURU');
  const filtered = session.role === 'ADMIN'
    ? rows
    : rows.filter((r) => String(r.GuruID || '').trim().toUpperCase() === String(session.guruId || '').trim().toUpperCase());
  const enriched = filtered.map((r) => {
    const g = gurus.find((x) => String(x.GuruID || '').trim().toUpperCase() === String(r.GuruID || '').trim().toUpperCase());
    return Object.assign({}, r, { NamaGuru: g ? String(g.Nama) : String(r.GuruID) });
  });
  return { success: true, data: enriched.reverse() };
}

function submitIzin(payload, session) {
  const izinId = 'IZN-' + Date.now().toString(36).toUpperCase();
  getSheet('IZIN').appendRow([
    izinId, String(session.guruId || ''), String(payload.tanggalMulai || ''), String(payload.tanggalSelesai || payload.tanggalMulai || ''),
    String(payload.jenisIzin || 'Izin pribadi'), String(payload.keterangan || ''), String(payload.lampiran || ''), 'MENUNGGU', '', new Date().toISOString(),
  ]);
  SpreadsheetApp.flush();
  writeLog(session.userId, 'SUBMIT_IZIN', payload.jenisIzin + ' (' + payload.tanggalMulai + ')');
  return { success: true, izinId: izinId, message: 'Pengajuan izin berhasil disimpan ke Google Spreadsheet.' };
}

function approveIzin(payload, session) {
  const targetId = String((payload && payload.izinId) || '').trim();
  const sheet = getSheet('IZIN');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      const status = payload.status === 'DITOLAK' ? 'DITOLAK' : 'DISETUJUI';
      sheet.getRange(i + 1, 8).setValue(status);
      sheet.getRange(i + 1, 9).setValue(String(payload.catatanAdmin || ''));
      SpreadsheetApp.flush();
      writeLog(session.userId, 'APPROVE_IZIN', targetId + ' -> ' + status);
      return { success: true, message: 'Status izin diperbarui menjadi ' + status + ' di Google Spreadsheet.' };
    }
  }
  return { success: false, message: 'Pengajuan izin tidak ditemukan.' };
}