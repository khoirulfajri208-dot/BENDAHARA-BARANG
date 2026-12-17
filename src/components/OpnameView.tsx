import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClipboardCheck, FileCheck2 } from 'lucide-react';
import type { InventoryItem, OpnameStatus, SchoolDocument, StockOpname } from '../types/inventory';
import { formatBastDocNo, getTodayIsoDate } from '../utils/inventoryLogic';

interface OpnameViewProps {
  items: InventoryItem[];
  opnames: StockOpname[];
  operatorName?: string;
  onRecordOpname: (params: {
    itemId: string;
    physicalQty: number;
    auditor: string;
    date: string;
    adjustStock: boolean;
    notes?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onCreateBeritaAcara: (doc: Omit<SchoolDocument, 'id'>) => Promise<unknown>;
}

export function OpnameView({
  items,
  opnames,
  operatorName = 'Khoirul Fajri',
  onRecordOpname,
  onCreateBeritaAcara,
}: OpnameViewProps) {
  const [itemId, setItemId] = useState(items[0]?.id || '');
  const [physicalQty, setPhysicalQty] = useState(String(items[0]?.stock ?? 0));
  const [auditor, setAuditor] = useState(operatorName);
  const [date, setDate] = useState(getTodayIsoDate());
  const [adjustStock, setAdjustStock] = useState(true);
  const [notes, setNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | OpnameStatus>('semua');

  useEffect(() => {
    setAuditor(operatorName);
  }, [operatorName]);

  useEffect(() => {
    if (items.length === 0) {
      setItemId('');
      setPhysicalQty('0');
      return;
    }
    const current = items.find((it) => it.id === itemId);
    if (!current) {
      setItemId(items[0].id);
      setPhysicalQty(String(items[0].stock));
    }
  }, [items, itemId]);

  const selectedItem = items.find((it) => it.id === itemId);
  const systemQty = selectedItem?.stock ?? 0;
  const variance = (Number(physicalQty) || 0) - systemQty;

  const filteredOpnames = useMemo(() => {
    if (statusFilter === 'semua') return opnames;
    return opnames.filter((o) => o.status === statusFilter);
  }, [opnames, statusFilter]);

  const handleSelectItem = (nextId: string) => {
    setItemId(nextId);
    const found = items.find((it) => it.id === nextId);
    if (found) setPhysicalQty(String(found.stock));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!itemId) return;
    await onRecordOpname({
      itemId,
      physicalQty: Math.max(0, Number(physicalQty) || 0),
      auditor,
      date,
      adjustStock,
      notes,
    });
    setNotes('');
  };

  const handlePublishBeritaAcara = async () => {
    const today = getTodayIsoDate();
    await onCreateBeritaAcara({
      docNo: formatBastDocNo('BA-OPNAME', opnames.length + 101),
      title: `Berita Acara Stock Opname Gudang (${today})`,
      docType: 'Berita Acara Opname',
      date: today,
      signatory: `${auditor || operatorName} (Bendahara Barang)`,
      summary: `Telah dilaksanakan audit fisik persediaan gudang SDN Tangerang 6 terhadap ${opnames.length} catatan pemeriksaan barang persediaan sekolah.`,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#0F5C3A]" />
          <h2 className="text-sm font-bold text-slate-900">Audit Stock Opname</h2>
        </div>

        <div>
          <label htmlFor="opname-item" className="block text-xs font-semibold text-slate-700 mb-1">
            Barang Diperiksa
          </label>
          <select
            id="opname-item"
            value={itemId}
            onChange={(e) => handleSelectItem(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg"
          >
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} (Sistem: {it.stock} {it.unit})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Stok Sistem</div>
            <div className="text-base font-bold font-mono-tabular text-slate-900 mt-0.5">
              {systemQty}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Stok Fisik</div>
            <div className="text-base font-bold font-mono-tabular text-slate-900 mt-0.5">
              {Number(physicalQty) || 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Selisih</div>
            <div
              className={`text-base font-bold font-mono-tabular mt-0.5 ${
                variance === 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {variance > 0 ? `+${variance}` : variance}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="opname-qty" className="block text-xs font-semibold text-slate-700 mb-1">
              Hasil Hitung Fisik
            </label>
            <input
              id="opname-qty"
              type="number"
              min={0}
              value={physicalQty}
              onChange={(e) => setPhysicalQty(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
              required
            />
          </div>
          <div>
            <label htmlFor="opname-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Opname
            </label>
            <input
              id="opname-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="opname-auditor" className="block text-xs font-semibold text-slate-700 mb-1">
            Petugas Pemeriksa
          </label>
          <input
            id="opname-auditor"
            type="text"
            maxLength={120}
            value={auditor}
            onChange={(e) => setAuditor(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg"
            required
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={adjustStock}
            onChange={(e) => setAdjustStock(e.target.checked)}
            className="rounded border-slate-300 text-[#0F5C3A]"
          />
          <span>Sesuaikan stok sistem agar sama dengan stok fisik</span>
        </label>

        <div>
          <label htmlFor="opname-notes" className="block text-xs font-semibold text-slate-700 mb-1">
            Catatan Pemeriksaan
          </label>
          <textarea
            id="opname-notes"
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Keterangan selisih atau kondisi barang..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>

        <button
          type="submit"
          className="w-full h-10 px-4 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-sm font-semibold rounded-lg"
        >
          Simpan Hasil Opname
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Riwayat Audit Stock Opname</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter status opname"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'semua' | OpnameStatus)}
              className="h-8 px-2.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value="semua">Semua Status</option>
              <option value="sesuai">Sesuai</option>
              <option value="selisih">Selisih</option>
              <option value="disesuaikan">Disesuaikan</option>
            </select>
            <button
              type="button"
              onClick={handlePublishBeritaAcara}
              className="h-8 px-3 text-xs font-semibold text-[#0F5C3A] bg-emerald-50 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Terbitkan Berita Acara</span>
            </button>
          </div>
        </div>

        {filteredOpnames.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">Belum ada riwayat opname pada status ini.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Tanggal</th>
                  <th className="py-2.5 pr-3">Barang</th>
                  <th className="py-2.5 pr-3 text-right">Sistem</th>
                  <th className="py-2.5 pr-3 text-right">Fisik</th>
                  <th className="py-2.5 pr-3 text-right">Selisih</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOpnames.map((op) => (
                  <tr key={op.id}>
                    <td className="py-3 pr-3 text-xs font-mono-tabular text-slate-500 whitespace-nowrap align-top">
                      {op.date}
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <div className="font-medium text-slate-900">{op.itemName}</div>
                      <div className="text-xs text-slate-500">
                        Pemeriksa: {op.auditor}
                        {op.notes ? ` · ${op.notes}` : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-tabular align-top">{op.systemQty}</td>
                    <td className="py-3 pr-3 text-right font-mono-tabular align-top">{op.physicalQty}</td>
                    <td className="py-3 pr-3 text-right font-mono-tabular align-top font-semibold">
                      {op.variance > 0 ? `+${op.variance}` : op.variance}
                    </td>
                    <td className="py-3 text-xs font-semibold align-top whitespace-nowrap text-slate-700">
                      {op.status}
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
