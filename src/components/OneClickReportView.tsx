import { useState } from 'react';
import { Download, Printer, Zap } from 'lucide-react';
import type { WorkspaceState } from '../types/inventory';
import {
  buildCsvContent,
  downloadCsvFile,
  evaluateStockHealth,
  formatCurrencyIDR,
  getTodayIsoDate,
} from '../utils/inventoryLogic';

interface OneClickReportViewProps {
  state: WorkspaceState;
  operatorName?: string;
}

type ReportPreset = 'stok-kritis' | 'rekap-transaksi' | 'aset-kib' | 'pengadaan-bos';

export function OneClickReportView({
  state,
  operatorName = 'Khoirul Fajri',
}: OneClickReportViewProps) {
  const [activePreset, setActivePreset] = useState<ReportPreset>('stok-kritis');
  const health = evaluateStockHealth(state.items);
  const today = getTodayIsoDate();

  const handleDownloadCsv = () => {
    const filename = `laporan-${activePreset}-${today}.csv`;
    let csv = '';

    if (activePreset === 'stok-kritis') {
      csv = buildCsvContent(
        ['SKU', 'Nama Barang', 'Kategori', 'Stok Saat Ini', 'Batas Minimum', 'Satuan', 'Lokasi', 'Harga Satuan'],
        health.lowStockItems.map((i) => [
          i.sku,
          i.name,
          i.category,
          i.stock,
          i.minStock,
          i.unit,
          i.location,
          i.unitPrice,
        ]),
      );
    } else if (activePreset === 'rekap-transaksi') {
      csv = buildCsvContent(
        ['Tanggal', 'Jenis', 'SKU', 'Nama Barang', 'Jumlah', 'Satuan', 'Pihak Terkait', 'Referensi'],
        state.transactions.map((t) => [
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
    } else if (activePreset === 'aset-kib') {
      csv = buildCsvContent(
        ['Kode Register', 'Nama Aset', 'Golongan', 'Ruangan', 'Kondisi', 'Tahun', 'Nilai (Rp)', 'Penanggung Jawab'],
        state.assets.map((a) => [a.code, a.name, a.kibType, a.room, a.condition, a.year, a.value, a.custodian]),
      );
    } else {
      csv = buildCsvContent(
        ['Judul Usulan', 'Barang', 'Jumlah', 'Satuan', 'Estimasi (Rp)', 'Sumber Dana', 'Status', 'Target'],
        state.procurements.map((p) => [
          p.title,
          p.itemName,
          p.qty,
          p.unit,
          p.estimatedCost,
          p.fundingSource,
          p.status,
          p.dueDate,
        ]),
      );
    }

    downloadCsvFile(filename, csv);
  };

  const presets: Array<{ id: ReportPreset; title: string; subtitle: string }> = [
    { id: 'stok-kritis', title: 'Laporan Stok Minimum & Kritis', subtitle: `${health.lowStockItems.length} item perlu restock` },
    { id: 'rekap-transaksi', title: 'Rekapitulasi Masuk & Keluar', subtitle: `${state.transactions.length} transaksi tercatat` },
    { id: 'aset-kib', title: 'Daftar Aset Tetap (KIB)', subtitle: `${state.assets.length} aset sekolah` },
    { id: 'pengadaan-bos', title: 'Laporan Pengadaan & RKAS', subtitle: `${state.procurements.length} usulan pengadaan` },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setActivePreset(p.id)}
            className={`p-4 rounded-xl border text-left transition-colors ${
              activePreset === p.id
                ? 'bg-[#083320] text-white border-[#083320]'
                : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="text-sm font-semibold">{p.title}</div>
            <div
              className={`text-xs mt-1 font-mono-tabular ${
                activePreset === p.id ? 'text-emerald-100/80' : 'text-slate-500'
              }`}
            >
              {p.subtitle}
            </div>
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-semibold text-[#0F5C3A] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>ONE CLICK REPORT · SDN TANGERANG 6</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">
              {presets.find((p) => p.id === activePreset)?.title}
            </h2>
            <p className="text-xs text-slate-500 font-mono-tabular">
              Tanggal cetak: {today} · Bendahara Barang: {operatorName}
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak PDF</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {activePreset === 'stok-kritis' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">SKU</th>
                  <th className="py-2 pr-3">Nama Barang</th>
                  <th className="py-2 pr-3 text-right">Stok</th>
                  <th className="py-2 pr-3 text-right">Min</th>
                  <th className="py-2 text-right">Estimasi Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {health.lowStockItems.map((i) => {
                  const deficit = Math.max(1, i.minStock * 2 - i.stock);
                  return (
                    <tr key={i.id}>
                      <td className="py-2.5 pr-3 font-mono-tabular text-xs">{i.sku}</td>
                      <td className="py-2.5 pr-3 font-medium">{i.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular text-rose-600 font-semibold">
                        {i.stock} {i.unit}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-tabular">{i.minStock}</td>
                      <td className="py-2.5 text-right font-mono-tabular">
                        {formatCurrencyIDR(deficit * i.unitPrice)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activePreset === 'rekap-transaksi' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Jenis</th>
                  <th className="py-2 pr-3">Barang</th>
                  <th className="py-2 pr-3">Pihak Terkait</th>
                  <th className="py-2 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-mono-tabular text-xs">{t.date}</td>
                    <td className="py-2.5 pr-3 text-xs font-semibold uppercase">{t.type}</td>
                    <td className="py-2.5 pr-3 font-medium">{t.itemName}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{t.counterparty}</td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold">
                      {t.qty} {t.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activePreset === 'aset-kib' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Nama Aset</th>
                  <th className="py-2 pr-3">Ruangan</th>
                  <th className="py-2 pr-3">Kondisi</th>
                  <th className="py-2 text-right">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.assets.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3 font-mono-tabular text-xs">{a.code}</td>
                    <td className="py-2.5 pr-3 font-medium">{a.name}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{a.room}</td>
                    <td className="py-2.5 pr-3 text-xs">{a.condition}</td>
                    <td className="py-2.5 text-right font-mono-tabular">{formatCurrencyIDR(a.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activePreset === 'pengadaan-bos' && (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2 pr-3">Judul Usulan</th>
                  <th className="py-2 pr-3">Sumber Dana</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Estimasi Biaya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.procurements.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-medium">{p.title}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{p.fundingSource}</td>
                    <td className="py-2.5 pr-3 text-xs font-semibold uppercase">{p.status}</td>
                    <td className="py-2.5 text-right font-mono-tabular">
                      {formatCurrencyIDR(p.estimatedCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
