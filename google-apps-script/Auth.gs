function hashPassword(password, salt) {
  const raw = salt + '::' + password + '::ABSENSI_GURU_SALT_V1';
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return digest.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

function loginUser(username, password, expectedRole) {
  const clean = String(username || '').trim().toLowerCase();
  if (!clean || !password) return { success: false, message: 'Username dan password wajib diisi.' };

  const rows = sheetToObjects('USERS');
  const user = rows.find((u) => String(u.Username).toLowerCase() === clean);
  if (!user) return { success: false, message: 'Username tidak ditemukan.' };
  if (String(user.Status).toUpperCase() !== 'AKTIF') {
    return { success: false, message: 'Akun nonaktif. Hubungi administrator.' };
  }

  const computed = hashPassword(String(password), String(user.Salt));
  if (computed !== String(user.PasswordHash)) {
    return { success: false, message: 'Password tidak sesuai.' };
  }

  const userRole = String(user.Role || '').toUpperCase();
  const reqRole = String(expectedRole || '').trim().toUpperCase();
  if (reqRole && userRole !== reqRole) {
    if (reqRole === 'GURU') {
      return { success: false, message: 'Akun ini adalah Administrator. Silakan masuk lewat tab Login Administrator.' };
    }
    return { success: false, message: 'Akun ini adalah akun Guru. Silakan masuk lewat tab Login Guru.' };
  }

  let guruInfo = null;
  if (userRole === 'GURU') {
    guruInfo = sheetToObjects('GURU').find((g) => String(g.GuruID) === String(user.GuruID)) || null;
  }

  const sessionToken = Utilities.getUuid() + '-' + Utilities.getUuid().slice(0, 8);
  const sessionData = {
    userId: user.UserID,
    username: user.Username,
    role: userRole,
    guruId: user.GuruID,
    nama: guruInfo ? guruInfo.Nama : (userRole === 'ADMIN' ? 'Administrator Sekolah' : user.Username),
    nip: guruInfo ? String(guruInfo.NIP || '') : '',
    mapel: guruInfo ? String(guruInfo.Mapel || '') : '',
    jabatan: guruInfo ? String(guruInfo.Jabatan || '') : '',
    email: guruInfo ? String(guruInfo.Email || '') : '',
    qrValue: userRole === 'GURU' ? String(user.GuruID || '').trim().toUpperCase() : '',
    issuedAt: new Date().toISOString(),
  };

  CacheService.getScriptCache().put('SES_' + sessionToken, JSON.stringify(sessionData), CONFIG.SESSION_TTL_HOURS * 3600);
  writeLog(user.UserID, 'LOGIN', 'Berhasil login sebagai ' + userRole);
  return { success: true, token: sessionToken, user: sessionData };
}

function createGuruSession(guruInfo) {
  const guruId = String(guruInfo.GuruID || '').trim();
  const users = sheetToObjects('USERS');
  const linkedUser = users.find((u) => String(u.GuruID || '').trim().toUpperCase() === guruId.toUpperCase());

  const sessionToken = Utilities.getUuid() + '-' + Utilities.getUuid().slice(0, 8);
  const sessionData = {
    userId: linkedUser ? linkedUser.UserID : ('QR-' + guruId),
    username: linkedUser ? linkedUser.Username : guruId.toLowerCase(),
    role: 'GURU',
    guruId: guruId,
    nama: String(guruInfo.Nama || guruId),
    nip: String(guruInfo.NIP || ''),
    mapel: String(guruInfo.Mapel || ''),
    jabatan: String(guruInfo.Jabatan || ''),
    email: String(guruInfo.Email || ''),
    qrValue: guruId.toUpperCase(),
    issuedAt: new Date().toISOString(),
  };

  CacheService.getScriptCache().put('SES_' + sessionToken, JSON.stringify(sessionData), CONFIG.SESSION_TTL_HOURS * 3600);
  return { token: sessionToken, user: sessionData };
}

function verifySession(token) {
  if (!token) return null;
  const cached = CacheService.getScriptCache().get('SES_' + token);
  if (!cached) return null;
  return JSON.parse(cached);
}

function requireRole(session, requiredRole) {
  if (!session || session.role !== requiredRole) {
    throw new Error('Akses ditolak: membutuhkan hak akses ' + requiredRole);
  }
}

function logoutUser(token, session) {
  if (token) CacheService.getScriptCache().remove('SES_' + token);
  if (session) writeLog(session.userId, 'LOGOUT', 'Pengguna keluar dari sesi.');
  return { success: true, message: 'Berhasil keluar.' };
}

function getUserProfile(session) {
  if (session.role === 'ADMIN') {
    return {
      success: true,
      user: session,
      profile: { nama: 'Administrator Sekolah', role: 'ADMIN', guruId: 'ADMIN' },
    };
  }
  const guru = sheetToObjects('GURU').find((g) => String(g.GuruID) === String(session.guruId));
  return {
    success: true,
    user: session,
    profile: guru
      ? Object.assign({}, guru, { qrValue: String(guru.GuruID || '').trim().toUpperCase() })
      : { GuruID: session.guruId, Nama: session.nama || session.username, qrValue: session.guruId },
  };
}