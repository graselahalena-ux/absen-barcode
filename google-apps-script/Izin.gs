function getIzin(session) {
  const rows = sheetToObjects('IZIN');
  const gurus = sheetToObjects('GURU');
  const filtered = session.role === 'ADMIN' ? rows : rows.filter((r) => r.GuruID === session.guruId);
  const enriched = filtered.map((r) => {
    const g = gurus.find((x) => x.GuruID === r.GuruID);
    return Object.assign({}, r, { NamaGuru: g ? g.Nama : r.GuruID });
  });
  return { success: true, data: enriched.reverse() };
}

function submitIzin(payload, session) {
  const izinId = 'IZN-' + Date.now().toString(36).toUpperCase();
  getSheet('IZIN').appendRow([
    izinId, session.guruId, payload.tanggalMulai, payload.tanggalSelesai || payload.tanggalMulai,
    payload.jenisIzin, payload.keterangan || '', payload.lampiran || '', 'MENUNGGU', '', new Date().toISOString(),
  ]);
  writeLog(session.userId, 'SUBMIT_IZIN', payload.jenisIzin + ' (' + payload.tanggalMulai + ')');
  return { success: true, izinId, message: 'Pengajuan izin berhasil dikirim.' };
}

function approveIzin(payload, session) {
  const sheet = getSheet('IZIN');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === payload.izinId) {
      const status = payload.status === 'DITOLAK' ? 'DITOLAK' : 'DISETUJUI';
      sheet.getRange(i + 1, 8).setValue(status);
      sheet.getRange(i + 1, 9).setValue(payload.catatanAdmin || '');
      writeLog(session.userId, 'APPROVE_IZIN', payload.izinId + ' -> ' + status);
      return { success: true, message: 'Status izin diperbarui menjadi ' + status };
    }
  }
  return { success: false, message: 'Pengajuan izin tidak ditemukan.' };
}