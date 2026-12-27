function getGuru(filter) {
  let rows = sheetToObjects('GURU');
  if (filter && filter.status) rows = rows.filter((g) => g.Status === filter.status);
  if (filter && filter.search) {
    const q = String(filter.search).toLowerCase();
    rows = rows.filter((g) => String(g.Nama).toLowerCase().includes(q) || String(g.NIP).includes(q));
  }
  return { success: true, data: rows };
}

function addGuru(payload, session) {
  const guruId = payload.guruId || ('GR-' + Date.now().toString().slice(-4));
  const sheet = getSheet('GURU');
  sheet.appendRow([
    guruId, payload.nip || '', payload.nama, payload.jenisKelamin || 'Laki-laki',
    payload.jabatan || 'Guru Mata Pelajaran', payload.mapel || '', payload.noHp || '',
    payload.email || '', payload.alamat || '', payload.foto || '', payload.status || 'AKTIF',
  ]);
  // Otomatis buat akun login di USERS
  const username = (payload.username || (payload.email || guruId).split('@')[0]).toLowerCase();
  const salt = Utilities.getUuid().slice(0, 12);
  const hash = hashPassword(payload.password || 'guru123', salt);
  getSheet('USERS').appendRow(['USR-' + guruId, username, hash, salt, 'GURU', guruId, 'AKTIF', new Date().toISOString()]);
  writeLog(session.userId, 'ADD_GURU', 'Menambah guru ' + payload.nama + ' (' + guruId + ')');
  return { success: true, guruId, message: 'Data guru berhasil ditambahkan.' };
}

function updateGuru(payload, session) {
  const sheet = getSheet('GURU');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === payload.guruId) {
      sheet.getRange(i + 1, 2, 1, 10).setValues([[
        payload.nip || values[i][1], payload.nama || values[i][2], payload.jenisKelamin || values[i][3],
        payload.jabatan || values[i][4], payload.mapel || values[i][5], payload.noHp || values[i][6],
        payload.email || values[i][7], payload.alamat || values[i][8], payload.foto || values[i][9],
        payload.status || values[i][10],
      ]]);
      writeLog(session.userId, 'UPDATE_GURU', 'Memperbarui guru ' + payload.guruId);
      return { success: true, message: 'Data guru diperbarui.' };
    }
  }
  return { success: false, message: 'Guru tidak ditemukan.' };
}

function deleteGuru(guruId, session) {
  const sheet = getSheet('GURU');
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === guruId) {
      sheet.deleteRow(i + 1);
      writeLog(session.userId, 'DELETE_GURU', 'Menghapus guru ' + guruId);
      return { success: true, message: 'Data guru dihapus.' };
    }
  }
  return { success: false, message: 'Guru tidak ditemukan.' };
}