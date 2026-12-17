import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Boxes, Download, History, Pencil, Plus, ScanBarcode, Trash2, X } from 'lucide-react';
import type {
  InventoryItem,
  ItemCategory,
  MenuKey,
  StockOpname,
  StockTransaction,
} from '../types/inventory';
import { buildCsvContent, downloadCsvFile, formatCurrencyIDR, getTodayIsoDate } from '../utils/inventoryLogic';

interface WarehouseViewProps {
  items: InventoryItem[];
  transactions: StockTransaction[];
  opnames: StockOpname[];
  initialScanMode?: boolean;
  onAddItem: (item: Omit<InventoryItem, 'id' | 'lastUpdated'>) => Promise<unknown>;
  onUpdateItem: (item: InventoryItem) => Promise<unknown>;
  onDeleteItem: (itemId: string) => Promise<unknown>;
  onNavigateTransaction: (menu: MenuKey, itemId: string) => void;
}

const CATEGORIES: ItemCategory[] = ['persediaan', 'atk', 'kesehatan', 'kebersihan', 'elektronik'];

export function WarehouseView({
  items,
  transactions,
  opnames,
  initialScanMode = false,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onNavigateTransaction,
}: WarehouseViewProps) {
  const [scanMode, setScanMode] = useState(initialScanMode);
  const [skuScanInput, setSkuScanInput] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'semua' | ItemCategory>('semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [ledgerItemId, setLedgerItemId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('persediaan');
  const [unit, setUnit] = useState('Unit');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('3');
  const [location, setLocation] = useState('Gudang Utama');
  const [unitPrice, setUnitPrice] = useState('25000');

  useEffect(() => {
    setScanMode(initialScanMode);
  }, [initialScanMode]);

  const ledgerItem = useMemo(
    () => (ledgerItemId ? items.find((it) => it.id === ledgerItemId) ?? null : null),
    [items, ledgerItemId],
  );

  const scannedItem = useMemo(() => {
    const code = skuScanInput.trim().toLowerCase();
    if (!code) return null;
    return items.find((it) => it.sku.toLowerCase() === code || it.name.toLowerCase().includes(code)) || null;
  }, [items, skuScanInput]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'semua' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, searchTerm]);

  const ledgerTransactions = useMemo(() => {
    if (!ledgerItem) return [];
    return transactions.filter((t) => t.itemId === ledgerItem.id);
  }, [ledgerItem, transactions]);

  const ledgerOpnames = useMemo(() => {
    if (!ledgerItem) return [];
    return opnames.filter((o) => o.itemId === ledgerItem.id);
  }, [ledgerItem, opnames]);

  const openCreateForm = () => {
    setEditingItem(null);
    setFormError('');
    setSku('');
    setName('');
    setCategory('persediaan');
    setUnit('Unit');
    setStock('0');
    setMinStock('3');
    setLocation('Gudang Utama');
    setUnitPrice('25000');
    setShowForm(true);
  };

  const openEditForm = (item: InventoryItem) => {
    setEditingItem(item);
    setFormError('');
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setUnit(item.unit);
    setStock(String(item.stock));
    setMinStock(String(item.minStock));
    setLocation(item.location);
    setUnitPrice(String(item.unitPrice));
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!sku.trim() || !name.trim()) return;
    if (editingItem) {
      const res = await onUpdateItem({
        ...editingItem,
        name: name.trim(),
        category,
        unit: unit.trim() || 'Unit',
        stock: Math.max(0, Number(stock) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        location: location.trim() || 'Gudang Utama',
        unitPrice: Math.max(0, Number(unitPrice) || 0),
      });
      if (res === false) return;
    } else {
      const cleanSku = sku.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '-');
      if (!cleanSku) {
        setFormError('Kode SKU harus berisi huruf atau angka yang valid.');
        return;
      }
      if (items.some((it) => it.sku.trim().toLowerCase() === cleanSku.toLowerCase())) {
        setFormError(`SKU "${cleanSku}" sudah ada di gudang. Gunakan SKU lain.`);
        return;
      }
      const created = await onAddItem({
        sku: cleanSku,
        name: name.trim(),
        category,
        unit: unit.trim() || 'Unit',
        stock: Math.max(0, Number(stock) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        location: location.trim() || 'Gudang Utama',
        unitPrice: Math.max(0, Number(unitPrice) || 0),
      });
      if (!created) return;
    }
    setEditingItem(null);
    setShowForm(false);
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      ['SKU', 'Nama Barang', 'Kategori', 'Stok', 'Min Stok', 'Satuan', 'Lokasi', 'Harga Satuan', 'Terakhir Diperbarui'],
      filteredItems.map((i) => [
        i.sku,
        i.name,
        i.category,
        i.stock,
        i.minStock,
        i.unit,
        i.location,
        i.unitPrice,
        i.lastUpdated,
      ]),
    );
    downloadCsvFile(`stok-gudang-sdnt6-${getTodayIsoDate()}.csv`, csv);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateForm}
            className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Barang</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode((v) => !v)}
            className={`h-9 px-3.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors ${
              scanMode
                ? 'bg-emerald-50 border-[#0F5C3A] text-[#0F5C3A]'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ScanBarcode className="w-4 h-4" />
            <span>Mode Scan Gudang</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            aria-label="Cari barang di gudang"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, SKU, atau rak..."
            className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 sm:w-56"
          />
          <select
            aria-label="Filter kategori gudang"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'semua' | ItemCategory)}
            className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30"
          >
            <option value="semua">Semua Kategori</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scan Gudang Panel */}
      {scanMode && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ScanBarcode className="w-4 h-4 text-[#0F5C3A]" />
              <span>Scan Barcode / Input Kode SKU Gudang</span>
            </h2>
            <span className="text-xs text-slate-500 font-mono-tabular">
              Contoh SKU: UKS-001, ATK-010, ATK-001
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              aria-label="Input atau scan kode SKU"
              value={skuScanInput}
              onChange={(e) => setSkuScanInput(e.target.value)}
              placeholder="Arahkan scanner barcode atau ketik SKU (mis. UKS-001)..."
              className="flex-1 h-10 px-3 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30"
            />
            <div className="flex items-center gap-2">
              {['UKS-001', 'ATK-010', 'ELK-004'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSkuScanInput(preset)}
                  className="h-10 px-3 text-xs font-mono-tabular bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg whitespace-nowrap shrink-0"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {skuScanInput.trim() && (
            <div className="pt-2 border-t border-slate-100">
              {scannedItem ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{scannedItem.name}</div>
                    <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                      SKU {scannedItem.sku} · Lokasi {scannedItem.location} · Stok {scannedItem.stock} {scannedItem.unit} · Min {scannedItem.minStock}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateTransaction('masuk', scannedItem.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0F5C3A] text-white rounded-lg"
                    >
                      Barang Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTransaction('keluar', scannedItem.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200 rounded-lg"
                    >
                      Barang Keluar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-rose-600">
                  SKU atau barang &ldquo;{skuScanInput}&rdquo; tidak ditemukan di master gudang.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Item Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {editingItem ? `Ubah Data Barang: ${editingItem.name}` : 'Tambah Barang Baru ke Gudang'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingItem(null);
              }}
              aria-label="Tutup form barang"
              className="p-1 text-slate-400 hover:text-slate-700 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="new-sku" className="block text-xs font-semibold text-slate-700 mb-1">
                Kode SKU
              </label>
              <input
                id="new-sku"
                type="text"
                maxLength={40}
                value={sku}
                disabled={Boolean(editingItem)}
                onChange={(e) => setSku(e.target.value)}
                placeholder="ATK-030"
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="new-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Barang
              </label>
              <input
                id="new-name"
                type="text"
                maxLength={160}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Penghapus Papan Tulis Whiteboard"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="new-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori
              </label>
              <select
                id="new-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                Satuan
              </label>
              <input
                id="new-unit"
                type="text"
                maxLength={40}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="new-stock" className="block text-xs font-semibold text-slate-700 mb-1">
                Stok
              </label>
              <input
                id="new-stock"
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="new-min" className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Minimum
              </label>
              <input
                id="new-min"
                type="number"
                min={0}
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="new-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Lokasi Rak
              </label>
              <input
                id="new-loc"
                type="text"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="new-price" className="block text-xs font-semibold text-slate-700 mb-1">
                Harga Satuan (Rp)
              </label>
              <input
                id="new-price"
                type="number"
                min={0}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingItem(null);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F5C3A] rounded-lg">
              {editingItem ? 'Simpan Perubahan' : 'Simpan Barang'}
            </button>
          </div>
        </form>
      )}

      {/* Kartu Stok / Ledger Panel */}
      {ledgerItem && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <div className="text-xs font-semibold text-[#0F5C3A] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>KARTU STOK BARANG</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">{ledgerItem.name}</h3>
              <p className="text-xs text-slate-500 font-mono-tabular">
                SKU {ledgerItem.sku} · Lokasi {ledgerItem.location} · Stok {ledgerItem.stock} {ledgerItem.unit}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLedgerItemId(null)}
              aria-label="Tutup kartu stok"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-slate-700 mb-2">
                Riwayat Mutasi ({ledgerTransactions.length})
              </div>
              {ledgerTransactions.length === 0 ? (
                <p className="text-slate-500">Belum ada transaksi masuk/keluar untuk barang ini.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {ledgerTransactions.map((t) => (
                    <li key={t.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {t.type === 'masuk' ? 'Masuk' : 'Keluar'} · {t.counterparty}
                        </div>
                        <div className="text-slate-500 font-mono-tabular">
                          {t.date} · {t.referenceNo}
                        </div>
                      </div>
                      <span className="font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                        {t.type === 'masuk' ? '+' : '-'}
                        {t.qty} {t.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <div className="font-semibold text-slate-700 mb-2">
                Riwayat Opname ({ledgerOpnames.length})
              </div>
              {ledgerOpnames.length === 0 ? (
                <p className="text-slate-500">Belum ada pemeriksaan opname untuk barang ini.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {ledgerOpnames.map((op) => (
                    <li key={op.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">
                          Fisik {op.physicalQty} vs Sistem {op.systemQty}
                        </div>
                        <div className="text-slate-500 font-mono-tabular">
                          {op.date} · {op.auditor}
                        </div>
                      </div>
                      <span className="font-mono-tabular font-semibold text-slate-700">{op.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inventory Master Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Boxes className="w-4 h-4 text-[#0F5C3A]" />
            <span>Daftar Stok Gudang</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">{filteredItems.length} item</span>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 pr-3">Nama Barang</th>
                <th className="py-2.5 pr-3">Lokasi</th>
                <th className="py-2.5 pr-3 text-right">Stok</th>
                <th className="py-2.5 pr-3 text-right">Min</th>
                <th className="py-2.5 pr-3 text-right">Harga Satuan</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map((item) => {
                const isLow = item.stock <= item.minStock;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 text-xs font-mono-tabular text-slate-600 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => setLedgerItemId(item.id)}
                        className="font-medium text-slate-900 hover:text-[#0F5C3A] text-left"
                      >
                        {item.name}
                      </button>
                      <div className="text-xs text-slate-500">
                        {item.category} · diperbarui {item.lastUpdated}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600 whitespace-nowrap">{item.location}</td>
                    <td
                      className={`py-3 pr-3 text-right font-semibold font-mono-tabular whitespace-nowrap ${
                        isLow ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {item.stock} {item.unit}
                    </td>
                    <td className="py-3 pr-3 text-right text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                      {item.minStock}
                    </td>
                    <td className="py-3 pr-3 text-right text-xs text-slate-700 font-mono-tabular whitespace-nowrap">
                      {formatCurrencyIDR(item.unitPrice)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onNavigateTransaction('masuk', item.id)}
                          className="px-2 py-1 text-xs font-medium text-[#0F5C3A] hover:bg-emerald-50 rounded"
                        >
                          +Masuk
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTransaction('keluar', item.id)}
                          className="px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded"
                        >
                          -Keluar
                        </button>
                        <button
                          type="button"
                          onClick={() => setLedgerItemId(item.id)}
                          aria-label={`Kartu stok ${item.name}`}
                          className="p-1.5 text-slate-400 hover:text-[#0F5C3A] rounded"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          aria-label={`Ubah ${item.name}`}
                          className="p-1.5 text-slate-400 hover:text-slate-800 rounded"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <span className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(item.id);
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
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Hapus ${item.name}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
