import { Activity } from 'lucide-react';
import type { InventoryItem, MenuKey } from '../types/inventory';
import { evaluateStockHealth, formatCurrencyIDR } from '../utils/inventoryLogic';

interface StockHealthViewProps {
  items: InventoryItem[];
  onRestockItem: (menu: MenuKey, itemId: string) => void;
}

export function StockHealthView({ items, onRestockItem }: StockHealthViewProps) {
  const health = evaluateStockHealth(items);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Indeks Kesehatan Stok</div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-[#0F5C3A]">
            {health.healthPercentage}%
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {health.healthyCount} dari {health.totalItems} item aman
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Stok Kritis &amp; Minimum</div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-rose-600">
            {health.criticalCount + health.lowCount}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
            {health.criticalCount} kritis · {health.lowCount} mendekati batas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Nilai Persediaan</div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-slate-900">
            {formatCurrencyIDR(health.totalStockValue)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Nilai buku gudang saat ini</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Estimasi Biaya Restock</div>
          <div className="mt-2 text-xl font-bold font-mono-tabular text-amber-700">
            {formatCurrencyIDR(health.estimatedRestockCost)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Target buffer 2x batas minimum</div>
        </div>
      </div>

      {/* Distribusi Visual */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0F5C3A]" />
            <span>Prioritas Pengisian Ulang Stok</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {health.lowStockItems.length} item prioritas
          </span>
        </div>

        {health.lowStockItems.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Seluruh stok gudang dalam kondisi sehat.
          </div>
        ) : (
          <div className="space-y-3">
            {health.lowStockItems.map((item) => {
              const target = Math.max(1, item.minStock * 2);
              const pct = Math.min(100, Math.round((item.stock / target) * 100));
              return (
                <div
                  key={item.id}
                  className="py-3 border-b border-slate-100 last:border-b-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">{item.name}</span>
                      <span className="text-xs font-mono-tabular text-rose-600 font-semibold whitespace-nowrap">
                        {item.stock} / min {item.minStock} {item.unit}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.stock <= Math.floor(item.minStock / 2)
                            ? 'bg-rose-600'
                            : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestockItem('masuk', item.id)}
                    className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    Catat Barang Masuk
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
