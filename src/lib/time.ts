export const DEFAULT_TZ = 'Asia/Makassar';

export function getZonedParts(date: Date = new Date(), timeZone: string = DEFAULT_TZ) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const isoWeekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
    dateStr: `${map.year}-${map.month}-${map.day}`,
    timeStr: `${map.hour}:${map.minute}:${map.second}`,
    weekday: isoWeekdayMap[map.weekday] ?? 1,
  };
}

export function getTodayStr(timeZone: string = DEFAULT_TZ): string {
  return getZonedParts(new Date(), timeZone).dateStr;
}

export function getNowTimeStr(timeZone: string = DEFAULT_TZ): string {
  return getZonedParts(new Date(), timeZone).timeStr;
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateTimeWita(isoOrDate: string | Date, timeZone: string = DEFAULT_TZ): string {
  const dt = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(dt.getTime())) return String(isoOrDate);
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(dt);
  const tzLabel = timeZone === 'Asia/Makassar' ? 'WITA' : timeZone === 'Asia/Jakarta' ? 'WIB' : timeZone === 'Asia/Jayapura' ? 'WIT' : timeZone;
  return `${formatted} ${tzLabel}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function getOffsetDateStr(daysAgo: number, baseDateStr?: string): string {
  const base = baseDateStr ? new Date(`${baseDateStr}T12:00:00Z`) : new Date(`${getTodayStr()}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() - daysAgo);
  return base.toISOString().slice(0, 10);
}

export function calculateLateMinutes(actualTimeStr: string, batasTerlambat: string): number {
  const [ah, am] = actualTimeStr.split(':').map(Number);
  const [bh, bm] = batasTerlambat.split(':').map(Number);
  const actualMins = (ah || 0) * 60 + (am || 0);
  const limitMins = (bh || 0) * 60 + (bm || 0);
  return actualMins > limitMins ? actualMins - limitMins : 0;
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function getTzShortLabel(tz: string): string {
  if (tz === 'Asia/Makassar') return 'WITA';
  if (tz === 'Asia/Jakarta') return 'WIB';
  if (tz === 'Asia/Jayapura') return 'WIT';
  return tz;
}
