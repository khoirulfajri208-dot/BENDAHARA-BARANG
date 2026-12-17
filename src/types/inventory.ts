export type MenuKey =
  | 'dashboard'
  | 'cari'
  | 'masuk'
  | 'keluar'
  | 'gudang'
  | 'opname'
  | 'aset'
  | 'pengadaan'
  | 'template'
  | 'notifikasi'
  | 'one-click-report'
  | 'dokumen'
  | 'kesehatan-stok'
  | 'laporan';

export type ItemCategory = 'persediaan' | 'kesehatan' | 'atk' | 'kebersihan' | 'elektronik';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  stock: number;
  minStock: number;
  location: string;
  unitPrice: number;
  lastUpdated: string;
}

export type TransactionType = 'masuk' | 'keluar';

export interface StockTransaction {
  id: string;
  type: TransactionType;
  itemId: string;
  itemName: string;
  sku: string;
  qty: number;
  unit: string;
  date: string;
  counterparty: string;
  referenceNo: string;
  notes?: string;
}

export type OpnameStatus = 'sesuai' | 'selisih' | 'disesuaikan';

export interface StockOpname {
  id: string;
  itemId: string;
  itemName: string;
  systemQty: number;
  physicalQty: number;
  variance: number;
  auditor: string;
  date: string;
  status: OpnameStatus;
  notes?: string;
}

export type KibType = 'KIB B' | 'KIB E' | 'KIB C';
export type AssetCondition = 'Baik' | 'Rusak Ringan' | 'Rusak Berat';

export interface FixedAsset {
  id: string;
  code: string;
  name: string;
  kibType: KibType;
  room: string;
  condition: AssetCondition;
  year: number;
  value: number;
  custodian: string;
}

export type FundingSource = 'BOS Reguler' | 'BOSDA' | 'Komite' | 'Lainnya';
export type ProcurementStatus = 'menunggu' | 'disetujui' | 'ditolak' | 'selesai';

export interface ProcurementRequest {
  id: string;
  title: string;
  itemName: string;
  qty: number;
  unit: string;
  estimatedCost: number;
  fundingSource: FundingSource;
  requester: string;
  dueDate: string;
  status: ProcurementStatus;
}

export type TemplateCategory = 'BAST' | 'Permintaan Barang' | 'Opname' | 'Pengadaan';
export type TemplateStatus = 'template' | 'draft';

export interface FormTemplate {
  id: string;
  title: string;
  category: TemplateCategory;
  status: TemplateStatus;
  content: string;
  updatedDate: string;
}

export type DocumentType =
  | 'BAST Masuk'
  | 'BAST Keluar'
  | 'Berita Acara Opname'
  | 'Kartu Inventaris'
  | 'Laporan BOS';

export interface SchoolDocument {
  id: string;
  docNo: string;
  title: string;
  docType: DocumentType;
  date: string;
  signatory: string;
  summary: string;
}

export type NotificationSeverity = 'info' | 'warning' | 'critical';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  date: string;
  read: boolean;
}

export interface WorkspaceState {
  items: InventoryItem[];
  transactions: StockTransaction[];
  opnames: StockOpname[];
  assets: FixedAsset[];
  procurements: ProcurementRequest[];
  templates: FormTemplate[];
  documents: SchoolDocument[];
  notifications: AppNotification[];
}

export interface DashboardTask {
  id: string;
  title: string;
  kind: 'STOCK' | 'APPROVAL' | 'OPNAME';
  categoryLabel: string;
  date: string;
  itemId?: string;
  procurementId?: string;
  targetMenu: MenuKey;
}

export interface DashboardMetrics {
  tasksTodayCount: number;
  overdueCount: number;
  approvalCount: number;
  unreadNotificationsCount: number;
  tasksToday: DashboardTask[];
}

export interface StockHealthSummary {
  totalItems: number;
  healthyCount: number;
  lowCount: number;
  criticalCount: number;
  totalStockValue: number;
  estimatedRestockCost: number;
  healthPercentage: number;
  lowStockItems: InventoryItem[];
}
