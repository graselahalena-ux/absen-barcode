import { useMemo, useState } from 'react';
import { Copy, Check, Download, Database, Globe, Code2, ExternalLink, RefreshCw, CheckCircle2 } from 'lucide-react';
import type { DatabaseState } from '../../types';
import { buildGasFilesWithConfig, SPREADSHEET_SHEETS } from '../../lib/appsScriptTemplates';
import { callLiveAppsScript } from '../../lib/store';

interface Props {
  db: DatabaseState;
  onUpdateApiConfig: (mode: 'LOCAL' | 'APPS_SCRIPT', url: string) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AppsScriptHub({ db, onUpdateApiConfig, onToast }: Props) {
  const [activeTab, setActiveTab] = useState<'kode' | 'schema' | 'sites' | 'koneksi'>('kode');
  const gasFiles = useMemo(
    () =>
      buildGasFilesWithConfig(
        db.pengaturan.spreadsheetId,
        db.pengaturan.namaSekolah,
        db.pengaturan.zonaWaktu
      ),
    [db.pengaturan.spreadsheetId, db.pengaturan.namaSekolah, db.pengaturan.zonaWaktu]
  );
  const [selectedFile, setSelectedFile] = useState('Code.gs');
  const [copiedFile, setCopiedFile] = useState('');
  const [apiUrl, setApiUrl] = useState(db.pengaturan.appsScriptUrl);
  const [testing, setTesting] = useState(false);

  const currentFile = gasFiles.find((f) => f.filename === selectedFile) || gasFiles[0];
  const hasAutoId = Boolean(db.pengaturan.spreadsheetId?.trim());

  function handleCopy(code: string, label: string) {
    navigator.clipboard?.writeText(code);
    setCopiedFile(label);
    onToast('success', `${label} disalin`, 'Tempelkan langsung ke editor Google Apps Script.');
    window.setTimeout(() => setCopiedFile(''), 1800);
  }

  function handleDownload(filename: string, code: string) {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadAll() {
    gasFiles.forEach((file, idx) => {
      window.setTimeout(() => handleDownload(file.filename, file.code), idx * 180);
    });
    onToast('success', `Mengunduh ${gasFiles.length} file`, '9 file .gs + Index.html siap diunggah ke Google Apps Script.');
  }

  async function handleTestConnection() {
    if (!apiUrl.trim().startsWith('https://script.google.com/')) {
      onToast('error', 'URL tidak valid', 'Masukkan URL deployment Web App yang diawali https://script.google.com/macros/s/...');
      return;
    }
    setTesting(true);
    try {
      const res = await callLiveAppsScript(apiUrl.trim(), 'health');
      if (res.success) {
        onToast('success', 'Endpoint Apps Script merespons', 'Anda dapat mengaktifkan Mode Live Google Sheets.');
      } else {
        onToast('info', 'Koneksi dicoba', res.message || 'Pastikan deployment Web App diizinkan untuk Anyone.');
      }
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">100% Gratis Tanpa Billing · Google Workspace</p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Google Apps Script & Google Sites
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Paket lengkap 9 file backend <code className="font-mono text-slate-700">.gs</code> + frontend <code className="font-mono text-slate-700">Index.html</code> untuk di-deploy gratis sebagai Web App dan disematkan ke Google Sites.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh Semua ({gasFiles.length} File)
        </button>
      </div>

      {/* Auto-fill Spreadsheet ID Banner */}
      <div className={`px-4 py-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${hasAutoId ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-sky-50 border-sky-200 text-sky-900'}`}>
        <div className="flex items-center gap-2">
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${hasAutoId ? 'text-emerald-600' : 'text-sky-600'}`} />
          {hasAutoId ? (
            <span>
              <strong>ID Spreadsheet sudah otomatis dimasukkan</strong> ke <code className="font-mono">Code.gs</code>: <span className="font-mono">{db.pengaturan.spreadsheetId}</span>
            </span>
          ) : (
            <span>
              Belum ada Spreadsheet tertaut. Buat file di menu <strong>Database Spreadsheet</strong> agar ID otomatis terisi, atau ganti <code className="font-mono">ISI_ID_GOOGLE_SPREADSHEET</code> di <code className="font-mono">Code.gs</code>.
            </span>
          )}
        </div>
        {db.pengaturan.spreadsheetUrl && (
          <a
            href={db.pengaturan.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold underline whitespace-nowrap shrink-0"
          >
            Buka Spreadsheet
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-fit">
        {[
          { id: 'kode', label: `Kode Lengkap (${gasFiles.length} File)`, icon: Code2 },
          { id: 'schema', label: 'Skema 9 Sheet', icon: Database },
          { id: 'sites', label: 'Panduan Google Sites', icon: Globe },
          { id: 'koneksi', label: 'Koneksi Web App API', icon: ExternalLink },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Complete GAS Source Code */}
      {activeTab === 'kode' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto thin-scroll pr-1">
            {gasFiles.map((file) => {
              const active = file.filename === selectedFile;
              return (
                <button
                  key={file.filename}
                  type="button"
                  onClick={() => setSelectedFile(file.filename)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold">{file.filename}</span>
                    <span className={`text-[10px] ${active ? 'text-sky-300' : 'text-slate-400'}`}>{file.role}</span>
                  </div>
                  <p className={`text-[11px] mt-1 leading-relaxed ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {file.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 bg-slate-950 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold text-white">{currentFile.filename}</p>
                <p className="text-[11px] text-slate-400">{currentFile.role}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(currentFile.filename, currentFile.code)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(currentFile.code, currentFile.filename)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg cursor-pointer"
                >
                  {copiedFile === currentFile.filename ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedFile === currentFile.filename ? 'Disalin' : 'Salin Kode'}
                </button>
              </div>
            </div>
            <pre className="p-4 text-[12px] font-mono text-slate-200 leading-relaxed overflow-auto thin-scroll max-h-[620px]">
              <code>{currentFile.code}</code>
            </pre>
          </div>
        </div>
      )}

      {/* Tab 2: 9-Sheet Schema */}
      {activeTab === 'schema' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">Struktur Database: DB_ABSENSI_GURU</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh 9 sheet berikut dibuat otomatis saat Anda menjalankan fungsi <code className="font-mono text-slate-700">initializeDatabase()</code> pada file <code className="font-mono text-slate-700">Database.gs</code>.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-5">Nama Sheet</th>
                  <th className="py-3 px-4">Kolom Header</th>
                  <th className="py-3 px-5">Fungsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {SPREADSHEET_SHEETS.map((s) => (
                  <tr key={s.name}>
                    <td className="py-3 px-5 font-mono font-bold text-slate-900 whitespace-nowrap">{s.name}</td>
                    <td className="py-3 px-4 font-mono text-sky-800">{s.cols}</td>
                    <td className="py-3 px-5 text-slate-600">{s.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Google Sites & Deployment Guide */}
      {activeTab === 'sites' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">1. Deploy Web App Gratis di Google Apps Script</h2>
            <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
              <li>Buka Google Spreadsheet <span className="font-mono font-semibold text-slate-900">DB_ABSENSI_GURU</span> Anda (atau buat baru dari menu <strong>Database Spreadsheet</strong>).</li>
              <li>Klik menu <strong>Extensions → Apps Script</strong>.</li>
              <li>Buat 9 file Script (<code className="font-mono text-xs">Code.gs</code> s.d. <code className="font-mono text-xs">Utility.gs</code>) dan 1 file HTML bernama <code className="font-mono text-xs">Index</code> (<code className="font-mono text-xs">Index.html</code>), lalu salin kodenya dari tab <strong>Kode Lengkap</strong>.</li>
              <li>Pastikan <code className="font-mono text-xs">CONFIG.SPREADSHEET_ID</code> di <code className="font-mono text-xs">Code.gs</code> sudah sesuai ID spreadsheet Anda.</li>
              <li>Pilih fungsi <code className="font-mono text-xs">initializeDatabase</code> lalu klik <strong>Run</strong> (setujui izin Google Spreadsheet).</li>
              <li>Klik <strong>Deploy → New deployment → Web app</strong>. Atur <em>Execute as: Me</em> dan <em>Who has access: Anyone</em>.</li>
              <li>Salin URL deployment (<code className="font-mono text-xs">https://script.google.com/macros/s/.../exec</code>).</li>
            </ol>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">2. Pasang di Google Sites (Tanpa Billing)</h2>
            <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside leading-relaxed">
              <li>Buka <a href="https://sites.google.com" target="_blank" rel="noopener noreferrer" className="text-sky-700 underline font-semibold">sites.google.com</a> dan buat situs portal sekolah baru.</li>
              <li>Pilih <strong>Insert → Embed → By URL</strong>.</li>
              <li>Tempelkan URL Web App Apps Script Anda, lalu klik <strong>Insert</strong>.</li>
              <li>Tarik ukuran embed agar memenuhi layar dan klik <strong>Publish</strong>.</li>
            </ol>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-amber-800">Penting untuk Scan Kamera & GPS di HP:</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Beberapa browser HP membatasi kamera dan GPS di dalam iframe Google Sites. Di dalam <code className="font-mono">Index.html</code> sudah disertakan tautan otomatis <strong>&ldquo;Buka di Tab Baru (Kamera/GPS)&rdquo;</strong> dan input token manual agar absensi tetap berjalan lancar.
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                <strong>Login awal Web App GAS:</strong> <code className="font-mono">admin / admin123</code>. Segera ganti password setelah masuk pertama kali.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Live Endpoint Connector */}
      {activeTab === 'koneksi' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Mode Penyimpanan & Koneksi API</h2>
            <p className="text-xs text-slate-500 mt-1">
              Tempelkan URL Web App Apps Script Anda jika ingin menguji endpoint JSON API dari aplikasi ini.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdateApiConfig('LOCAL', apiUrl)}
              className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                db.pengaturan.apiMode === 'LOCAL' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              <p className="text-sm font-bold">Mode Lokal Browser</p>
              <p className={`text-[11px] mt-1 ${db.pengaturan.apiMode === 'LOCAL' ? 'text-slate-300' : 'text-slate-500'}`}>
                Data tersimpan instan di perangkat tanpa konfigurasi eksternal.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onUpdateApiConfig('APPS_SCRIPT', apiUrl)}
              className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                db.pengaturan.apiMode === 'APPS_SCRIPT' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              <p className="text-sm font-bold">Google Apps Script Live</p>
              <p className={`text-[11px] mt-1 ${db.pengaturan.apiMode === 'APPS_SCRIPT' ? 'text-sky-100' : 'text-slate-500'}`}>
                Terhubung ke Google Spreadsheet DB_ABSENSI_GURU via Web App URL.
              </p>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">URL Deployment Web App Google Apps Script</label>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              Uji Koneksi Endpoint
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateApiConfig(db.pengaturan.apiMode, apiUrl.trim());
                onToast('success', 'Konfigurasi endpoint disimpan');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Simpan URL
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
