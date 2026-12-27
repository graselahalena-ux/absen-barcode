function getDashboardData() {
  const today = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
  const gurus = sheetToObjects('GURU').filter((g) => g.Status === 'AKTIF');
  const todayAbs = sheetToObjects('ABSENSI').filter((a) => String(a.Tanggal).slice(0, 10) === today);

  const hadir = todayAbs.filter((a) => a.StatusMasuk === 'TEPAT_WAKTU' || a.StatusMasuk === 'TERLAMBAT').length;
  const terlambat = todayAbs.filter((a) => a.StatusMasuk === 'TERLAMBAT').length;
  const izin = todayAbs.filter((a) => a.StatusMasuk === 'IZIN' || a.StatusMasuk === 'DINAS_LUAR').length;
  const sakit = todayAbs.filter((a) => a.StatusMasuk === 'SAKIT').length;
  const pulang = todayAbs.filter((a) => a.StatusPulang === 'PULANG').length;
  const tidakHadir = Math.max(0, gurus.length - hadir - izin - sakit);

  return {
    success: true,
    tanggal: today,
    summary: { totalGuru: gurus.length, hadir, terlambat, izin, sakit, tidakHadir, pulang },
    recent: todayAbs.slice(-10).reverse(),
  };
}

function getGuruDashboard(session) {
  const settings = getPengaturanMap();
  const tz = settings.ZonaWaktu || CONFIG.TIMEZONE;
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const guru = sheetToObjects('GURU').find((g) => String(g.GuruID) === String(session.guruId)) || {
    GuruID: session.guruId,
    NIP: session.nip || '',
    Nama: session.nama || session.username,
    Jabatan: session.jabatan || 'Guru',
    Mapel: session.mapel || '',
    Email: session.email || '',
    NoHP: '',
    Status: 'AKTIF',
  };

  const myAbs = sheetToObjects('ABSENSI').filter((a) => String(a.GuruID) === String(session.guruId));
  const todayRecord = myAbs.find((a) => String(a.Tanggal).slice(0, 10) === today) || null;
  const myIzin = sheetToObjects('IZIN').filter((i) => String(i.GuruID) === String(session.guruId));

  const tepatWaktu = myAbs.filter((a) => a.StatusMasuk === 'TEPAT_WAKTU').length;
  const terlambat = myAbs.filter((a) => a.StatusMasuk === 'TERLAMBAT').length;
  const sudahPulang = myAbs.filter((a) => a.StatusPulang === 'PULANG').length;
  const izinCount = myIzin.filter((i) => String(i.StatusPersetujuan).toUpperCase() === 'DISETUJUI' && String(i.JenisIzin).toLowerCase().indexOf('sakit') === -1).length;
  const sakitCount = myIzin.filter((i) => String(i.StatusPersetujuan).toUpperCase() === 'DISETUJUI' && String(i.JenisIzin).toLowerCase().indexOf('sakit') !== -1).length;

  return {
    success: true,
    tanggal: today,
    schoolName: CONFIG.SCHOOL_NAME,
    guru: Object.assign({}, guru, { qrValue: getPermanentGuruQr(guru.GuruID) }),
    todayRecord: todayRecord,
    settings: {
      JamMasuk: settings.JamMasuk || '07:00',
      JamMasukSelesai: settings.JamMasukSelesai || '09:00',
      BatasTerlambat: settings.BatasTerlambat || '09:00',
      JamPulang: settings.JamPulang || '12:00',
      JamPulangSelesai: settings.JamPulangSelesai || '16:00',
      HariAktif: settings.HariAktif || 'SEMUA',
    },
    summary: {
      totalHadir: tepatWaktu + terlambat,
      tepatWaktu: tepatWaktu,
      terlambat: terlambat,
      sudahPulang: sudahPulang,
      izin: izinCount,
      sakit: sakitCount,
      izinPending: myIzin.filter((i) => String(i.StatusPersetujuan).toUpperCase() === 'MENUNGGU').length,
    },
    recent: myAbs.slice(-10).reverse(),
  };
}

function getRiwayatAbsensi(payload, session) {
  const rows = sheetToObjects('ABSENSI');
  const targetGuruId = session.role === 'ADMIN' && payload.guruId ? payload.guruId : session.guruId;
  return { success: true, data: rows.filter((r) => String(r.GuruID) === String(targetGuruId)).reverse() };
}

function getLaporanAbsensi(filter) {
  let rows = sheetToObjects('ABSENSI');
  if (filter.startDate) rows = rows.filter((r) => String(r.Tanggal).slice(0, 10) >= filter.startDate);
  if (filter.endDate) rows = rows.filter((r) => String(r.Tanggal).slice(0, 10) <= filter.endDate);
  if (filter.status) rows = rows.filter((r) => r.StatusMasuk === filter.status);
  if (filter.guruId) rows = rows.filter((r) => r.GuruID === filter.guruId);
  return { success: true, data: rows.reverse() };
}