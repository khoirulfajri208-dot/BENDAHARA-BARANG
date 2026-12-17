import { useMemo, useState, type FormEvent } from 'react';
import { Download, Landmark, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AssetCondition, FixedAsset, KibType } from '../types/inventory';
import { buildCsvContent, downloadCsvFile, formatCurrencyIDR, getTodayIsoDate } from '../utils/inventoryLogic';

interface AssetsViewProps {
  assets: FixedAsset[];
  onSaveAsset: (asset: Omit<FixedAsset, 'id'> & { id?: string }) => Promise<unknown>;
  onDeleteAsset: (assetId: string) => Promise<unknown>;
}

export function AssetsView({ assets, onSaveAsset, onDeleteAsset }: AssetsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingAsset, setEditingAsset] = useState<FixedAsset | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterKib, setFilterKib] = useState<'Semua' | KibType>('Semua');
  const [searchTerm, setSearchTerm] = useState('');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [kibType, setKibType] = useState<KibType>('KIB B');
  const [room, setRoom] = useState('Ruang Kelas');
  const [condition, setCondition] = useState<AssetCondition>('Baik');
  const [year, setYear] = useState('2026');
  const [value, setValue] = useState('1500000');
  const [custodian, setCustodian] = useState('Khoirul Fajri');

  const filteredAssets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assets.filter((a) => {
      if (filterKib !== 'Semua' && a.kibType !== filterKib) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.room.toLowerCase().includes(q) ||
        a.custodian.toLowerCase().includes(q)
      );
    });
  }, [assets, filterKib, searchTerm]);

  const totalValue = useMemo(
    () => filteredAssets.reduce((sum, a) => sum + a.value, 0),
    [filteredAssets],
  );

  const openCreateForm = () => {
    setEditingAsset(null);
    setCode('');
    setName('');
    setKibType('KIB B');
    setRoom('Ruang Kelas');
    setCondition('Baik');
    setYear('2026');
    setValue('1500000');
    setCustodian('Khoirul Fajri');
    setShowForm(true);
  };

  const openEditForm = (asset: FixedAsset) => {
    setEditingAsset(asset);
    setCode(asset.code);
    setName(asset.name);
    setKibType(asset.kibType);
    setRoom(asset.room);
    setCondition(asset.condition);
    setYear(String(asset.year));
    setValue(String(asset.value));
    setCustodian(asset.custodian);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await onSaveAsset({
      id: editingAsset?.id,
      code: code.trim(),
      name: name.trim(),
      kibType,
      room: room.trim(),
      condition,
      year: Number(year) || 2026,
      value: Math.max(0, Number(value) || 0),
      custodian: custodian.trim() || 'Khoirul Fajri',
    });
    setEditingAsset(null);
    setShowForm(false);
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      ['Kode Register', 'Golongan', 'Nama Aset', 'Ruangan', 'Kondisi', 'Tahun', 'Nilai (Rp)', 'Penanggung Jawab'],
      filteredAssets.map((a) => [a.code, a.kibType, a.name, a.room, a.condition, a.year, a.value, a.custodian]),
    );
    downloadCsvFile(`aset-kib-sdnt6-${getTodayIsoDate()}.csv`, csv);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateForm}
            className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Aset KIB</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Semua', 'KIB B', 'KIB E', 'KIB C'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKib(k)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  filterKib === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            aria-label="Cari aset sekolah"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, ruangan, PJ..."
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg sm:w-48"
          />
          <div className="text-xs text-slate-600 font-mono-tabular whitespace-nowrap">
            Total Nilai: <span className="font-bold text-slate-900">{formatCurrencyIDR(totalValue)}</span>
          </div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {editingAsset ? `Ubah Aset: ${editingAsset.name}` : 'Registrasi Aset Tetap Sekolah'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingAsset(null);
              }}
              aria-label="Tutup form aset"
              className="p-1 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="aset-code" className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Barang / Register
              </label>
              <input
                id="aset-code"
                type="text"
                maxLength={60}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="1.3.2.05.01-020"
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="aset-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Aset
              </label>
              <input
                id="aset-name"
                type="text"
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Smart TV 55 Inch Ruang Kelas 5B"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="aset-kib" className="block text-xs font-semibold text-slate-700 mb-1">
                Golongan KIB
              </label>
              <select
                id="aset-kib"
                value={kibType}
                onChange={(e) => setKibType(e.target.value as KibType)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="KIB B">KIB B (Peralatan &amp; Mesin)</option>
                <option value="KIB E">KIB E (Aset Tetap Lainnya)</option>
                <option value="KIB C">KIB C (Gedung &amp; Bangunan)</option>
              </select>
            </div>
            <div>
              <label htmlFor="aset-room" className="block text-xs font-semibold text-slate-700 mb-1">
                Ruangan
              </label>
              <input
                id="aset-room"
                type="text"
                maxLength={100}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="aset-cond" className="block text-xs font-semibold text-slate-700 mb-1">
                Kondisi
              </label>
              <select
                id="aset-cond"
                value={condition}
                onChange={(e) => setCondition(e.target.value as AssetCondition)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Baik">Baik</option>
                <option value="Rusak Ringan">Rusak Ringan</option>
                <option value="Rusak Berat">Rusak Berat</option>
              </select>
            </div>
            <div>
              <label htmlFor="aset-year" className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Perolehan
              </label>
              <input
                id="aset-year"
                type="number"
                min={1990}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="aset-val" className="block text-xs font-semibold text-slate-700 mb-1">
                Nilai Perolehan (Rp)
              </label>
              <input
                id="aset-val"
                type="number"
                min={0}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="aset-cust" className="block text-xs font-semibold text-slate-700 mb-1">
                Penanggung Jawab Ruangan
              </label>
              <input
                id="aset-cust"
                type="text"
                maxLength={120}
                value={custodian}
                onChange={(e) => setCustodian(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingAsset(null);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F5C3A] rounded-lg">
              {editingAsset ? 'Simpan Perubahan' : 'Simpan Aset'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#0F5C3A]" />
            <span>Kartu Inventaris Barang (Aset Sekolah)</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">{filteredAssets.length} unit tercatat</span>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-3">Kode</th>
                <th className="py-2.5 pr-3">Nama Aset</th>
                <th className="py-2.5 pr-3">Ruangan &amp; PJ</th>
                <th className="py-2.5 pr-3">Tahun</th>
                <th className="py-2.5 pr-3">Kondisi</th>
                <th className="py-2.5 pr-3 text-right">Nilai</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredAssets.map((asset) => (
                <tr key={asset.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-3 text-xs font-mono-tabular text-slate-600 whitespace-nowrap">
                    <div>{asset.code}</div>
                    <div className="text-slate-400">{asset.kibType}</div>
                  </td>
                  <td className="py-3 pr-3 font-medium text-slate-900">{asset.name}</td>
                  <td className="py-3 pr-3 text-xs text-slate-600">
                    <div>{asset.room}</div>
                    <div className="text-slate-400">{asset.custodian}</div>
                  </td>
                  <td className="py-3 pr-3 text-xs font-mono-tabular text-slate-600">{asset.year}</td>
                  <td className="py-3 pr-3">
                    <select
                      aria-label={`Ubah kondisi ${asset.name}`}
                      value={asset.condition}
                      onChange={(e) =>
                        onSaveAsset({ ...asset, condition: e.target.value as AssetCondition })
                      }
                      className={`h-8 px-2 text-xs font-medium rounded border bg-white ${
                        asset.condition === 'Baik'
                          ? 'border-emerald-200 text-emerald-800'
                          : asset.condition === 'Rusak Ringan'
                            ? 'border-amber-200 text-amber-800'
                            : 'border-rose-200 text-rose-800'
                      }`}
                    >
                      <option value="Baik">Baik</option>
                      <option value="Rusak Ringan">Rusak Ringan</option>
                      <option value="Rusak Berat">Rusak Berat</option>
                    </select>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                    {formatCurrencyIDR(asset.value)}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(asset)}
                        aria-label={`Ubah aset ${asset.name}`}
                        className="p-1.5 text-slate-400 hover:text-slate-800 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === asset.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteAsset(asset.id);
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
                          onClick={() => setConfirmDeleteId(asset.id)}
                          aria-label={`Hapus aset ${asset.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
