// SHA-256 salted hashing via Web Crypto API with deterministic fallback for non-secure contexts
export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal deterministic fallback (only used if subtle crypto unavailable)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}::${password}::ABSENSI_GURU_SALT_V1`);
}

export function generateSalt(length = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const values = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values);
    for (let i = 0; i < length; i++) result += chars[values[i] % chars.length];
  } else {
    for (let i = 0; i < length; i++) result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function generateUniqueId(prefix: string): string {
  const rand = generateSalt(6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

export function generateQRTokenString(): string {
  const partA = generateSalt(8).toUpperCase();
  const partB = generateSalt(8).toUpperCase();
  return `SCHQR-${partA}-${partB}`;
}

export function getBrowserDeviceInfo(): { name: string; fingerprint: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown';
  let name = 'Perangkat Web';
  if (/iPhone/i.test(ua)) name = 'iPhone (Safari/Mobile)';
  else if (/iPad/i.test(ua)) name = 'iPad';
  else if (/Android/i.test(ua)) name = 'Android Smartphone';
  else if (/Mac OS X/i.test(ua)) name = 'macOS Desktop';
  else if (/Windows/i.test(ua)) name = 'Windows PC';
  else if (/Linux/i.test(ua)) name = 'Linux Desktop';

  const raw = [
    ua.slice(0, 60),
    typeof screen !== 'undefined' ? `${screen.width}x${screen.height}` : '0x0',
    typeof navigator !== 'undefined' ? navigator.language : 'id',
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  ].join('|');

  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  const fp = `DEV-${Math.abs(hash).toString(16).toUpperCase().padStart(8, '0')}`;
  return { name, fingerprint: fp };
}
