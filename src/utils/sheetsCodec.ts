import type {
  AppNotification,
  AssetCondition,
  DocumentType,
  FixedAsset,
  FormTemplate,
  FundingSource,
  InventoryItem,
  ItemCategory,
  KibType,
  NotificationSeverity,
  OpnameStatus,
  ProcurementRequest,
  ProcurementStatus,
  SchoolDocument,
  StockOpname,
  StockTransaction,
  TemplateCategory,
  TemplateStatus,
  TransactionType,
  WorkspaceState,
} from '../types/inventory';
import { getTodayIsoDate, sanitizeId } from './inventoryLogic';

export const SHEET_TAB_NAMES = {
  info: 'Info_Sync',
  items: 'Gudang',
  transactions: 'Transaksi',
  opnames: 'Opname',
  assets: 'Aset',
  procurements: 'Pengadaan',
  templates: 'Template',
  documents: 'Dokumen',
  notifications: 'Notifikasi',
} as const;

export const ALL_SHEET_TABS = Object.values(SHEET_TAB_NAMES);

export function extractSpreadsheetId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(trimmed)) return trimmed;
  return null;
}

export function serializeWorkspaceToSheetTabs(
  state: WorkspaceState,
  operator: string,
  syncedAtIso = new Date().toISOString(),
): Record<string, (string | number | boolean)[][]> {
  return {
    [SHEET_TAB_NAMES.info]: [
      ['Kunci', 'Nilai'],
      ['Sekolah', 'SDN Tangerang 6'],
      ['Operator', operator || 'Khoirul Fajri'],
      ['Waktu Sinkron', syncedAtIso],
      ['Total Barang Gudang', state.items.length],
      ['Total Transaksi', state.transactions.length],
      ['Total Opname', state.opnames.length],
      ['Total Aset KIB', state.assets.length],
      ['Total Pengadaan', state.procurements.length],
      ['Total Template/Draft', state.templates.length],
      ['Total Dokumen Resmi', state.documents.length],
      ['Total Notifikasi', state.notifications.length],
    ],
    [SHEET_TAB_NAMES.items]: [
      ['ID', 'SKU', 'Nama Barang', 'Kategori', 'Satuan', 'Stok', 'Min Stok', 'Lokasi', 'Harga Satuan', 'Diperbarui'],
      ...state.items.map((it) => [
        it.id,
        it.sku,
        it.name,
        it.category,
        it.unit,
        it.stock,
        it.minStock,
        it.location,
        it.unitPrice,
        it.lastUpdated,
      ]),
    ],
    [SHEET_TAB_NAMES.transactions]: [
      ['ID', 'Jenis', 'Item ID', 'Nama Barang', 'SKU', 'Qty', 'Satuan', 'Tanggal', 'Pihak Terkait', 'Referensi', 'Catatan'],
      ...state.transactions.map((tx) => [
        tx.id,
        tx.type,
        tx.itemId,
        tx.itemName,
        tx.sku,
        tx.qty,
        tx.unit,
        tx.date,
        tx.counterparty,
        tx.referenceNo,
        tx.notes ?? '',
      ]),
    ],
    [SHEET_TAB_NAMES.opnames]: [
      ['ID', 'Item ID', 'Nama Barang', 'Stok Sistem', 'Stok Fisik', 'Selisih', 'Pemeriksa', 'Tanggal', 'Status', 'Catatan'],
      ...state.opnames.map((op) => [
        op.id,
        op.itemId,
        op.itemName,
        op.systemQty,
        op.physicalQty,
        op.variance,
        op.auditor,
        op.date,
        op.status,
        op.notes ?? '',
      ]),
    ],
    [SHEET_TAB_NAMES.assets]: [
      ['ID', 'Kode', 'Nama Aset', 'KIB', 'Ruangan', 'Kondisi', 'Tahun', 'Nilai Perolehan', 'Penanggung Jawab'],
      ...state.assets.map((a) => [
        a.id,
        a.code,
        a.name,
        a.kibType,
        a.room,
        a.condition,
        a.year,
        a.value,
        a.custodian,
      ]),
    ],
    [SHEET_TAB_NAMES.procurements]: [
      ['ID', 'Judul', 'Nama Barang', 'Qty', 'Satuan', 'Estimasi Biaya', 'Sumber Dana', 'Pengusul', 'Target Tanggal', 'Status'],
      ...state.procurements.map((p) => [
        p.id,
        p.title,
        p.itemName,
        p.qty,
        p.unit,
        p.estimatedCost,
        p.fundingSource,
        p.requester,
        p.dueDate,
        p.status,
      ]),
    ],
    [SHEET_TAB_NAMES.templates]: [
      ['ID', 'Judul', 'Kategori', 'Status', 'Isi', 'Tanggal Diperbarui'],
      ...state.templates.map((t) => [t.id, t.title, t.category, t.status, t.content, t.updatedDate]),
    ],
    [SHEET_TAB_NAMES.documents]: [
      ['ID', 'Nomor Surat', 'Judul', 'Jenis Dokumen', 'Tanggal', 'Penandatangan', 'Ringkasan'],
      ...state.documents.map((d) => [d.id, d.docNo, d.title, d.docType, d.date, d.signatory, d.summary]),
    ],
    [SHEET_TAB_NAMES.notifications]: [
      ['ID', 'Judul', 'Pesan', 'Severity', 'Tanggal', 'Dibaca'],
      ...state.notifications.map((n) => [n.id, n.title, n.message, n.severity, n.date, n.read ? 'TRUE' : 'FALSE']),
    ],
  };
}

export function serializeSingleTransactionRow(tx: StockTransaction): (string | number)[] {
  return [
    tx.id,
    tx.type,
    tx.itemId,
    tx.itemName,
    tx.sku,
    tx.qty,
    tx.unit,
    tx.date,
    tx.counterparty,
    tx.referenceNo,
    tx.notes ?? '',
  ];
}

function toNum(val: string | undefined, fallback = 0): number {
  if (!val) return fallback;
  const cleaned = Number(String(val).replace(/[^\d.-]/g, ''));
  return Number.isFinite(cleaned) ? cleaned : fallback;
}

function toBool(val: string | undefined): boolean {
  const norm = String(val ?? '').trim().toLowerCase();
  return norm === 'true' || norm === '1' || norm === 'ya' || norm === 'sudah';
}

const VALID_CATEGORIES: ItemCategory[] = ['persediaan', 'kesehatan', 'atk', 'kebersihan', 'elektronik'];
const VALID_TX_TYPES: TransactionType[] = ['masuk', 'keluar'];
const VALID_OPNAME_STATUS: OpnameStatus[] = ['sesuai', 'selisih', 'disesuaikan'];
const VALID_KIB: KibType[] = ['KIB B', 'KIB E', 'KIB C'];
const VALID_CONDITION: AssetCondition[] = ['Baik', 'Rusak Ringan', 'Rusak Berat'];
const VALID_FUNDING: FundingSource[] = ['BOS Reguler', 'BOSDA', 'Komite', 'Lainnya'];
const VALID_PROC_STATUS: ProcurementStatus[] = ['menunggu', 'disetujui', 'ditolak', 'selesai'];
const VALID_TPL_CAT: TemplateCategory[] = ['BAST', 'Permintaan Barang', 'Opname', 'Pengadaan'];
const VALID_TPL_STATUS: TemplateStatus[] = ['template', 'draft'];
const VALID_DOC_TYPE: DocumentType[] = ['BAST Masuk', 'BAST Keluar', 'Berita Acara Opname', 'Kartu Inventaris', 'Laporan BOS'];
const VALID_SEVERITY: NotificationSeverity[] = ['info', 'warning', 'critical'];

function dataRows(grid: string[][] | undefined): string[][] {
  if (!grid || grid.length <= 1) return [];
  return grid.slice(1).filter((row) => row.some((cell) => String(cell ?? '').trim().length > 0));
}

function nonEmpty(val: string | undefined, fallback: string, maxLen: number): string {
  const cleaned = (val ?? '').trim();
  return (cleaned || fallback).slice(0, maxLen);
}

function cleanSku(val: string | undefined, fallback: string): string {
  const cleaned = (val ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return (cleaned || fallback).slice(0, 40);
}

export function parseSheetTabsToWorkspace(tabs: Record<string, string[][]>): WorkspaceState {
  const hasItemsTab = Array.isArray(tabs[SHEET_TAB_NAMES.items]);
  const hasTxTab = Array.isArray(tabs[SHEET_TAB_NAMES.transactions]);
  if (!hasItemsTab && !hasTxTab) {
    throw new Error('Spreadsheet tidak memiliki tab "Gudang" atau "Transaksi" yang sesuai.');
  }

  const today = getTodayIsoDate();

  const items: InventoryItem[] = dataRows(tabs[SHEET_TAB_NAMES.items]).map((r, idx) => ({
    id: sanitizeId(r[0] || `item-gs-${idx + 1}`),
    sku: cleanSku(r[1], `SKU-${idx + 1}`),
    name: nonEmpty(r[2], 'Barang Tanpa Nama', 160),
    category: VALID_CATEGORIES.includes(r[3] as ItemCategory) ? (r[3] as ItemCategory) : 'persediaan',
    unit: nonEmpty(r[4], 'Unit', 40),
    stock: Math.max(0, toNum(r[5], 0)),
    minStock: Math.max(0, toNum(r[6], 0)),
    location: nonEmpty(r[7], 'Gudang Utama', 80),
    unitPrice: Math.max(0, toNum(r[8], 0)),
    lastUpdated: nonEmpty(r[9], today, 30),
  }));

  const fallbackItemId = items[0]?.id ?? 'item-default';

  const transactions: StockTransaction[] = dataRows(tabs[SHEET_TAB_NAMES.transactions]).map((r, idx) => ({
    id: sanitizeId(r[0] || `tx-gs-${idx + 1}`),
    type: VALID_TX_TYPES.includes(r[1] as TransactionType) ? (r[1] as TransactionType) : 'masuk',
    itemId: sanitizeId(r[2] || fallbackItemId),
    itemName: nonEmpty(r[3], 'Barang Persediaan', 160),
    sku: cleanSku(r[4], `SKU-${idx + 1}`),
    qty: Math.max(1, toNum(r[5], 1)),
    unit: nonEmpty(r[6], 'Unit', 40),
    date: nonEmpty(r[7], today, 30),
    counterparty: nonEmpty(r[8], '-', 120),
    referenceNo: nonEmpty(r[9], `REF-${idx + 1}`, 60),
    ...(r[10]?.trim() ? { notes: r[10].trim().slice(0, 300) } : {}),
  }));

  const opnames: StockOpname[] = dataRows(tabs[SHEET_TAB_NAMES.opnames]).map((r, idx) => ({
    id: sanitizeId(r[0] || `op-gs-${idx + 1}`),
    itemId: sanitizeId(r[1] || fallbackItemId),
    itemName: nonEmpty(r[2], 'Barang Persediaan', 160),
    systemQty: Math.max(0, toNum(r[3], 0)),
    physicalQty: Math.max(0, toNum(r[4], 0)),
    variance: toNum(r[5], 0),
    auditor: nonEmpty(r[6], 'Khoirul Fajri', 120),
    date: nonEmpty(r[7], today, 30),
    status: VALID_OPNAME_STATUS.includes(r[8] as OpnameStatus) ? (r[8] as OpnameStatus) : 'sesuai',
    ...(r[9]?.trim() ? { notes: r[9].trim().slice(0, 300) } : {}),
  }));

  const assets: FixedAsset[] = dataRows(tabs[SHEET_TAB_NAMES.assets]).map((r, idx) => ({
    id: sanitizeId(r[0] || `aset-gs-${idx + 1}`),
    code: nonEmpty(r[1], `KIB-${idx + 1}`, 60),
    name: nonEmpty(r[2], 'Aset Sekolah', 160),
    kibType: VALID_KIB.includes(r[3] as KibType) ? (r[3] as KibType) : 'KIB B',
    room: nonEmpty(r[4], 'Gudang', 100),
    condition: VALID_CONDITION.includes(r[5] as AssetCondition) ? (r[5] as AssetCondition) : 'Baik',
    year: Math.min(2100, Math.max(1990, Math.round(toNum(r[6], 2024)))),
    value: Math.max(0, toNum(r[7], 0)),
    custodian: nonEmpty(r[8], 'Khoirul Fajri', 120),
  }));

  const procurements: ProcurementRequest[] = dataRows(tabs[SHEET_TAB_NAMES.procurements]).map((r, idx) => ({
    id: sanitizeId(r[0] || `proc-gs-${idx + 1}`),
    title: nonEmpty(r[1], 'Usulan Pengadaan', 160),
    itemName: nonEmpty(r[2], 'Barang Persediaan', 160),
    qty: Math.max(1, toNum(r[3], 1)),
    unit: nonEmpty(r[4], 'Unit', 40),
    estimatedCost: Math.max(0, toNum(r[5], 0)),
    fundingSource: VALID_FUNDING.includes(r[6] as FundingSource) ? (r[6] as FundingSource) : 'BOS Reguler',
    requester: nonEmpty(r[7], 'Khoirul Fajri', 120),
    dueDate: nonEmpty(r[8], today, 30),
    status: VALID_PROC_STATUS.includes(r[9] as ProcurementStatus) ? (r[9] as ProcurementStatus) : 'menunggu',
  }));

  const templates: FormTemplate[] = dataRows(tabs[SHEET_TAB_NAMES.templates]).map((r, idx) => ({
    id: sanitizeId(r[0] || `tpl-gs-${idx + 1}`),
    title: nonEmpty(r[1], 'Template Dokumen', 160),
    category: VALID_TPL_CAT.includes(r[2] as TemplateCategory) ? (r[2] as TemplateCategory) : 'BAST',
    status: VALID_TPL_STATUS.includes(r[3] as TemplateStatus) ? (r[3] as TemplateStatus) : 'template',
    content: nonEmpty(r[4], 'Isi dokumen sekolah', 4000),
    updatedDate: nonEmpty(r[5], today, 30),
  }));

  const documents: SchoolDocument[] = dataRows(tabs[SHEET_TAB_NAMES.documents]).map((r, idx) => ({
    id: sanitizeId(r[0] || `doc-gs-${idx + 1}`),
    docNo: nonEmpty(r[1], `DOC-${idx + 1}`, 60),
    title: nonEmpty(r[2], 'Dokumen Sekolah', 160),
    docType: VALID_DOC_TYPE.includes(r[3] as DocumentType) ? (r[3] as DocumentType) : 'BAST Keluar',
    date: nonEmpty(r[4], today, 30),
    signatory: nonEmpty(r[5], 'Khoirul Fajri', 120),
    summary: (r[6] || '').trim().slice(0, 1000),
  }));

  const notifications: AppNotification[] = dataRows(tabs[SHEET_TAB_NAMES.notifications]).map((r, idx) => ({
    id: sanitizeId(r[0] || `notif-gs-${idx + 1}`),
    title: nonEmpty(r[1], 'Notifikasi', 160),
    message: nonEmpty(r[2], 'Pemberitahuan sistem inventaris', 400),
    severity: VALID_SEVERITY.includes(r[3] as NotificationSeverity) ? (r[3] as NotificationSeverity) : 'info',
    date: nonEmpty(r[4], today, 30),
    read: toBool(r[5]),
  }));

  return {
    items,
    transactions,
    opnames,
    assets,
    procurements,
    templates,
    documents,
    notifications,
  };
}
