/**
 * Masuk langsung Guru tanpa halaman login:
 * Validasi QR/Barcode berisi GuruID -> catat absensi Masuk/Pulang -> buat sesi -> langsung buka Dashboard Guru.
 */
function scanGuruQrEntry(payload) {
  const rawQr = String((payload && payload.qrToken) || '').trim();
  const guruCheck = validateGuruQr(rawQr);
  if (!guruCheck.valid) {
    return { success: false, message: guruCheck.message };
  }

  const sess = createGuruSession(guruCheck.guru);
  const actionType = String((payload && payload.actionType) || 'AUTO').toUpperCase();
  const hasGps = Boolean(payload && Number(payload.lat) && Number(payload.lng));

  const absRes = processAbsensi(
    {
      actionType: actionType,
      qrToken: guruCheck.guruId,
      lat: hasGps ? Number(payload.lat) : 0,
      lng: hasGps ? Number(payload.lng) : 0,
      allowNoGps: true,
      deviceInfo: (payload && payload.deviceInfo) || 'Scan Barcode/QR Guru',
    },
    sess.user
  );

  writeLog(sess.user.userId, 'QR_ENTRY', guruCheck.guruId + ' ' + guruCheck.guru.Nama + ' (' + actionType + ')');
  return {
    success: true,
    token: sess.token,
    user: sess.user,
    attendance: absRes,
    message: absRes.message,
  };
}

function processAbsensi(payload, session) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { success: false, message: 'Server sedang sibuk memproses absensi lain. Coba ulangi sesaat lagi.' };
  }
  try {
    const requestedAction = String(payload.actionType || 'AUTO').toUpperCase();
    const rawQr = String(payload.qrToken || '').trim();
    const isAdminKiosk = session.role === 'ADMIN';

    let targetGuruId = '';
    let targetGuru = null;

    if (isAdminKiosk) {
      // Kiosk/Admin memindai QR Code permanen milik masing-masing guru
      const guruCheck = validateGuruQr(rawQr);
      if (!guruCheck.valid) return { success: false, message: guruCheck.message };
      targetGuruId = guruCheck.guruId;
      targetGuru = guruCheck.guru;
    } else {
      // Guru melakukan absensi menggunakan QR Code permanen miliknya (atau token dinamis)
      const guruCheck = validateGuruQr(rawQr);
      if (guruCheck.valid) {
        if (String(guruCheck.guruId).toUpperCase() !== String(session.guruId).toUpperCase()) {
          return { success: false, message: 'QR Code ini milik guru lain. Gunakan QR Code pribadi Anda.' };
        }
        targetGuruId = guruCheck.guruId;
        targetGuru = guruCheck.guru;
      } else {
        const qrCheck = validateQRToken(rawQr);
        if (!qrCheck.valid) {
          return { success: false, message: 'QR Code tidak valid. Scan QR Code pribadi Anda (' + session.guruId + ').' };
        }
        targetGuruId = session.guruId;
        targetGuru = sheetToObjects('GURU').find((g) => String(g.GuruID) === String(session.guruId)) || null;
      }
    }

    const settings = getPengaturanMap();
    const tz = settings.ZonaWaktu || CONFIG.TIMEZONE;
    const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const nowTime = Utilities.formatDate(new Date(), tz, 'HH:mm:ss');

    // Validasi hari libur
    const holidays = sheetToObjects('HARI_LIBUR');
    const holiday = holidays.find((h) => String(h.Tanggal).slice(0, 10) === today);
    if (holiday) return { success: false, message: 'Hari ini libur: ' + holiday.NamaLibur };

    // Validasi radius GPS (dilewati saat dipindai di Kiosk Sekolah atau saat GPS tidak tersedia pada Scan QR Langsung Guru)
    const lat = Number(payload.lat);
    const lng = Number(payload.lng);
    const allowNoGps = Boolean(payload.allowNoGps);
    let lokasiStr = isAdminKiosk ? 'Kiosk Sekolah' : (allowNoGps ? 'Scan Barcode/QR Guru' : 'GPS nonaktif');
    if (!isAdminKiosk && String(settings.ValidasiGPS).toUpperCase() === 'TRUE') {
      if (!lat || !lng) {
        if (!allowNoGps) {
          return { success: false, message: 'Koordinat GPS wajib dikirim.' };
        }
      } else {
        const dist = haversineMeters(lat, lng, Number(settings.SchoolLat), Number(settings.SchoolLng));
        lokasiStr = lat.toFixed(5) + ', ' + lng.toFixed(5) + ' (' + dist + ' m)';
        if (dist > Number(settings.RadiusSekolah || 150)) {
          writeLog(session.userId, 'ABSENSI_DITOLAK', 'Di luar radius GPS: ' + dist + ' m');
          return { success: false, message: 'Lokasi Anda di luar radius sekolah (' + dist + ' meter).' };
        }
      }
    }

    const namaGuru = targetGuru ? String(targetGuru.Nama) : String(session.nama || session.username);
    const sheet = getSheet('ABSENSI');
    const values = sheet.getDataRange().getValues();
    let rowIndex = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][1]).slice(0, 10) === today && String(values[i][2]) === String(targetGuruId)) {
        rowIndex = i + 1; // 1-indexed
        break;
      }
    }

    // Tentukan mode efektif (AUTO -> Masuk dulu, lalu Pulang)
    let actionType = requestedAction;
    if (actionType === 'AUTO') {
      if (rowIndex === -1 || !values[rowIndex - 1][4]) {
        actionType = 'MASUK';
      } else if (!values[rowIndex - 1][5]) {
        actionType = 'PULANG';
      } else {
        return {
          success: false,
          alreadyComplete: true,
          guruId: targetGuruId,
          namaGuru: namaGuru,
          message: namaGuru + ' sudah absen masuk (' + values[rowIndex - 1][4] + ') dan pulang (' + values[rowIndex - 1][5] + ') hari ini.',
        };
      }
    }

    if (actionType === 'MASUK') {
      if (rowIndex > 0 && values[rowIndex - 1][4]) {
        return {
          success: false,
          guruId: targetGuruId,
          namaGuru: namaGuru,
          message: namaGuru + ' sudah melakukan absensi masuk hari ini (' + values[rowIndex - 1][4] + ').',
        };
      }
      const lateMins = calcLateMinutes(nowTime, settings.BatasTerlambat || '07:15');
      const statusMasuk = lateMins > 0 ? 'TERLAMBAT' : 'TEPAT_WAKTU';
      const absId = 'ABS-' + today.replace(/-/g, '') + '-' + targetGuruId;
      sheet.appendRow([
        absId, today, targetGuruId, namaGuru, nowTime, '', statusMasuk, 'BELUM_PULANG',
        lateMins, lokasiStr, '-', String(payload.deviceInfo || (isAdminKiosk ? 'Kiosk QR Sekolah' : 'Portal Guru')), new Date().toISOString(),
      ]);
      SpreadsheetApp.flush();
      writeLog(session.userId, 'ABSENSI_MASUK', targetGuruId + ' ' + namaGuru + ' - ' + statusMasuk + ' (' + nowTime + ')');
      return {
        success: true,
        mode: 'MASUK',
        guruId: targetGuruId,
        namaGuru: namaGuru,
        message: 'Absensi MASUK berhasil untuk ' + namaGuru + '.',
        timestamp: nowTime,
        statusMasuk: statusMasuk,
        keterlambatan: lateMins,
      };
    }

    // PULANG
    if (rowIndex === -1 || !values[rowIndex - 1][4]) {
      return {
        success: false,
        guruId: targetGuruId,
        namaGuru: namaGuru,
        message: namaGuru + ' belum melakukan absensi masuk hari ini.',
      };
    }
    if (values[rowIndex - 1][5]) {
      return {
        success: false,
        guruId: targetGuruId,
        namaGuru: namaGuru,
        message: namaGuru + ' sudah melakukan absensi pulang hari ini (' + values[rowIndex - 1][5] + ').',
      };
    }
    sheet.getRange(rowIndex, 6).setValue(nowTime); // JamPulang
    sheet.getRange(rowIndex, 8).setValue('PULANG'); // StatusPulang
    sheet.getRange(rowIndex, 11).setValue(lokasiStr); // LokasiPulang
    SpreadsheetApp.flush();
    writeLog(session.userId, 'ABSENSI_PULANG', targetGuruId + ' ' + namaGuru + ' pulang pukul ' + nowTime);
    return {
      success: true,
      mode: 'PULANG',
      guruId: targetGuruId,
      namaGuru: namaGuru,
      message: 'Absensi PULANG berhasil untuk ' + namaGuru + '.',
      timestamp: nowTime,
    };
  } finally {
    lock.releaseLock();
  }
}