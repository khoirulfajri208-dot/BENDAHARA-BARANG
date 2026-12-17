import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Download, FileSpreadsheet, Printer, RotateCcw, Upload } from 'lucide-react';
import type { SheetsConfig } from '../hooks/useInventoryStore';
import type { TransactionType, WorkspaceState } from '../types/inventory';
import {
  buildCsvContent,
  downloadCsvFile,
  formatCurrencyIDR,
  getCurrentMonthRange,
  getTodayIsoDate,
} from '../utils/inventoryLogic';
import { GoogleSheetsSyncCard } from './GoogleSheetsSyncCard';

interface ReportsViewProps {
  state: WorkspaceState;
  hasSheetsToken: boolean;
  sheetsSyncing: boolean;
  sheetsConfig: SheetsConfig | null;
  focusSheetsTrigger?: number;
  onSignInGoogle: () => Promise<void>;
  onCreateSpreadsheet: () => Promise<SheetsConfig | null>;
  onConnectSpreadsheet: (urlOrId: string) => Promise<SheetsConfig | null>;
  onPushToSpreadsheet: () => Promise<boolean>;
  onPullFromSpreadsheet: () => Promise<boolean>;
  onDisconnectSpreadsheet: () => void;
  onToggleAutoAppend: (enabled: boolean) => void;
  onRestoreBackup: (raw: unknown) => Promise<boolean>;
  onResetDemoData: () => Promise<boolean>;
}

export function ReportsView({
  state,
  hasSheetsToken,
  sheetsSyncing,
  sheetsConfig,
  focusSheetsTrigger = 0,
  onSignInGoogle,
  onCreateSpreadsheet,
  onConnectSpreadsheet,
  onPushToSpreadsheet,
  onPullFromSpreadsheet,
  onDisconnectSpreadsheet,
  onToggleAutoAppend,
  onRestoreBackup,
  onResetDemoData,
}: ReportsViewProps) {
  const defaultRange = useMemo(() => getCurrentMonthRange(), []);
  const [typeFilter, setTypeFilter] = useState<'semua' | TransactionType>('semua');
  const [startDate, setStartDate] = useState(defaultRange.startDate);
  const [endDate, setEndDate] = useState(defaultRange.endDate);
  const [confirmReset, setConfirmReset] = useState(false);
  const [highlightSheets, setHighlightSheets] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sheetsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusSheetsTrigger) return;
    let timer: number | undefined;
    const rafId = window.requestAnimationFrame(() => {
      sheetsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightSheets(true);
      timer = window.setTimeout(() => setHighlightSheets(false), 1800);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [focusSheetsTrigger]);

  const filteredTx = useMemo(() => {
    return state.transactions.filter((t) => {
      if (typeFilter !== 'semua' && t.type !== typeFilter) return false;
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      return true;
    });
  }, [state.transactions, typeFilter, startDate, endDate]);

  const totalMasukQty = useMemo(
    () => filteredTx.filter((t) => t.type === 'masuk').reduce((s, t) => s + t.qty, 0),
    [filteredTx],
  );
  const totalKeluarQty = useMemo(
    () => filteredTx.filter((t) => t.type === 'keluar').reduce((s, t) => s + t.qty, 0),
    [filteredTx],
  );
  const totalAssetsValue = useMemo(
    () => state.assets.reduce((s, a) => s + a.value, 0),
    [state.assets],
  );
  const totalInventoryValue = useMemo(
    () => state.items.reduce((s, i) => s + i.stock * i.unitPrice, 0),
    [state.items],
  );

  const categoryStockValues = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of state.items) {
      map.set(item.category, (map.get(item.category) || 0) + item.stock * item.unitPrice);
    }
    const entries = Array.from(map.entries()).map(([cat, val]) => ({ cat, val }));
    const maxVal = Math.max(1, ...entries.map((e) => e.val));
    return entries.map((e) => ({ ...e, pct: Math.round((e.val / maxVal) * 100) }));
  }, [state.items]);

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Tanggal', 'Jenis', 'SKU', 'Barang', 'Qty', 'Satuan', 'Pihak Terkait', 'Referensi'],
      filteredTx.map((t) => [
        t.date,
        t.type,
        t.sku,
        t.itemName,
        t.qty,
        t.unit,
        t.counterparty,
        t.referenceNo,
      ]),
    );
    downloadCsvFile(`laporan-transaksi-${startDate}-sd-${endDate}.csv`, csv);
  };

  const handleExportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-bendahara-sdnt6-${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        await onRestoreBackup(parsed);
      } catch {
        await onRestoreBackup(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Jenis transaksi laporan"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'semua' | TransactionType)}
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="semua">Semua Transaksi</option>
            <option value="masuk">Barang Masuk</option>
            <option value="keluar">Barang Keluar</option>
          </select>
          <input
            type="date"
            aria-label="Tanggal mulai"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-3 text-xs font-mono-tabular border border-slate-200 rounded-lg"
          />
          <span className="text-xs text-slate-400">s/d</span>
          <input
            type="date"
            aria-label="Tanggal akhir"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-3 text-xs font-mono-tabular border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Volume Barang Masuk</div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F5C3A]">{totalMasukQty}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Volume Barang Keluar</div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900">{totalKeluarQty}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Nilai Persediaan Gudang</div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-slate-900">
            {formatCurrencyIDR(totalInventoryValue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Nilai Aset Tetap KIB</div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-slate-900">
            {formatCurrencyIDR(totalAssetsValue)}
          </div>
        </div>
      </div>

      {/* Category Value Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Sebaran Nilai Persediaan per Kategori</h2>
        <div className="space-y-2.5">
          {categoryStockValues.map((entry) => (
            <div key={entry.cat} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 capitalize">{entry.cat}</span>
                <span className="font-mono-tabular font-semibold text-slate-900">
                  {formatCurrencyIDR(entry.val)}
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#0F5C3A] rounded-full" style={{ width: `${entry.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0F5C3A]" />
            <span>
              Rincian Mutasi Periode {startDate} s/d {endDate}
            </span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">{filteredTx.length} baris</span>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-3">Tanggal</th>
                <th className="py-2.5 pr-3">Jenis</th>
                <th className="py-2.5 pr-3">Barang</th>
                <th className="py-2.5 pr-3">Pihak Terkait</th>
                <th className="py-2.5 pr-3">Referensi</th>
                <th className="py-2.5 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada transaksi pada rentang tanggal yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredTx.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 text-xs font-mono-tabular text-slate-600">{t.date}</td>
                    <td className="py-2.5 pr-3 text-xs font-semibold uppercase text-slate-800">{t.type}</td>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{t.itemName}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{t.counterparty}</td>
                    <td className="py-2.5 pr-3 text-xs font-mono-tabular text-slate-500">{t.referenceNo}</td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold">
                      {t.qty} {t.unit}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Google Sheets Integration */}
      <div
        ref={sheetsSectionRef}
        id="google-sheets-section"
        className={`scroll-mt-6 rounded-xl transition-shadow duration-300 ${
          highlightSheets ? 'ring-2 ring-[#0F5C3A] ring-offset-2' : ''
        }`}
      >
        <GoogleSheetsSyncCard
          state={state}
          hasSheetsToken={hasSheetsToken}
          sheetsSyncing={sheetsSyncing}
          sheetsConfig={sheetsConfig}
          onSignInGoogle={onSignInGoogle}
          onCreateSpreadsheet={onCreateSpreadsheet}
          onConnectSpreadsheet={onConnectSpreadsheet}
          onPushToSpreadsheet={onPushToSpreadsheet}
          onPullFromSpreadsheet={onPullFromSpreadsheet}
          onDisconnectSpreadsheet={onDisconnectSpreadsheet}
          onToggleAutoAppend={onToggleAutoAppend}
        />
      </div>

      {/* Cadangan & Pemulihan Data */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Cadangan &amp; Pemulihan Data Sekolah</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh seluruh data inventaris sebagai cadangan JSON atau pulihkan dari berkas cadangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJsonBackup}
            className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Cadangkan JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJsonBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Pulihkan JSON</span>
          </button>

          {confirmReset ? (
            <span className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onResetDemoData();
                  setConfirmReset(false);
                }}
                className="h-9 px-3 bg-rose-600 text-white text-xs font-semibold rounded-lg"
              >
                Ya, Reset Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 px-3 bg-slate-100 text-slate-700 text-xs font-medium rounded-lg"
              >
                Batal
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-9 px-3 bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Awal</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
