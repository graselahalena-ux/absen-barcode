/**
 * AbsensiQR Sekolah — Entry Point & API Router
 * Deploy sebagai Web App: Execute as "Me", Who has access "Anyone"
 */
const CONFIG = {
  SPREADSHEET_ID: 'ISI_ID_GOOGLE_SPREADSHEET',
  TIMEZONE: 'Asia/Makassar',
  SCHOOL_NAME: 'SMP Negeri 1 Makassar',
  SESSION_TTL_HOURS: 24,
};

function doGet(e) {
  // Jika dipanggil dengan parameter ?view=json untuk health check
  if (e && e.parameter && e.parameter.health === '1') {
    return jsonResponse({ success: true, app: 'AbsensiQR Backend', tz: CONFIG.TIMEZONE });
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('AbsensiQR — ' + CONFIG.SCHOOL_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    return jsonResponse(apiDispatch(body.action, body.token, body.payload || {}));
  } catch (err) {
    return jsonResponse({ success: false, message: err.message || String(err) });
  }
}

/**
 * Router terpadu untuk doPost() DAN google.script.run.apiDispatch() dari Index.html
 */
function apiDispatch(action, token, payload) {
  try {
    const act = String(action || '').trim();
    const tok = String(token || '').trim();
    const data = payload || {};

    if (act === 'health') {
      return { success: true, app: 'AbsensiQR Backend', tz: CONFIG.TIMEZONE, school: CONFIG.SCHOOL_NAME };
    }
    if (act === 'getWebAppUrl') {
      return { success: true, url: ScriptApp.getService().getUrl() || '' };
    }
    if (act === 'loginUser') {
      return loginUser(data.username, data.password, data.expectedRole);
    }
    if (act === 'scanGuruQrEntry') {
      return scanGuruQrEntry(data);
    }

    // Semua endpoint selain login WAJIB memverifikasi session token di CacheService
    const session = verifySession(tok);
    if (!session) {
      return { success: false, code: 401, message: 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.' };
    }

    switch (act) {
      case 'getUserProfile':
        return getUserProfile(session);
      case 'getDashboardData':
        requireRole(session, 'ADMIN');
        return getDashboardData();
      case 'getGuruDashboard':
        requireRole(session, 'GURU');
        return getGuruDashboard(session);
      case 'getGuruQrCards':
        requireRole(session, 'ADMIN');
        return getGuruQrCards();
      case 'getGuru':
        requireRole(session, 'ADMIN');
        return getGuru(data);
      case 'addGuru':
        requireRole(session, 'ADMIN');
        return addGuru(data, session);
      case 'updateGuru':
        requireRole(session, 'ADMIN');
        return updateGuru(data, session);
      case 'deleteGuru':
        requireRole(session, 'ADMIN');
        return deleteGuru(data.guruId, session);
      case 'generateQRCode':
        requireRole(session, 'ADMIN');
        return generateDynamicQRToken(session);
      case 'processAbsensi':
        return processAbsensi(data, session);
      case 'getRiwayatAbsensi':
        return getRiwayatAbsensi(data, session);
      case 'getLaporanAbsensi':
        requireRole(session, 'ADMIN');
        return getLaporanAbsensi(data);
      case 'getIzin':
        return getIzin(session);
      case 'submitIzin':
        return submitIzin(data, session);
      case 'approveIzin':
        requireRole(session, 'ADMIN');
        return approveIzin(data, session);
      case 'getPengaturan':
        return getPengaturan();
      case 'updatePengaturan':
        requireRole(session, 'ADMIN');
        return updatePengaturan(data, session);
      case 'logout':
        return logoutUser(tok, session);
      default:
        return { success: false, message: 'Action tidak dikenali: ' + act };
    }
  } catch (err) {
    return { success: false, message: err.message || String(err) };
  }
}