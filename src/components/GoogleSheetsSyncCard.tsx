import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Plus,
  RefreshCw,
  Unlink,
  UploadCloud,
} from 'lucide-react';
import type { SheetsConfig } from '../hooks/useInventoryStore';
import type { WorkspaceState } from '../types/inventory';

interface GoogleSheetsSyncCardProps {
  state: WorkspaceState;
  hasSheetsToken: boolean;
  sheetsSyncing: boolean;
  sheetsConfig: SheetsConfig | null;
  onSignInGoogle: () => Promise<void>;
  onCreateSpreadsheet: () => Promise<SheetsConfig | null>;
  onConnectSpreadsheet: (urlOrId: string) => Promise<SheetsConfig | null>;
  onPushToSpreadsheet: () => Promise<boolean>;
  onPullFromSpreadsheet: () => Promise<boolean>;
  onDisconnectSpreadsheet: () => void;
  onToggleAutoAppend: (enabled: boolean) => void;
}

type ConfirmAction = 'push' | 'pull' | null;

export function GoogleSheetsSyncCard({
  state,
  hasSheetsToken,
  sheetsSyncing,
  sheetsConfig,
  onSignInGoogle,
  onCreateSpreadsheet,
  onConnectSpreadsheet,
  onPushToSpreadsheet,
  onPullFromSpreadsheet,
  onDisconnectSpreadsheet,
  onToggleAutoAppend,
}: GoogleSheetsSyncCardProps) {
  const [urlInput, setUrlInput] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  const handleConnectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    const result = await onConnectSpreadsheet(urlInput.trim());
    if (result) {
      setUrlInput('');
    }
  };

  const handleConfirmedAction = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'push') {
      await onPushToSpreadsheet();
    } else if (action === 'pull') {
      await onPullFromSpreadsheet();
    }
  };

  return (
    <section
      aria-labelledby="google-sheets-heading"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h2 id="google-sheets-heading" className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0F5C3A]" />
            <span>Sinkronisasi &amp; Arsip Google Sheets</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Catat dan ambil data barang, transaksi, opname, aset, dan arsip dokumen langsung ke Google Sheets sekolah agar cadangan data selalu aman.
          </p>
        </div>

        {hasSheetsToken && sheetsConfig && (
          <a
            href={sheetsConfig.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#0F5C3A] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Buka Spreadsheet</span>
          </a>
        )}
      </div>

      {!hasSheetsToken ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-900">
              Hubungkan Akun Google untuk Akses Google Sheets
            </div>
            <p className="text-xs text-slate-600">
              {sheetsConfig
                ? `Spreadsheet "${sheetsConfig.spreadsheetTitle}" sudah tertaut. Masuk ulang dengan Google untuk mengaktifkan izin tulis/baca pada sesi ini.`
                : 'Masuk dengan akun Google Anda agar aplikasi dapat membuat spreadsheet inventaris baru atau menghubungkan spreadsheet sekolah yang sudah ada.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void onSignInGoogle()}
            className="h-10 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-xs inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>
      ) : !sheetsConfig ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50">
            <div>
              <div className="text-xs font-bold text-slate-900">1. Buat Spreadsheet Inventaris Baru</div>
              <p className="text-xs text-slate-600 mt-1">
                Otomatis membuat Google Sheets berjudul &ldquo;Bendahara Barang SDN Tangerang 6&rdquo; lengkap dengan 9 tab (Gudang, Transaksi, Opname, Aset, Pengadaan, Template, Dokumen, Notifikasi, Info_Sync).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onCreateSpreadsheet()}
              disabled={sheetsSyncing}
              className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap self-start"
            >
              {sheetsSyncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{sheetsSyncing ? 'Membuat Spreadsheet...' : 'Buat Spreadsheet Baru'}</span>
            </button>
          </div>

          <form
            onSubmit={handleConnectSubmit}
            className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50"
          >
            <div className="space-y-2">
              <label htmlFor="sheets-url-input" className="block text-xs font-bold text-slate-900">
                2. Atau Hubungkan Spreadsheet yang Sudah Ada
              </label>
              <input
                id="sheets-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Tempel URL Google Sheets atau ID Spreadsheet..."
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={sheetsSyncing || !urlInput.trim()}
              className="h-9 px-3.5 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap self-start"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Hubungkan Spreadsheet</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-[#0F5C3A] shrink-0" />
                <span className="truncate">{sheetsConfig.spreadsheetTitle}</span>
              </div>
              <div className="text-[11px] text-slate-600 font-mono-tabular truncate">
                ID: {sheetsConfig.spreadsheetId}
                {sheetsConfig.lastSyncedAt
                  ? ` · Sinkron terakhir: ${new Date(sheetsConfig.lastSyncedAt).toLocaleString('id-ID')}`
                  : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={onDisconnectSpreadsheet}
              className="h-8 px-2.5 bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>Ganti / Putus Tautan</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sheetsConfig.autoAppendTransactions}
                onChange={(e) => onToggleAutoAppend(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#0F5C3A]"
              />
              <span>Otomatis catat setiap transaksi Masuk/Keluar baru ke tab &ldquo;Transaksi&rdquo;</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction('push')}
                disabled={sheetsSyncing}
                className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {sheetsSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                <span>Catat Semua ke Spreadsheet</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('pull')}
                disabled={sheetsSyncing}
                className="h-9 px-3.5 bg-white hover:bg-slate-50 disabled:opacity-60 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <DownloadCloud className="w-3.5 h-3.5 text-[#0F5C3A]" />
                <span>Ambil Data dari Spreadsheet</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && sheetsConfig && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheets-confirm-title"
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-lg">
            <h3 id="sheets-confirm-title" className="text-sm font-bold text-slate-900">
              {confirmAction === 'push'
                ? 'Konfirmasi Pencatatan ke Google Sheets'
                : 'Konfirmasi Pengambilan Data dari Google Sheets'}
            </h3>

            {confirmAction === 'push' ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Seluruh tab di spreadsheet <strong className="text-slate-900">{sheetsConfig.spreadsheetTitle}</strong>{' '}
                akan diperbarui dengan data aplikasi saat ini ({state.items.length} barang gudang,{' '}
                {state.transactions.length} transaksi, {state.opnames.length} opname, {state.assets.length} aset KIB,{' '}
                {state.documents.length} dokumen). Lanjutkan pencatatan?
              </p>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                Data aplikasi di perangkat ini akan diganti dengan data terbaru yang dibaca dari spreadsheet{' '}
                <strong className="text-slate-900">{sheetsConfig.spreadsheetTitle}</strong>. Pastikan Anda sudah
                mencatat perubahan lokal sebelumnya. Lanjutkan mengambil data?
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmedAction}
                className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg"
              >
                {confirmAction === 'push' ? 'Ya, Catat ke Spreadsheet' : 'Ya, Ambil Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
