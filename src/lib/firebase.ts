import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  writeBatch,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { DatabaseState } from '../types';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export const firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
// CRITICAL: Explicitly pass firestoreDatabaseId — never rely on (default)
export const firestoreDb: Firestore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on default-deny test path still proves live network reachability
    return true;
  }
}

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clamp(val: string | undefined, max: number): string {
  return String(val ?? '').slice(0, max);
}

export function formatFirestoreTimestamp(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function syncAppToFirestore(db: DatabaseState): Promise<{ docsWritten: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk dengan Google terlebih dahulu sebelum menyinkronkan ke Firebase.');
  }

  let docsWritten = 0;

  try {
    // 1. Write singleton schoolConfig/main
    const cfg = db.pengaturan;
    await setDoc(doc(firestoreDb, 'schoolConfig', 'main'), {
      configId: 'main',
      namaSekolah: clamp(cfg.namaSekolah, 160) || 'Sekolah',
      alamatSekolah: clamp(cfg.alamatSekolah, 300),
      jamMasuk: /^\d{2}:\d{2}$/.test(cfg.jamMasuk) ? cfg.jamMasuk : '07:00',
      batasTerlambat: /^\d{2}:\d{2}$/.test(cfg.batasTerlambat) ? cfg.batasTerlambat : '07:15',
      jamPulang: /^\d{2}:\d{2}$/.test(cfg.jamPulang) ? cfg.jamPulang : '14:00',
      zonaWaktu: clamp(cfg.zonaWaktu, 40) || 'Asia/Makassar',
      masaBerlakuQR: Math.min(600, Math.max(15, Number(cfg.masaBerlakuQR) || 60)),
      validasiGPS: Boolean(cfg.validasiGPS),
      schoolLat: Math.min(90, Math.max(-90, Number(cfg.schoolLat) || 0)),
      schoolLng: Math.min(180, Math.max(-180, Number(cfg.schoolLng) || 0)),
      radiusSekolah: Math.min(5000, Math.max(10, Number(cfg.radiusSekolah) || 150)),
      verifikasiPerangkat: Boolean(cfg.verifikasiPerangkat),
      spreadsheetId: clamp(cfg.spreadsheetId, 128),
      spreadsheetUrl: clamp(cfg.spreadsheetUrl, 300),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    docsWritten += 1;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'schoolConfig/main');
  }

  // 2. Sync teachers, holidays, leaveRequests, and latest attendance in chunked batches
  const ops: Array<{ path: string; id: string; data: Record<string, unknown> }> = [];

  for (const g of db.guru) {
    const id = sanitizeId(g.guruId, 'GR');
    ops.push({
      path: 'teachers',
      id,
      data: {
        guruId: id,
        nip: clamp(g.nip, 40),
        nama: clamp(g.nama, 140) || 'Guru',
        jenisKelamin: g.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
        jabatan: clamp(g.jabatan, 100) || 'Guru',
        mapel: clamp(g.mapel, 100) || '-',
        noHp: clamp(g.noHp, 32),
        email: clamp(g.email, 180),
        alamat: clamp(g.alamat, 260),
        status: g.status === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const h of db.hariLibur) {
    const id = sanitizeId(h.liburId, 'LBR');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.tanggal)) continue;
    ops.push({
      path: 'holidays',
      id,
      data: {
        liburId: id,
        tanggal: h.tanggal,
        namaLibur: clamp(h.namaLibur, 140) || 'Hari Libur',
        keterangan: clamp(h.keterangan, 240),
        createdAt: serverTimestamp(),
      },
    });
  }

  for (const iz of db.izin.slice(0, 50)) {
    const id = sanitizeId(iz.izinId, 'IZN');
    const gid = sanitizeId(iz.guruId, 'GR');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iz.tanggalMulai) || !/^\d{4}-\d{2}-\d{2}$/.test(iz.tanggalSelesai)) continue;
    ops.push({
      path: 'leaveRequests',
      id,
      data: {
        izinId: id,
        guruId: gid,
        namaGuru: clamp(iz.namaGuru, 140) || 'Guru',
        ownerUid: uid,
        tanggalMulai: iz.tanggalMulai,
        tanggalSelesai: iz.tanggalSelesai,
        jenisIzin: iz.jenisIzin,
        keterangan: clamp(iz.keterangan, 500) || '-',
        lampiranNama: clamp(iz.lampiranNama, 160),
        statusPersetujuan: iz.statusPersetujuan,
        catatanAdmin: clamp(iz.catatanAdmin, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const a of db.absensi.slice(0, 120)) {
    const id = sanitizeId(a.absensiId, 'ABS');
    const gid = sanitizeId(a.guruId, 'GR');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.tanggal)) continue;
    ops.push({
      path: 'attendance',
      id,
      data: {
        absensiId: id,
        tanggal: a.tanggal,
        guruId: gid,
        nama: clamp(a.nama, 140) || 'Guru',
        ownerUid: uid,
        jamMasuk: clamp(a.jamMasuk, 16),
        jamPulang: clamp(a.jamPulang, 16),
        statusMasuk: a.statusMasuk,
        statusPulang: a.statusPulang,
        keterlambatan: Math.min(1440, Math.max(0, Number(a.keterlambatan) || 0)),
        lokasiMasuk: clamp(a.lokasiMasuk, 160),
        lokasiPulang: clamp(a.lokasiPulang, 160),
        deviceInfo: clamp(a.deviceInfo, 160),
        keterangan: clamp(a.keterangan, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  // Commit in batches of max 400 docs
  const chunkSize = 400;
  for (let i = 0; i < ops.length; i += chunkSize) {
    const batch = writeBatch(firestoreDb);
    const slice = ops.slice(i, i + chunkSize);
    for (const item of slice) {
      batch.set(doc(firestoreDb, item.path, item.id), item.data);
    }
    try {
      await batch.commit();
      docsWritten += slice.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, slice[0]?.path || 'batch');
    }
  }

  // Record audit log entry
  const logId = `LOG-${Date.now().toString(36).toUpperCase()}`;
  try {
    await setDoc(doc(firestoreDb, 'auditLogs', logId), {
      logId,
      actorUid: uid,
      userName: clamp(auth.currentUser?.displayName || auth.currentUser?.email || 'Administrator', 140),
      aktivitas: 'Sinkronisasi Firestore',
      keterangan: clamp(`Berhasil menyinkronkan ${docsWritten} dokumen ke Firebase Firestore.`, 400),
      ipInfo: 'Web App',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${logId}`);
  }

  return { docsWritten: docsWritten + 1 };
}

export interface FirestoreCloudStats {
  teachers: number;
  attendance: number;
  leaveRequests: number;
  holidays: number;
  hasConfig: boolean;
}

export async function fetchFirestoreStats(): Promise<FirestoreCloudStats> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    return { teachers: 0, attendance: 0, leaveRequests: 0, holidays: 0, hasConfig: false };
  }

  let hasConfig = false;
  try {
    const cfgSnap = await getDocs(query(collection(firestoreDb, 'schoolConfig'), limit(5)));
    hasConfig = !cfgSnap.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'schoolConfig');
  }

  let teachers = 0;
  try {
    const snap = await getDocs(query(collection(firestoreDb, 'teachers'), limit(200)));
    teachers = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teachers');
  }

  let attendance = 0;
  try {
    const snap = await getDocs(query(collection(firestoreDb, 'attendance'), limit(500)));
    attendance = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }

  let leaveRequests = 0;
  try {
    const snap = await getDocs(query(collection(firestoreDb, 'leaveRequests'), limit(200)));
    leaveRequests = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaveRequests');
  }

  let holidays = 0;
  try {
    const snap = await getDocs(query(collection(firestoreDb, 'holidays'), limit(100)));
    holidays = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'holidays');
  }

  return { teachers, attendance, leaveRequests, holidays, hasConfig };
}

// Run startup connectivity test cleanly
void testConnection();
