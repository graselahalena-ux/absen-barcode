function getGuru(filter) {
  let rows = sheetToObjects('GURU').map((g) => ({
    GuruID: String(g.GuruID || '').trim(),
    NIP: String(g.NIP || ''),
    Nama: String(g.Nama || ''),
    JenisKelamin: String(g.JenisKelamin || 'Laki-laki'),
    Jabatan: String(g.Jabatan || ''),
    Mapel: String(g.Mapel || ''),
    NoHP: String(g.NoHP || ''),
    Email: String(g.Email || ''),
    Alamat: String(g.Alamat || ''),
    Foto: String(g.Foto || ''),
    Status: String(g.Status || 'AKTIF').toUpperCase(),
  }));
  if (filter && filter.status) rows = rows.filter((g) => g.Status === String(filter.status).toUpperCase());
  if (filter && filter.search) {
    const q = String(filter.search).toLowerCase();
    rows = rows.filter((g) => g.Nama.toLowerCase().includes(q) || g.NIP.includes(q) || g.GuruID.toLowerCase().includes(q));
  }
  return { success: true, data: rows };
}

function nextGuruId(sheet) {
  const values = sheet.getDataRange().getValues();
  let maxNum = 0;
  for (let i = 1; i < values.length; i++) {
    const m = String(values[i][0] || '').trim().match(/^GR-(\d+)$/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return 'GR-' + String(maxNum + 1).padStart(3, '0');
}

function addGuru(payload, session) {
  const nama = String((payload && payload.nama) || '').trim();
  if (!nama) return { success: false, message: 'Nama lengkap guru wajib diisi.' };

  const sheet = getSheet('GURU');
  const existingValues = sheet.getDataRange().getValues();
  const guruId = String((payload && payload.guruId) || '').trim().toUpperCase() || nextGuruId(sheet);

  for (let i = 1; i < existingValues.length; i++) {
    if (String(existingValues[i][0] || '').trim().toUpperCase() === guruId) {
      return { success: false, message: 'GuruID ' + guruId + ' sudah terdaftar.' };
    }
  }

  sheet.appendRow([
    guruId,
    String(payload.nip || '').trim(),
    nama,
    String(payload.jenisKelamin || 'Laki-laki').trim(),
    String(payload.jabatan || 'Guru Mata Pelajaran').trim(),
    String(payload.mapel || '').trim(),
    String(payload.noHp || '').trim(),
    String(payload.email || '').trim(),
    String(payload.alamat || '').trim(),
    String(payload.foto || '').trim(),
    String(payload.status || 'AKTIF').trim().toUpperCase(),
  ]);

  // Otomatis buat akun login di USERS (hindari duplikat username)
  const usersSheet = getSheet('USERS');
  const usersVals = usersSheet.getDataRange().getValues();
  let username = String(payload.username || (payload.email ? String(payload.email).split('@')[0] : guruId)).trim().toLowerCase();
  if (!username) username = guruId.toLowerCase();
  const usernameTaken = usersVals.slice(1).some((u) => String(u[1] || '').trim().toLowerCase() === username);
  if (usernameTaken) username = (username + '.' + guruId.replace(/[^a-z0-9]/gi, '')).toLowerCase();

  const salt = Utilities.getUuid().slice(0, 12);
  const hash = hashPassword(String(payload.password || 'guru123'), salt);
  usersSheet.appendRow(['USR-' + guruId, username, hash, salt, 'GURU', guruId, 'AKTIF', new Date().toISOString()]);

  SpreadsheetApp.flush();
  writeLog(session.userId, 'ADD_GURU', 'Menambah guru ' + nama + ' (' + guruId + ')');
  return { success: true, guruId: guruId, username: username, message: 'Data guru ' + nama + ' (' + guruId + ') berhasil disimpan ke Google Spreadsheet.' };
}

function updateGuru(payload, session) {
  const targetId = String((payload && payload.guruId) || '').trim().toUpperCase();
  if (!targetId) return { success: false, message: 'GuruID wajib dikirim untuk memperbarui data.' };

  const sheet = getSheet('GURU');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toUpperCase() === targetId) {
      const updated = [
        payload.nip !== undefined ? String(payload.nip).trim() : values[i][1],
        payload.nama !== undefined && String(payload.nama).trim() ? String(payload.nama).trim() : values[i][2],
        payload.jenisKelamin !== undefined ? String(payload.jenisKelamin).trim() : values[i][3],
        payload.jabatan !== undefined ? String(payload.jabatan).trim() : values[i][4],
        payload.mapel !== undefined ? String(payload.mapel).trim() : values[i][5],
        payload.noHp !== undefined ? String(payload.noHp).trim() : values[i][6],
        payload.email !== undefined ? String(payload.email).trim() : values[i][7],
        payload.alamat !== undefined ? String(payload.alamat).trim() : values[i][8],
        payload.foto !== undefined ? String(payload.foto).trim() : values[i][9],
        payload.status !== undefined && String(payload.status).trim() ? String(payload.status).trim().toUpperCase() : values[i][10],
      ];
      sheet.getRange(i + 1, 2, 1, 10).setValues([updated]);

      // Sinkronkan status akun di USERS jika diubah
      if (payload.status !== undefined) {
        const usersSheet = getSheet('USERS');
        const uVals = usersSheet.getDataRange().getValues();
        for (let u = 1; u < uVals.length; u++) {
          if (String(uVals[u][5] || '').trim().toUpperCase() === targetId) {
            usersSheet.getRange(u + 1, 7).setValue(String(payload.status).trim().toUpperCase());
          }
        }
      }

      SpreadsheetApp.flush();
      writeLog(session.userId, 'UPDATE_GURU', 'Memperbarui guru ' + targetId);
      return { success: true, message: 'Data guru ' + updated[1] + ' (' + targetId + ') berhasil diperbarui di Google Spreadsheet.' };
    }
  }
  return { success: false, message: 'Guru ' + targetId + ' tidak ditemukan di sheet GURU.' };
}

function deleteGuru(guruId, session) {
  const targetId = String(guruId || '').trim().toUpperCase();
  if (!targetId) return { success: false, message: 'GuruID wajib dikirim.' };

  const sheet = getSheet('GURU');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim().toUpperCase() === targetId) {
      const nama = values[i][2];
      sheet.deleteRow(i + 1);

      // Hapus juga akun terkait di sheet USERS
      const usersSheet = getSheet('USERS');
      const uVals = usersSheet.getDataRange().getValues();
      for (let u = uVals.length - 1; u >= 1; u--) {
        if (String(uVals[u][5] || '').trim().toUpperCase() === targetId) {
          usersSheet.deleteRow(u + 1);
        }
      }

      SpreadsheetApp.flush();
      writeLog(session.userId, 'DELETE_GURU', 'Menghapus guru ' + nama + ' (' + targetId + ')');
      return { success: true, message: 'Data guru ' + nama + ' (' + targetId + ') berhasil dihapus dari Google Spreadsheet.' };
    }
  }
  return { success: false, message: 'Guru ' + targetId + ' tidak ditemukan di sheet GURU.' };
}