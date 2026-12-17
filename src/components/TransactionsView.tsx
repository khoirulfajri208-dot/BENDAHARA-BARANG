import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Download, FileCheck2 } from 'lucide-react';
import type { InventoryItem, StockTransaction, TransactionType } from '../types/inventory';
import { buildCsvContent, downloadCsvFile, formatBastDocNo, getTodayIsoDate } from '../utils/inventoryLogic';

interface TransactionsViewProps {
  mode: TransactionType;
  items: InventoryItem[];
  transactions: StockTransaction[];
  preselectedItemId?: string;
  onSubmitTransaction: (input: {
    type: TransactionType;
    itemId: string;
    qty: number;
    date: string;
    counterparty: string;
    referenceNo: string;
    notes?: string;
    generateBast?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCreateBastFromTx: (tx: StockTransaction) => Promise<void>;
}

const COUNTERPARTY_SUGGESTIONS = [
  'Ibu Siti Aminah, S.Pd (Tata Usaha)',
  'Pak Budi Santoso, S.Pd (Kelas 4A)',
  'Ibu Ratna Dewi, S.Pd (Operator Dapodik)',
  'Ibu Dewi Lestari, S.Pd (Perpustakaan)',
  'Pembina UKS SDN Tangerang 6',
  'CV Mitra Sarana Pendidikan',
  'Toko Komputer Tangerang',
];

export function TransactionsView({
  mode,
  items,
  transactions,
  preselectedItemId,
  onSubmitTransaction,
  onCreateBastFromTx,
}: TransactionsViewProps) {
  const defaultItemId = preselectedItemId || items[0]?.id || '';
  const [itemId, setItemId] = useState(defaultItemId);
  const [qty, setQty] = useState('1');
  const [date, setDate] = useState(getTodayIsoDate());
  const [counterparty, setCounterparty] = useState('');
  const [referenceNo, setReferenceNo] = useState(() =>
    formatBastDocNo(mode === 'masuk' ? 'BAST-M' : 'BAST-K', transactions.length + 15),
  );
  const [notes, setNotes] = useState('');
  const [generateBast, setGenerateBast] = useState(true);
  const [filterQuery, setFilterQuery] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (preselectedItemId) {
      setItemId(preselectedItemId);
    } else if (!items.some((i) => i.id === itemId)) {
      setItemId(items[0]?.id || '');
    }
  }, [items, itemId, preselectedItemId]);

  useEffect(() => {
    setReferenceNo(formatBastDocNo(mode === 'masuk' ? 'BAST-M' : 'BAST-K', transactions.length + 15));
    setFormError('');
  }, [mode, transactions.length]);

  const selectedItem = items.find((i) => i.id === itemId);

  const filteredTransactions = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => tx.type === mode)
      .filter((tx) => {
        if (!q) return true;
        return (
          tx.itemName.toLowerCase().includes(q) ||
          tx.counterparty.toLowerCase().includes(q) ||
          tx.referenceNo.toLowerCase().includes(q)
        );
      });
  }, [transactions, mode, filterQuery]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedQty = Number(qty);
    if (!itemId) {
      setFormError('Pilih barang terlebih dahulu.');
      return;
    }
    const res = await onSubmitTransaction({
      type: mode,
      itemId,
      qty: parsedQty,
      date,
      counterparty,
      referenceNo,
      notes,
      generateBast,
    });
    if (!res.ok) {
      setFormError(res.error || 'Gagal mencatat transaksi.');
      return;
    }
    setQty('1');
    setCounterparty('');
    setNotes('');
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      ['Tanggal', 'Referensi', 'SKU', 'Barang', 'Pihak Terkait', 'Jumlah', 'Satuan', 'Keterangan'],
      filteredTransactions.map((t) => [
        t.date,
        t.referenceNo,
        t.sku,
        t.itemName,
        t.counterparty,
        t.qty,
        t.unit,
        t.notes || '',
      ]),
    );
    downloadCsvFile(`transaksi-${mode}-${getTodayIsoDate()}.csv`, csv);
  };

  const isMasuk = mode === 'masuk';
  const isZeroStockOutgoing = !isMasuk && selectedItem !== undefined && selectedItem.stock <= 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Form Pencatatan */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
          {isMasuk ? (
            <ArrowDownToLine className="w-4 h-4 text-[#0F5C3A]" />
          ) : (
            <ArrowUpFromLine className="w-4 h-4 text-[#0F5C3A]" />
          )}
          <h2 className="text-sm font-bold text-slate-900">
            {isMasuk ? 'Catat Barang Masuk' : 'Catat Barang Keluar'}
          </h2>
        </div>

        {formError && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="tx-item" className="block text-xs font-semibold text-slate-700 mb-1">
            Pilih Barang
          </label>
          <select
            id="tx-item"
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} (Stok: {item.stock} {item.unit})
              </option>
            ))}
          </select>
          {selectedItem && (
            <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
              SKU {selectedItem.sku} · Lokasi {selectedItem.location} · Stok saat ini {selectedItem.stock} {selectedItem.unit}
            </p>
          )}
          {isZeroStockOutgoing && (
            <p className="mt-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Stok barang ini sedang 0. Tambahkan stok lewat menu Masuk sebelum mencatat pengeluaran.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tx-qty" className="block text-xs font-semibold text-slate-700 mb-1">
              Jumlah ({selectedItem?.unit || 'Unit'})
            </label>
            <input
              id="tx-qty"
              type="number"
              min={1}
              step={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
              required
            />
          </div>
          <div>
            <label htmlFor="tx-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal
            </label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-counterparty" className="block text-xs font-semibold text-slate-700 mb-1">
            {isMasuk ? 'Pemasok / Sumber Dana' : 'Guru / Unit Penerima'}
          </label>
          <input
            id="tx-counterparty"
            list="counterparty-presets"
            type="text"
            maxLength={120}
            value={counterparty}
            onChange={(e) => setCounterparty(e.target.value)}
            placeholder={
              isMasuk
                ? 'Contoh: CV Mitra Sarana / BOS Reguler'
                : 'Contoh: Ibu Siti Aminah, S.Pd (Kelas 4A)'
            }
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
            required
          />
          <datalist id="counterparty-presets">
            {COUNTERPARTY_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor="tx-ref" className="block text-xs font-semibold text-slate-700 mb-1">
            Nomor Referensi / BAST
          </label>
          <input
            id="tx-ref"
            type="text"
            maxLength={60}
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            className="w-full h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
            required
          />
        </div>

        <div>
          <label htmlFor="tx-notes" className="block text-xs font-semibold text-slate-700 mb-1">
            Keterangan Tambahan
          </label>
          <textarea
            id="tx-notes"
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan penggunaan atau kondisi barang..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={generateBast}
            onChange={(e) => setGenerateBast(e.target.checked)}
            className="rounded border-slate-300 text-[#0F5C3A]"
          />
          <span>Otomatis arsipkan Dokumen BAST di menu Dokumen</span>
        </label>

        <button
          type="submit"
          className="w-full h-10 px-4 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-sm font-semibold rounded-lg transition-colors"
        >
          {isMasuk ? 'Simpan Barang Masuk' : 'Simpan Barang Keluar'}
        </button>
      </form>

      {/* Riwayat Transaksi */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">
            {isMasuk ? 'Riwayat Barang Masuk' : 'Riwayat Barang Keluar'}
          </h2>
          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Filter riwayat transaksi"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter barang, penerima, atau nomor..."
              className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 sm:w-52"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Belum ada catatan {isMasuk ? 'barang masuk' : 'barang keluar'}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Tanggal</th>
                  <th className="py-2.5 pr-3">Barang</th>
                  <th className="py-2.5 pr-3">{isMasuk ? 'Pemasok' : 'Penerima'}</th>
                  <th className="py-2.5 pr-3 text-right">Jumlah</th>
                  <th className="py-2.5 text-right">BAST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 text-xs text-slate-500 font-mono-tabular whitespace-nowrap align-top">
                      <div>{tx.date}</div>
                      <div className="text-slate-400">{tx.referenceNo}</div>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <div className="font-medium text-slate-900">{tx.itemName}</div>
                      {tx.notes && <div className="text-xs text-slate-500 mt-0.5">{tx.notes}</div>}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-700 align-top">{tx.counterparty}</td>
                    <td className="py-3 pr-3 text-right font-semibold font-mono-tabular whitespace-nowrap align-top text-slate-900">
                      {isMasuk ? '+' : '-'}
                      {tx.qty} {tx.unit}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap align-top">
                      <button
                        type="button"
                        onClick={() => onCreateBastFromTx(tx)}
                        className="px-2 py-1 text-xs font-medium text-[#0F5C3A] hover:bg-emerald-50 rounded inline-flex items-center gap-1"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>Cetak BAST</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
