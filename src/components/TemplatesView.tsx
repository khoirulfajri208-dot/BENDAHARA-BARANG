import { useEffect, useState, type FormEvent } from 'react';
import { Copy, FileText, Plus, Trash2 } from 'lucide-react';
import type { FormTemplate, SchoolDocument, TemplateCategory, TemplateStatus } from '../types/inventory';
import { formatBastDocNo, getTodayIsoDate } from '../utils/inventoryLogic';

interface TemplatesViewProps {
  templates: FormTemplate[];
  operatorName?: string;
  onSaveTemplate: (tpl: Omit<FormTemplate, 'id' | 'updatedDate'> & { id?: string }) => Promise<unknown>;
  onDeleteTemplate: (id: string) => Promise<unknown>;
  onPromoteToDocument: (doc: Omit<SchoolDocument, 'id'>) => Promise<unknown>;
}

export function TemplatesView({
  templates,
  operatorName = 'Khoirul Fajri',
  onSaveTemplate,
  onDeleteTemplate,
  onPromoteToDocument,
}: TemplatesViewProps) {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const selected = templates.find((t) => t.id === selectedId) || templates[0];

  const [isCreating, setIsCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [title, setTitle] = useState(selected?.title || '');
  const [category, setCategory] = useState<TemplateCategory>(selected?.category || 'BAST');
  const [status, setStatus] = useState<TemplateStatus>(selected?.status || 'template');
  const [content, setContent] = useState(selected?.content || '');

  useEffect(() => {
    if (isCreating) return;
    const current = templates.find((t) => t.id === selectedId) || templates[0];
    if (!current) {
      setSelectedId('');
      setTitle('');
      setCategory('BAST');
      setStatus('template');
      setContent('');
      return;
    }
    if (current.id !== selectedId) {
      setSelectedId(current.id);
      setTitle(current.title);
      setCategory(current.category);
      setStatus(current.status);
      setContent(current.content);
    }
  }, [isCreating, selectedId, templates]);

  const handleSelect = (tpl: FormTemplate) => {
    setIsCreating(false);
    setSelectedId(tpl.id);
    setTitle(tpl.title);
    setCategory(tpl.category);
    setStatus(tpl.status);
    setContent(tpl.content);
  };

  const handleNew = () => {
    setIsCreating(true);
    setTitle('');
    setCategory('BAST');
    setStatus('draft');
    setContent('');
  };

  const handleDuplicate = async (tpl: FormTemplate) => {
    await onSaveTemplate({
      title: `${tpl.title} (Salinan)`.slice(0, 160),
      category: tpl.category,
      status: 'draft',
      content: tpl.content,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const saved = await onSaveTemplate({
      id: isCreating ? undefined : selected?.id,
      title: title.trim(),
      category,
      status,
      content: content.trim(),
    });
    if (saved !== false) {
      setIsCreating(false);
    }
  };

  const handleArchiveAsDoc = async () => {
    if (!title.trim()) return;
    await onPromoteToDocument({
      docNo: formatBastDocNo('SDNT6', templates.length + 101),
      title: title.trim(),
      docType: category === 'Opname' ? 'Berita Acara Opname' : 'BAST Keluar',
      date: getTodayIsoDate(),
      signatory: `${operatorName} (Bendahara Barang)`,
      summary: content.trim().slice(0, 220),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0F5C3A]" />
            <span>Template &amp; Draft</span>
          </h2>
          <button
            type="button"
            onClick={handleNew}
            className="px-3 py-1.5 text-xs font-semibold bg-[#0F5C3A] text-white rounded-lg inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Draft Baru</span>
          </button>
        </div>

        <ul className="divide-y divide-slate-100">
          {templates.map((tpl) => (
            <li
              key={tpl.id}
              className={`py-2.5 px-2 rounded-lg transition-colors flex items-start justify-between gap-2 ${
                !isCreating && selected?.id === tpl.id ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
              }`}
            >
              <button type="button" onClick={() => handleSelect(tpl)} className="text-left min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
                <div className="text-xs text-slate-500 mt-1 font-mono-tabular">
                  {tpl.category} · {tpl.status} · {tpl.updatedDate}
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleDuplicate(tpl)}
                  aria-label={`Duplikasi ${tpl.title}`}
                  className="p-1 text-slate-400 hover:text-[#0F5C3A] rounded"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {confirmDeleteId === tpl.id ? (
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteTemplate(tpl.id);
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
                    onClick={() => setConfirmDeleteId(tpl.id)}
                    aria-label={`Hapus ${tpl.title}`}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            {isCreating ? 'Buat Draft Baru' : 'Editor Template / Draft'}
          </h2>
          {!isCreating && selected && (
            <button
              type="button"
              onClick={handleArchiveAsDoc}
              className="px-3 py-1.5 text-xs font-semibold text-[#0F5C3A] bg-emerald-50 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
            >
              Terbitkan ke Dokumen
            </button>
          )}
        </div>

        <div>
          <label htmlFor="tpl-title" className="block text-xs font-semibold text-slate-700 mb-1">
            Judul Template / Draft
          </label>
          <input
            id="tpl-title"
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tpl-cat" className="block text-xs font-semibold text-slate-700 mb-1">
              Kategori
            </label>
            <select
              id="tpl-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as TemplateCategory)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="BAST">BAST</option>
              <option value="Permintaan Barang">Permintaan Barang</option>
              <option value="Opname">Opname</option>
              <option value="Pengadaan">Pengadaan</option>
            </select>
          </div>
          <div>
            <label htmlFor="tpl-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis
            </label>
            <select
              id="tpl-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TemplateStatus)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="template">Template Baku</option>
              <option value="draft">Draft Kerja</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="tpl-content" className="block text-xs font-semibold text-slate-700 mb-1">
            Isi Naskah / Catatan
          </label>
          <textarea
            id="tpl-content"
            rows={7}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg leading-relaxed"
            required
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="h-10 px-5 bg-[#0F5C3A] hover:bg-[#0B472D] text-white text-sm font-semibold rounded-lg"
          >
            Simpan Perubahan
          </button>
        </div>
      </form>
    </div>
  );
}
