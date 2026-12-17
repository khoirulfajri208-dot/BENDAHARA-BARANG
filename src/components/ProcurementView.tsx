import { useMemo, useState, type FormEvent } from 'react';
import { Check, PackagePlus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import type {
  FundingSource,
  InventoryItem,
  ProcurementRequest,
  ProcurementStatus,
} from '../types/inventory';
import { formatCurrencyIDR, getTodayIsoDate } from '../utils/inventoryLogic';

interface ProcurementViewProps {
  items: InventoryItem[];
  procurements: ProcurementRequest[];
  onCreateProcurement: (input: Omit<ProcurementRequest, 'id' | 'status'>) => Promise<unknown>;
  onUpdateStatus: (id: string, status: ProcurementStatus, receiveIntoStock?: boolean) => Promise<void>;
  onDeleteProcurement: (id: string) => Promise<unknown>;
}

export function ProcurementView({
  items,
  procurements,
  onCreateProcurement,
  onUpdateStatus,
  onDeleteProcurement,
}: ProcurementViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'semua' | ProcurementStatus>('semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [itemName, setItemName] = useState('');
  const [qty, setQty] = useState('5');
  const [unit, setUnit] = useState('Paket');
  const [estimatedCost, setEstimatedCost] = useState('250000');
  const [fundingSource, setFundingSource] = useState<FundingSource>('BOS Reguler');
  const [requester, setRequester] = useState('Khoirul Fajri');
  const [dueDate, setDueDate] = useState(getTodayIsoDate());

  const filteredProcurements = useMemo(() => {
    if (statusFilter === 'semua') return procurements;
    return procurements.filter((p) => p.status === statusFilter);
  }, [procurements, statusFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !itemName.trim()) return;
    await onCreateProcurement({
      title: title.trim(),
      itemName: itemName.trim(),
      qty: Math.max(1, Number(qty) || 1),
      unit: unit.trim() || 'Unit',
      estimatedCost: Math.max(0, Number(estimatedCost) || 0),
      fundingSource,
      requester: requester.trim() || 'Khoirul Fajri',
      dueDate,
    });
    setTitle('');
    setItemName('');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 w-fit whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Usulan Pengadaan</span>
          </button>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['semua', 'menunggu', 'disetujui', 'selesai', 'ditolak'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 ${
                  statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-600 font-mono-tabular whitespace-nowrap">
          Menunggu Approval:{' '}
          <span className="font-bold text-slate-900">
            {procurements.filter((p) => p.status === 'menunggu').length}
          </span>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Usulan Pengadaan Barang / RKAS</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="proc-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Usulan
              </label>
              <input
                id="proc-title"
                type="text"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Pengadaan Kertas Post-It & Stapler Jilid TU"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="proc-item" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Barang
              </label>
              <input
                id="proc-item"
                list="procurement-items-list"
                type="text"
                maxLength={160}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Pilih dari daftar atau ketik barang baru..."
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
              <datalist id="procurement-items-list">
                {items.map((it) => (
                  <option key={it.id} value={it.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="proc-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                Jumlah
              </label>
              <input
                id="proc-qty"
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="proc-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                Satuan
              </label>
              <input
                id="proc-unit"
                type="text"
                maxLength={40}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="proc-cost" className="block text-xs font-semibold text-slate-700 mb-1">
                Estimasi Biaya (Rp)
              </label>
              <input
                id="proc-cost"
                type="number"
                min={0}
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="proc-fund" className="block text-xs font-semibold text-slate-700 mb-1">
                Sumber Dana
              </label>
              <select
                id="proc-fund"
                value={fundingSource}
                onChange={(e) => setFundingSource(e.target.value as FundingSource)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="BOS Reguler">BOS Reguler</option>
                <option value="BOSDA">BOSDA</option>
                <option value="Komite">Komite</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label htmlFor="proc-req" className="block text-xs font-semibold text-slate-700 mb-1">
                Pengusul
              </label>
              <input
                id="proc-req"
                type="text"
                maxLength={120}
                value={requester}
                onChange={(e) => setRequester(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="proc-due" className="block text-xs font-semibold text-slate-700 mb-1">
                Target Selesai
              </label>
              <input
                id="proc-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F5C3A] rounded-lg">
              Ajukan Pengadaan
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#0F5C3A]" />
            <span>Daftar Pengadaan &amp; Persetujuan</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {filteredProcurements.length} usulan
          </span>
        </div>

        {filteredProcurements.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Tidak ada usulan pengadaan pada status ini.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredProcurements.map((proc) => (
              <li
                key={proc.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{proc.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {proc.itemName} · {proc.qty} {proc.unit} · {proc.fundingSource}
                  </div>
                  <div className="text-xs text-slate-500 font-mono-tabular mt-1">
                    Pengusul: {proc.requester} · Target {proc.dueDate} · Estimasi{' '}
                    {formatCurrencyIDR(proc.estimatedCost)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded ${
                      proc.status === 'menunggu'
                        ? 'bg-amber-50 text-amber-800'
                        : proc.status === 'disetujui'
                          ? 'bg-emerald-50 text-emerald-800'
                          : proc.status === 'selesai'
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    {proc.status.toUpperCase()}
                  </span>

                  {proc.status === 'menunggu' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(proc.id, 'disetujui')}
                        aria-label={`Setujui ${proc.title}`}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0F5C3A] text-white rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Setujui</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(proc.id, 'ditolak')}
                        aria-label={`Tolak ${proc.title}`}
                        className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:text-rose-700 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>
                    </>
                  )}

                  {proc.status === 'disetujui' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(proc.id, 'selesai', true)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0F5C3A] hover:bg-[#0B472D] text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>Terima &amp; Masuk Stok</span>
                    </button>
                  )}

                  {confirmDeleteId === proc.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProcurement(proc.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-xs font-semibold bg-rose-600 text-white rounded"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-1 text-xs text-slate-600 bg-slate-100 rounded"
                      >
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(proc.id)}
                      aria-label={`Hapus usulan ${proc.title}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
