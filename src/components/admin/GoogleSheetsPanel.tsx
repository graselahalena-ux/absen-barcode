import { useEffect, useState, useCallback } from 'react';
import {
  ExternalLink,
  Copy,
  Check,
  Plus,
  RefreshCw,
  UploadCloud,
  LogOut,
  Table2,
  Link2,
  Loader2,
  AlertCircle,
  X,
  Database,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DatabaseState } from '../../types';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  fetchFirestoreStats,
  syncAppToFirestore,
  type FirestoreCloudStats,
} from '../../lib/firebase';
import {
  clearGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogleSheets,
  signOutGoogle,
} from '../../lib/googleAuth';
import {
  createDatabaseSpreadsheet,
  extractSpreadsheetId,
  fetchSheetPreview,
  getSpreadsheetInfo,
  SHEET_ORDER,
  SheetsApiError,
  syncDatabaseToSheets,
  type SpreadsheetMeta,
} from '../../lib/googleSheets';
import { GoogleSignInButton } from '../GoogleSignInButton';

interface Props {
  db: DatabaseState;
  onSaveSpreadsheetLink: (spreadsheetId: string, spreadsheetUrl: string) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function GoogleSheetsPanel({ db, onSaveSpreadsheetLink, onToast }: Props) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [meta, setMeta] = useState<SpreadsheetMeta | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [manualInput, setManualInput] = useState(db.pengaturan.spreadsheetUrl || db.pengaturan.spreadsheetId || '');
  const [newTitle, setNewTitle] = useState('DB_ABSENSI_GURU');

  const [activeTab, setActiveTab] = useState('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [confirmModal, setConfirmModal] = useState<'none' | 'create' | 'sync' | 'firestore'>('none');
  const [mutating, setMutating] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [fsStats, setFsStats] = useState<FirestoreCloudStats | null>(null);
  const [fsLoading, setFsLoading] = useState(false);
  const [fsError, setFsError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const handleUnauthorized = useCallback((err: unknown) => {
    if (err instanceof SheetsApiError && err.status === 401) {
      clearGoogleAccessToken();
      setAccessToken(null);
      setNeedsAuth(true);
      setAuthNotice('Sesi Google Sheets Anda telah berakhir. Silakan hubungkan kembali.');
      return true;
    }
    return false;
  }, []);

  const loadMetadata = useCallback(
    async (token: string, spreadsheetId: string) => {
      setMetaLoading(true);
      setMetaError(null);
      try {
        const info = await getSpreadsheetInfo(token, spreadsheetId);
        setMeta(info);
        if (info.sheetTabs.length > 0) {
          setActiveTab((prev) =>
            info.sheetTabs.some((t) => t.title === prev) ? prev : info.sheetTabs[0].title
          );
        }
      } catch (err) {
        if (!handleUnauthorized(err)) {
          setMetaError(err instanceof Error ? err.message : 'Gagal memuat metadata Google Spreadsheet.');
          setMeta(null);
        }
      } finally {
        setMetaLoading(false);
      }
    },
    [handleUnauthorized]
  );

  const loadPreview = useCallback(
    async (token: string, spreadsheetId: string, tabTitle: string) => {
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const rows = await fetchSheetPreview(token, spreadsheetId, tabTitle, 25);
        setPreviewRows(rows);
      } catch (err) {
        if (!handleUnauthorized(err)) {
          setPreviewError(err instanceof Error ? err.message : 'Gagal membaca data sheet.');
          setPreviewRows([]);
        }
      } finally {
        setPreviewLoading(false);
      }
    },
    [handleUnauthorized]
  );

  // Auto-load saved spreadsheet metadata when connected
  useEffect(() => {
    if (accessToken && db.pengaturan.spreadsheetId && !meta) {
      void loadMetadata(accessToken, db.pengaturan.spreadsheetId);
    }
  }, [accessToken, db.pengaturan.spreadsheetId, meta, loadMetadata]);

  const loadCloudStats = useCallback(async () => {
    setFsLoading(true);
    setFsError(null);
    try {
      const stats = await fetchFirestoreStats();
      setFsStats(stats);
    } catch (err) {
      setFsError(err instanceof Error ? err.message.slice(0, 180) : 'Gagal membaca status Firestore.');
    } finally {
      setFsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!needsAuth && googleUser) {
      void loadCloudStats();
    }
  }, [needsAuth, googleUser, loadCloudStats]);

  async function handleSyncFirestore() {
    setConfirmModal('none');
    setFsLoading(true);
    setFsError(null);
    try {
      const res = await syncAppToFirestore(db);
      await loadCloudStats();
      onToast(
        'success',
        'Sinkronisasi Firebase berhasil',
        `${res.docsWritten} dokumen tersimpan ke Firestore.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan ke Firestore.';
      setFsError(msg.slice(0, 220));
      onToast('error', 'Sinkronisasi Firebase gagal', msg.slice(0, 140));
    } finally {
      setFsLoading(false);
    }
  }

  // Load preview rows when tab changes
  useEffect(() => {
    if (accessToken && meta?.spreadsheetId && activeTab) {
      void loadPreview(accessToken, meta.spreadsheetId, activeTab);
    }
  }, [accessToken, meta?.spreadsheetId, activeTab, loadPreview]);

  async function handleGoogleLogin() {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user, accessToken: token } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setAccessToken(token);
      setNeedsAuth(false);
      onToast('success', 'Terhubung ke Google Sheets', user.email || '');
      if (db.pengaturan.spreadsheetId) {
        await loadMetadata(token, db.pengaturan.spreadsheetId);
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : 'Koneksi dibatalkan atau pop-up diblokir. Izinkan pop-up lalu coba lagi.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }

  async function handleGoogleLogout() {
    await signOutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
    setMeta(null);
    setPreviewRows([]);
    setNeedsAuth(true);
    onToast('info', 'Koneksi Google Sheets diputus');
  }

  async function handleCreateSpreadsheet() {
    if (!accessToken) return;
    setConfirmModal('none');
    setMutating(true);
    setMetaError(null);
    try {
      const created = await createDatabaseSpreadsheet(accessToken, newTitle.trim() || 'DB_ABSENSI_GURU');
      setMeta(created);
      setActiveTab(created.sheetTabs[0]?.title || 'USERS');
      setManualInput(created.spreadsheetUrl);
      onSaveSpreadsheetLink(created.spreadsheetId, created.spreadsheetUrl);
      // Immediately populate initial data from app so spreadsheet isn't empty headers
      await syncDatabaseToSheets(accessToken, created.spreadsheetId, db);
      await loadPreview(accessToken, created.spreadsheetId, created.sheetTabs[0]?.title || 'USERS');
      onToast(
        'success',
        'Spreadsheet DB_ABSENSI_GURU dibuat',
        'Seluruh 9 sheet dan data aplikasi telah disalin ke akun Google Anda.'
      );
    } catch (err) {
      if (!handleUnauthorized(err)) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat spreadsheet.';
        setMetaError(msg);
        onToast('error', 'Gagal membuat spreadsheet', msg);
      }
    } finally {
      setMutating(false);
    }
  }

  async function handleConnectExisting() {
    if (!accessToken) return;
    const id = extractSpreadsheetId(manualInput);
    if (!id || id.length < 15) {
      setMetaError('Masukkan URL atau ID Google Spreadsheet yang valid.');
      return;
    }
    await loadMetadata(accessToken, id);
    const fullUrl = `https://docs.google.com/spreadsheets/d/${id}/edit`;
    onSaveSpreadsheetLink(id, fullUrl);
    onToast('success', 'Spreadsheet dihubungkan', `ID: ${id}`);
  }

  async function handleSyncData() {
    if (!accessToken || !meta) return;
    setConfirmModal('none');
    setMutating(true);
    try {
      const res = await syncDatabaseToSheets(accessToken, meta.spreadsheetId, db);
      await loadMetadata(accessToken, meta.spreadsheetId);
      if (activeTab) {
        await loadPreview(accessToken, meta.spreadsheetId, activeTab);
      }
      onToast(
        'success',
        'Sinkronisasi berhasil',
        `${res.sheetCount} sheet diperbarui (${res.updatedCells} sel ditulis).`
      );
    } catch (err) {
      if (!handleUnauthorized(err)) {
        onToast('error', 'Sinkronisasi gagal', err instanceof Error ? err.message : 'Terjadi kesalahan.');
      }
    } finally {
      setMutating(false);
    }
  }

  function handleCopy(text: string, key: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    onToast('info', `${label} disalin`);
    window.setTimeout(() => setCopiedKey(''), 1800);
  }

  const savedUrl = meta?.spreadsheetUrl || db.pengaturan.spreadsheetUrl || '';
  const savedId = meta?.spreadsheetId || db.pengaturan.spreadsheetId || '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Google Sheets API · Database Nyata Akun Google</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">Database Google Spreadsheet</h1>
          <p className="text-sm text-slate-500 mt-1">
            Buat, hubungkan, dan lihat isi langsung file <code className="font-mono text-slate-700">DB_ABSENSI_GURU</code> (9 sheet) di akun Google Anda.
          </p>
        </div>

        {!needsAuth && googleUser && (
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-slate-600 truncate max-w-[220px]">{googleUser.email}</span>
            <button
              type="button"
              onClick={() => void handleGoogleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Putuskan
            </button>
          </div>
        )}
      </div>

      {/* Saved Link Card (visible whenever a real spreadsheet has been created/linked) */}
      {savedId && savedUrl && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-700">Link Google Spreadsheet Tersimpan</p>
            <p className="text-base font-bold text-slate-900 mt-0.5 truncate">{meta?.title || 'DB_ABSENSI_GURU'}</p>
            <p className="text-xs font-mono text-slate-500 mt-1 truncate">{savedUrl}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy(savedId, 'id', 'Spreadsheet ID')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'id' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Salin ID
            </button>
            <button
              type="button"
              onClick={() => handleCopy(savedUrl, 'url', 'Link Spreadsheet')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              Salin Link
            </button>
            <a
              href={savedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka Spreadsheet
            </a>
          </div>
        </div>
      )}

      {/* Auth Gate */}
      {isCheckingAuth ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-slate-900" />
          Memeriksa status koneksi Google Sheets...
        </div>
      ) : needsAuth ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-xl mx-auto text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-sky-400 flex items-center justify-center mx-auto">
            <Table2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mt-4">
            Hubungkan ke Google Sheets
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Masuk dengan akun Google Anda untuk membuat spreadsheet <code className="font-mono text-slate-900">DB_ABSENSI_GURU</code> baru (lengkap 9 sheet), menyinkronkan data absensi, dan mendapatkan link spreadsheet asli yang dapat langsung dibuka.
          </p>

          {authNotice && (
            <div className="mt-4 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
              {authNotice}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <GoogleSignInButton onClick={() => void handleGoogleLogin()} loading={isSigningIn} />
          </div>
          <p className="text-[11px] text-slate-400 mt-5 leading-relaxed">
            Akses hanya meminta izin Google Sheets untuk membuat dan memperbarui file spreadsheet database Anda. Token akses disimpan sementara di memori browser.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Firebase Firestore Cloud Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-900 text-sky-400 flex items-center justify-center shrink-0">
                  <Database className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Firebase Firestore Cloud Database</h2>
                  <p className="text-xs font-mono text-slate-500 mt-0.5 break-all">
                    {FIREBASE_PROJECT_ID} · {FIRESTORE_DATABASE_ID}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Console
                </a>
                <button
                  type="button"
                  disabled={fsLoading}
                  onClick={() => setConfirmModal('firestore')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {fsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  Sinkronkan ke Firebase
                </button>
              </div>
            </div>

            {fsError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
                {fsError}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {[
                ['Konfigurasi', fsStats?.hasConfig ? 'Aktif' : 'Kosong'],
                ['Guru', fsStats ? fsStats.teachers : '-'],
                ['Absensi', fsStats ? fsStats.attendance : '-'],
                ['Pengajuan Izin', fsStats ? fsStats.leaveRequests : '-'],
                ['Hari Libur', fsStats ? fsStats.holidays : '-'],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="bg-slate-50/70 px-3.5 py-2.5">
                  <p className="text-[11px] text-slate-500">{lbl}</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">{val}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Create / Connect Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Buat Spreadsheet Baru</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Otomatis membuat 9 sheet (<code className="font-mono">USERS</code> s.d. <code className="font-mono">DEVICE</code>) dan mengisi seluruh data aplikasi saat ini.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="DB_ABSENSI_GURU"
                  className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => setConfirmModal('create')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {mutating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Buat & Isi Data
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Hubungkan Spreadsheet yang Sudah Ada</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tempelkan URL atau ID Google Spreadsheet jika Anda sudah membuatnya sebelumnya.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={metaLoading}
                  onClick={() => void handleConnectExisting()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Hubungkan
                </button>
              </div>
            </div>
          </div>

          {metaError && (
            <div className="flex items-start gap-2.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{metaError}</span>
            </div>
          )}

          {/* Live Sheet Explorer */}
          {metaLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-3">
              <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-40 w-full bg-slate-100 rounded animate-pulse" />
            </div>
          ) : meta ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Pratinjau Langsung: {meta.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {meta.sheetTabs.length} tab aktif · Menampilkan hingga 25 baris pertama per sheet
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={previewLoading}
                    onClick={() => activeTab && void loadPreview(accessToken!, meta.spreadsheetId, activeTab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                    Muat Ulang
                  </button>
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => setConfirmModal('sync')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Sinkronkan Ulang
                  </button>
                </div>
              </div>

              {/* Dynamic Sheet Tabs */}
              <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto thin-scroll">
                {meta.sheetTabs.map((tab) => (
                  <button
                    key={tab.sheetId}
                    type="button"
                    onClick={() => setActiveTab(tab.title)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                      activeTab === tab.title
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    {tab.title}
                  </button>
                ))}
              </div>

              {/* Data Grid */}
              <div className="overflow-x-auto">
                {previewLoading ? (
                  <div className="p-6 space-y-2.5">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-8 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : previewError ? (
                  <div className="p-8 text-center text-xs text-rose-700">{previewError}</div>
                ) : previewRows.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Sheet <span className="font-mono font-semibold">{activeTab}</span> masih kosong. Klik <strong>Sinkronkan Ulang</strong> untuk menulis header dan data aplikasi.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        {previewRows[0].map((col, idx) => (
                          <th key={idx} className="py-2.5 px-3.5 font-mono font-semibold text-slate-700 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/70">
                          {previewRows[0].map((_, cIdx) => (
                            <td key={cIdx} className="py-2 px-3.5 font-mono text-slate-600 whitespace-nowrap max-w-[260px] truncate">
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-sm text-slate-500">
              Belum ada Google Spreadsheet yang terhubung. Buat file <code className="font-mono text-slate-800">DB_ABSENSI_GURU</code> baru di atas atau tempelkan link spreadsheet Anda.
            </div>
          )}
        </div>
      )}

      {/* Explicit User Confirmation Modals for Mutating Operations */}
      {confirmModal === 'create' && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Buat Spreadsheet Baru?</h3>
              <button type="button" onClick={() => setConfirmModal('none')} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
              Aplikasi akan membuat file Google Spreadsheet baru bernama <span className="font-mono font-semibold text-slate-900">{newTitle.trim() || 'DB_ABSENSI_GURU'}</span> di akun Google Anda ({googleUser?.email}), lengkap dengan 9 sheet ({SHEET_ORDER.join(', ')}) serta seluruh data absensi saat ini.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal('none')}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleCreateSpreadsheet()}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
              >
                Konfirmasi & Buat
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmModal === 'sync' && meta && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Perbarui Isi Spreadsheet?</h3>
              <button type="button" onClick={() => setConfirmModal('none')} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
              Tindakan ini akan menimpa baris yang ada pada 9 sheet di <span className="font-semibold text-slate-900">{meta.title}</span> dengan data terbaru aplikasi ({db.guru.length} guru, {db.absensi.length} catatan absensi, {db.izin.length} pengajuan izin).
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal('none')}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleSyncData()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Ya, Sinkronkan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmModal === 'firestore' && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Sinkronkan ke Firebase Firestore?</h3>
              <button type="button" onClick={() => setConfirmModal('none')} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
              Tindakan ini akan menyimpan konfigurasi sekolah, {db.guru.length} guru, {Math.min(120, db.absensi.length)} catatan absensi terbaru, {Math.min(50, db.izin.length)} pengajuan izin, dan {db.hariLibur.length} hari libur ke database cloud <span className="font-mono font-semibold text-slate-900">{FIREBASE_PROJECT_ID}</span>.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal('none')}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleSyncFirestore()}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Konfirmasi & Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
