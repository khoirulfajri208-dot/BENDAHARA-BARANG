import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { MenuKey, WorkspaceState } from '../types/inventory';
import { searchWorkspace, type SearchHit } from '../utils/inventoryLogic';

interface SearchViewProps {
  state: WorkspaceState;
  initialQuery?: string;
  onNavigate: (menu: MenuKey) => void;
}

type EntityFilter = 'Semua' | SearchHit['entityType'];

export function SearchView({ state, initialQuery = '', onNavigate }: SearchViewProps) {
  const [queryText, setQueryText] = useState(initialQuery);
  const [filter, setFilter] = useState<EntityFilter>('Semua');

  useEffect(() => {
    setQueryText(initialQuery);
  }, [initialQuery]);

  const allHits = useMemo(() => searchWorkspace(state, queryText), [state, queryText]);

  const filteredHits = useMemo(() => {
    if (filter === 'Semua') return allHits;
    return allHits.filter((h) => h.entityType === filter);
  }, [allHits, filter]);

  const filters: EntityFilter[] = ['Semua', 'Barang', 'Transaksi', 'Aset', 'Pengadaan', 'Dokumen'];

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <label htmlFor="global-search-input" className="sr-only">
              Kata kunci pencarian
            </label>
            <input
              id="global-search-input"
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Ketik nama barang, SKU, nama guru, ruangan aset, atau nomor dokumen..."
              className="w-full h-10 px-4 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C3A]/30 focus:border-[#0F5C3A]"
            />
          </div>
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              className="h-10 px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          {filters.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === item
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Search className="w-4 h-4 text-[#0F5C3A]" />
            <span>Hasil Pencarian</span>
          </h2>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {queryText.trim() ? `${filteredHits.length} entri ditemukan` : 'Menunggu kata kunci'}
          </span>
        </div>

        {!queryText.trim() ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm text-slate-600">
              Masukkan kata kunci di atas untuk menelusuri seluruh data gudang, guru penerima, aset KIB, pengadaan, dan dokumen.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {['Atropin', 'Staples', 'Epson', 'Siti Aminah', 'BAST'].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setQueryText(suggestion)}
                  className="px-3 py-1.5 text-xs font-medium text-[#0F5C3A] bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : filteredHits.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Tidak ada data yang cocok dengan kata kunci &ldquo;{queryText}&rdquo;.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredHits.map((hit) => (
              <li key={hit.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0F5C3A]">{hit.entityType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{hit.meta}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                    {hit.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{hit.subtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(hit.targetMenu)}
                  className="px-3 py-1.5 text-xs font-medium text-[#0F5C3A] hover:bg-emerald-50 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Buka</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
