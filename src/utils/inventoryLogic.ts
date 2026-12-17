import type {
  AppNotification,
  DashboardMetrics,
  DashboardTask,
  InventoryItem,
  ProcurementRequest,
  SchoolDocument,
  StockHealthSummary,
  StockOpname,
  StockTransaction,
  TransactionType,
  WorkspaceState,
} from '../types/inventory';

export function formatCurrencyIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthRange(now: Date = new Date()): { startDate: string; endDate: string } {
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthStr = String(monthIdx + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  return {
    startDate: `${year}-${monthStr}-01`,
    endDate: `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;

export function formatBastDocNo(prefix: string, seqNum: number, now: Date = new Date()): string {
  const year = now.getFullYear();
  const monthRoman = ROMAN_MONTHS[now.getMonth()] ?? 'XII';
  return `${prefix}/${String(seqNum).padStart(3, '0')}/${monthRoman}/${year}`;
}

export function computeDashboardMetrics(
  state: WorkspaceState,
  referenceDate: string = getTodayIsoDate(),
): DashboardMetrics {
  const lowStockTasks: DashboardTask[] = state.items
    .filter((item) => item.stock <= item.minStock)
    .map((item) => ({
      id: `task-stock-${item.id}`,
      title: `Stok minimum: ${item.name}`,
      kind: 'STOCK' as const,
      categoryLabel: item.category,
      date: item.lastUpdated,
      itemId: item.id,
      targetMenu: 'masuk' as const,
    }));

  const overdueCount = state.procurements.filter(
    (p) => (p.status === 'menunggu' || p.status === 'disetujui') && p.dueDate < referenceDate,
  ).length;

  const approvalCount = state.procurements.filter((p) => p.status === 'menunggu').length;
  const unreadNotificationsCount = state.notifications.filter((n) => !n.read).length;

  return {
    tasksTodayCount: lowStockTasks.length,
    overdueCount,
    approvalCount,
    unreadNotificationsCount,
    tasksToday: lowStockTasks,
  };
}

export interface TransactionInput {
  id: string;
  type: TransactionType;
  itemId: string;
  qty: number;
  date: string;
  counterparty: string;
  referenceNo: string;
  notes?: string;
}

export interface TransactionResult {
  ok: true;
  updatedItem: InventoryItem;
  transaction: StockTransaction;
  generatedNotification: AppNotification | null;
}

export interface TransactionError {
  ok: false;
  error: string;
}

export function applyStockTransaction(
  items: InventoryItem[],
  input: TransactionInput,
): TransactionResult | TransactionError {
  if (!Number.isFinite(input.qty) || input.qty <= 0) {
    return { ok: false, error: 'Jumlah barang harus lebih dari 0.' };
  }
  if (!input.counterparty.trim()) {
    return {
      ok: false,
      error: input.type === 'masuk' ? 'Nama pemasok/sumber wajib diisi.' : 'Nama penerima/guru wajib diisi.',
    };
  }
  if (!input.referenceNo.trim()) {
    return { ok: false, error: 'Nomor referensi/dokumen wajib diisi.' };
  }

  const target = items.find((item) => item.id === input.itemId);
  if (!target) {
    return { ok: false, error: 'Barang tidak ditemukan di gudang.' };
  }

  if (input.type === 'keluar' && input.qty > target.stock) {
    return {
      ok: false,
      error: `Stok ${target.name} tidak mencukupi (tersedia ${target.stock} ${target.unit}).`,
    };
  }

  const nextStock = input.type === 'masuk' ? target.stock + input.qty : target.stock - input.qty;

  const updatedItem: InventoryItem = {
    ...target,
    stock: nextStock,
    lastUpdated: input.date,
  };

  const transaction: StockTransaction = {
    id: input.id,
    type: input.type,
    itemId: target.id,
    itemName: target.name,
    sku: target.sku,
    qty: input.qty,
    unit: target.unit,
    date: input.date,
    counterparty: input.counterparty.trim(),
    referenceNo: input.referenceNo.trim(),
    notes: input.notes?.trim() ? input.notes.trim() : undefined,
  };

  let generatedNotification: AppNotification | null = null;
  if (input.type === 'keluar' && nextStock <= target.minStock) {
    generatedNotification = {
      id: `notif-${input.id}`,
      title: `Peringatan Stok Minimum: ${target.name}`,
      message: `Stok tersisa ${nextStock} ${target.unit} (batas minimum ${target.minStock} ${target.unit}) setelah pengeluaran ke ${transaction.counterparty}.`,
      severity: nextStock === 0 ? 'critical' : 'warning',
      date: input.date,
      read: false,
    };
  }

  return {
    ok: true,
    updatedItem,
    transaction,
    generatedNotification,
  };
}

export function buildDocumentFromTransaction(
  tx: StockTransaction,
  operatorName = 'Khoirul Fajri',
): Omit<SchoolDocument, 'id'> {
  const isMasuk = tx.type === 'masuk';
  const cleanOp = (operatorName || 'Khoirul Fajri').trim();
  return {
    docNo: tx.referenceNo,
    title: `${isMasuk ? 'BAST Penerimaan' : 'BAST Penyerahan'} ${tx.itemName}`,
    docType: isMasuk ? 'BAST Masuk' : 'BAST Keluar',
    date: tx.date,
    signatory: `${cleanOp} & ${tx.counterparty}`,
    summary: `${isMasuk ? 'Telah diterima' : 'Telah diserahkan'} barang ${tx.itemName} (SKU ${tx.sku}) sebanyak ${tx.qty} ${tx.unit} ${isMasuk ? 'dari' : 'kepada'} ${tx.counterparty}.${tx.notes ? ` Catatan: ${tx.notes}` : ''}`,
  };
}

export function matchProcurementTargetItem(
  items: InventoryItem[],
  procurement: ProcurementRequest,
): InventoryItem | null {
  const target = procurement.itemName.trim().toLowerCase();
  return (
    items.find((it) => it.name.trim().toLowerCase() === target) ||
    items.find((it) => it.name.toLowerCase().includes(target) || target.includes(it.name.toLowerCase())) ||
    null
  );
}

export function computeOpnameRecord(params: {
  id: string;
  item: InventoryItem;
  physicalQty: number;
  auditor: string;
  date: string;
  adjustStock: boolean;
  notes?: string;
}): { opname: StockOpname; updatedItem: InventoryItem | null } {
  const variance = params.physicalQty - params.item.stock;
  const status: StockOpname['status'] =
    variance === 0 ? 'sesuai' : params.adjustStock ? 'disesuaikan' : 'selisih';

  const opname: StockOpname = {
    id: params.id,
    itemId: params.item.id,
    itemName: params.item.name,
    systemQty: params.item.stock,
    physicalQty: params.physicalQty,
    variance,
    auditor: params.auditor.trim(),
    date: params.date,
    status,
    notes: params.notes?.trim() ? params.notes.trim() : undefined,
  };

  const updatedItem =
    params.adjustStock && variance !== 0
      ? {
          ...params.item,
          stock: params.physicalQty,
          lastUpdated: params.date,
        }
      : null;

  return { opname, updatedItem };
}

export function evaluateStockHealth(items: InventoryItem[]): StockHealthSummary {
  let healthyCount = 0;
  let lowCount = 0;
  let criticalCount = 0;
  let totalStockValue = 0;
  let estimatedRestockCost = 0;

  for (const item of items) {
    totalStockValue += item.stock * item.unitPrice;
    if (item.stock === 0 || item.stock <= Math.floor(item.minStock / 2)) {
      criticalCount += 1;
      const deficit = Math.max(0, item.minStock * 2 - item.stock);
      estimatedRestockCost += deficit * item.unitPrice;
    } else if (item.stock <= item.minStock) {
      lowCount += 1;
      const deficit = Math.max(0, item.minStock * 2 - item.stock);
      estimatedRestockCost += deficit * item.unitPrice;
    } else {
      healthyCount += 1;
    }
  }

  const totalItems = items.length;
  const healthPercentage = totalItems === 0 ? 100 : Math.round((healthyCount / totalItems) * 100);
  const lowStockItems = items
    .filter((item) => item.stock <= item.minStock)
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));

  return {
    totalItems,
    healthyCount,
    lowCount,
    criticalCount,
    totalStockValue,
    estimatedRestockCost,
    healthPercentage,
    lowStockItems,
  };
}

export interface SearchHit {
  id: string;
  entityType: 'Barang' | 'Transaksi' | 'Aset' | 'Pengadaan' | 'Dokumen';
  title: string;
  subtitle: string;
  meta: string;
  targetMenu: 'gudang' | 'masuk' | 'keluar' | 'aset' | 'pengadaan' | 'dokumen';
}

export function searchWorkspace(state: WorkspaceState, rawQuery: string): SearchHit[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const hits: SearchHit[] = [];

  for (const item of state.items) {
    if (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `item-${item.id}`,
        entityType: 'Barang',
        title: item.name,
        subtitle: `SKU ${item.sku} · Lokasi ${item.location}`,
        meta: `Stok ${item.stock} ${item.unit}`,
        targetMenu: 'gudang',
      });
    }
  }

  for (const tx of state.transactions) {
    if (
      tx.itemName.toLowerCase().includes(q) ||
      tx.counterparty.toLowerCase().includes(q) ||
      tx.referenceNo.toLowerCase().includes(q) ||
      tx.sku.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `tx-${tx.id}`,
        entityType: 'Transaksi',
        title: `${tx.type === 'masuk' ? 'Barang Masuk' : 'Barang Keluar'}: ${tx.itemName}`,
        subtitle: `${tx.counterparty} · Ref ${tx.referenceNo}`,
        meta: `${tx.qty} ${tx.unit} · ${tx.date}`,
        targetMenu: tx.type,
      });
    }
  }

  for (const asset of state.assets) {
    if (
      asset.name.toLowerCase().includes(q) ||
      asset.code.toLowerCase().includes(q) ||
      asset.room.toLowerCase().includes(q) ||
      asset.custodian.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `asset-${asset.id}`,
        entityType: 'Aset',
        title: asset.name,
        subtitle: `${asset.kibType} · ${asset.room} · PJ ${asset.custodian}`,
        meta: `${asset.condition} · ${formatCurrencyIDR(asset.value)}`,
        targetMenu: 'aset',
      });
    }
  }

  for (const proc of state.procurements) {
    if (
      proc.title.toLowerCase().includes(q) ||
      proc.itemName.toLowerCase().includes(q) ||
      proc.requester.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `proc-${proc.id}`,
        entityType: 'Pengadaan',
        title: proc.title,
        subtitle: `${proc.itemName} · Pengusul ${proc.requester}`,
        meta: `${proc.status.toUpperCase()} · ${formatCurrencyIDR(proc.estimatedCost)}`,
        targetMenu: 'pengadaan',
      });
    }
  }

  for (const doc of state.documents) {
    if (
      doc.title.toLowerCase().includes(q) ||
      doc.docNo.toLowerCase().includes(q) ||
      doc.signatory.toLowerCase().includes(q)
    ) {
      hits.push({
        id: `doc-${doc.id}`,
        entityType: 'Dokumen',
        title: doc.title,
        subtitle: `${doc.docNo} · ${doc.docType}`,
        meta: `${doc.date} · ${doc.signatory}`,
        targetMenu: 'dokumen',
      });
    }
  }

  return hits;
}

export function buildCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (val: string | number): string => {
    let str = String(val ?? '');
    if (typeof val === 'string' && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function validateWorkspaceBackup(raw: unknown): WorkspaceState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<WorkspaceState>;
  if (
    !Array.isArray(candidate.items) ||
    !Array.isArray(candidate.transactions) ||
    !Array.isArray(candidate.assets)
  ) {
    return null;
  }
  return {
    items: candidate.items,
    transactions: candidate.transactions,
    opnames: Array.isArray(candidate.opnames) ? candidate.opnames : [],
    assets: candidate.assets,
    procurements: Array.isArray(candidate.procurements) ? candidate.procurements : [],
    templates: Array.isArray(candidate.templates) ? candidate.templates : [],
    documents: Array.isArray(candidate.documents) ? candidate.documents : [],
    notifications: Array.isArray(candidate.notifications) ? candidate.notifications : [],
  };
}

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120) || `id-${Date.now()}`;
}
