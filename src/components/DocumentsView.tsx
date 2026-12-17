import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FileCheck2, Plus, Printer, Trash2 } from 'lucide-react';
import type { DocumentType, SchoolDocument } from '../types/inventory';
import { formatBastDocNo, getTodayIsoDate } from '../utils/inventoryLogic';

interface DocumentsViewProps {
  documents: SchoolDocument[];
  operatorName?: string;
  onCreateDocument: (doc: Omit<SchoolDocument, 'id'>) => Promise<SchoolDocument | null>;
  onDeleteDocument: (docId: string) => Promise<unknown>;
}

export function DocumentsView({
  documents,
  operatorName = 'Khoirul Fajri',
  onCreateDocument,
  onDeleteDocument,
}: DocumentsViewProps) {
  const [selectedId, setSelectedId] = useState(documents[0]?.id || '');
  const [showForm, setShowForm] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'Semua' | DocumentType>('Semua');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [docNo, setDocNo] = useState(() => formatBastDocNo('BAST-SDNT6', documents.length + 90));
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('BAST Keluar');
  const [date, setDate] = useState(getTodayIsoDate());
  const [signatory, setSignatory] = useState(`${operatorName} (Bendahara Barang)`);
  const [summary, setSummary] = useState('');

  useEffect(() => {
    setSignatory(`${operatorName} (Bendahara Barang)`);
  }, [operatorName]);

  const filteredDocuments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return documents.filter((d) => {
      if (typeFilter !== 'Semua' && d.docType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.docNo.toLowerCase().includes(q) ||
        d.signatory.toLowerCase().includes(q)
      );
    });
  }, [documents, typeFilter, searchTerm]);

  const activeDoc =
    filteredDocuments.find((d) => d.id === selectedId) || filteredDocuments[0] || null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !docNo.trim()) return;
    const created = await onCreateDocument({
      docNo: docNo.trim(),
      title: title.trim(),
      docType,
      date,
      signatory: signatory.trim(),
      summary: summary.trim(),
    });
    if (!created) return;
    setSelectedId(created.id);
    setDocNo(formatBastDocNo('BAST-SDNT6', documents.length + 91));
    setTitle('');
    setSummary('');
    setShowForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="h-9 px-3.5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Dokumen BAST / Berita Acara</span>
          </button>

          <select
            aria-label="Filter jenis dokumen"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'Semua' | DocumentType)}
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="Semua">Semua Jenis</option>
            <option value="BAST Keluar">BAST Keluar</option>
            <option value="BAST Masuk">BAST Masuk</option>
            <option value="Berita Acara Opname">Berita Acara Opname</option>
            <option value="Kartu Inventaris">Kartu Inventaris</option>
            <option value="Laporan BOS">Laporan BOS</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            aria-label="Cari dokumen"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari judul atau nomor surat..."
            className="h-9 px-3 text-xs border border-slate-200 rounded-lg sm:w-52"
          />
          <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
            {filteredDocuments.length} dokumen
          </span>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
          <h2 className="text-sm font-bold text-slate-900">Arsipkan Dokumen Baru</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label htmlFor="doc-no" className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Surat / Dokumen
              </label>
              <input
                id="doc-no"
                type="text"
                maxLength={60}
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="doc-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Dokumen
              </label>
              <input
                id="doc-title"
                type="text"
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="BAST Penyerahan ATK Kelas 5A"
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="doc-type" className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Dokumen
              </label>
              <select
                id="doc-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="BAST Keluar">BAST Keluar</option>
                <option value="BAST Masuk">BAST Masuk</option>
                <option value="Berita Acara Opname">Berita Acara Opname</option>
                <option value="Kartu Inventaris">Kartu Inventaris</option>
                <option value="Laporan BOS">Laporan BOS</option>
              </select>
            </div>
            <div>
              <label htmlFor="doc-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                id="doc-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-9 px-3 text-sm font-mono-tabular border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label htmlFor="doc-sign" className="block text-xs font-semibold text-slate-700 mb-1">
                Penandatangan
              </label>
              <input
                id="doc-sign"
                type="text"
                maxLength={120}
                value={signatory}
                onChange={(e) => setSignatory(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="doc-summary" className="block text-xs font-semibold text-slate-700 mb-1">
                Ringkasan Isi Dokumen
              </label>
              <textarea
                id="doc-summary"
                rows={3}
                maxLength={1000}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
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
              Simpan Dokumen
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 no-print">
          <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#0F5C3A]" />
            <h2 className="text-sm font-bold text-slate-900">Arsip Dokumen Resmi</h2>
          </div>
          {filteredDocuments.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Tidak ada dokumen yang cocok dengan pencarian.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 mt-1">
              {filteredDocuments.map((d) => (
                <li
                  key={d.id}
                  className={`py-2.5 px-2 rounded-lg transition-colors flex items-start justify-between gap-2 ${
                    activeDoc?.id === d.id ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(d.id)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-sm font-semibold text-slate-900">{d.title}</div>
                    <div className="text-xs text-slate-500 font-mono-tabular mt-1">
                      {d.docType} · {d.docNo} · {d.date}
                    </div>
                  </button>
                  {confirmDeleteId === d.id ? (
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDocument(d.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-0.5 text-xs font-semibold bg-rose-600 text-white rounded"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-0.5 text-xs text-slate-600 bg-slate-100 rounded"
                      >
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(d.id)}
                      aria-label={`Hapus dokumen ${d.title}`}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {activeDoc ? (
            <>
              <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-slate-800">
                <div>
                  <div className="text-xs font-bold tracking-wide text-slate-600">
                    PEMERINTAH KOTA TANGERANG · DINAS PENDIDIKAN
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    UPT SATUAN PENDIDIKAN SDN TANGERANG 6
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-3">{activeDoc.title}</h3>
                  <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                    Nomor: {activeDoc.docNo} · Tanggal: {activeDoc.date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="no-print h-9 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
              </div>

              <div className="text-sm text-slate-700 leading-relaxed space-y-3">
                <p>
                  Jenis Dokumen: <strong className="text-slate-900">{activeDoc.docType}</strong>
                </p>
                <p>{activeDoc.summary}</p>
              </div>

              <div className="pt-8 border-t border-slate-100 grid grid-cols-2 gap-6 text-center text-xs text-slate-700">
                <div>
                  <div>Mengetahui, Kepala Sekolah</div>
                  <div className="mt-12 font-semibold text-slate-900 underline">
                    Kepala SDN Tangerang 6
                  </div>
                </div>
                <div>
                  <div>Tangerang, {activeDoc.date}</div>
                  <div className="mt-12 font-semibold text-slate-900 underline">
                    {activeDoc.signatory}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-sm text-slate-500">
              Pilih dokumen untuk melihat pratinjau.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
