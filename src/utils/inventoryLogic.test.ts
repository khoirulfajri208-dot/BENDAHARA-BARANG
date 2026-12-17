import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStockTransaction,
  buildCsvContent,
  buildDocumentFromTransaction,
  computeDashboardMetrics,
  computeOpnameRecord,
  evaluateStockHealth,
  formatBastDocNo,
  getCurrentMonthRange,
  matchProcurementTargetItem,
  searchWorkspace,
  validateWorkspaceBackup,
} from './inventoryLogic';
import type { WorkspaceState } from '../types/inventory';

const sampleState: WorkspaceState = {
  items: [
    {
      id: 'item-1',
      sku: 'MED-001',
      name: 'Atropin sulfat 0,5% tetes mata',
      category: 'kesehatan',
      unit: 'Botol',
      stock: 1,
      minStock: 3,
      location: 'Lemari UKS',
      unitPrice: 25000,
      lastUpdated: '2026-12-17',
    },
    {
      id: 'item-2',
      sku: 'ATK-001',
      name: 'Kertas HVS A4 80gr',
      category: 'atk',
      unit: 'Rim',
      stock: 20,
      minStock: 5,
      location: 'Rak ATK 1',
      unitPrice: 55000,
      lastUpdated: '2026-12-16',
    },
  ],
  transactions: [
    {
      id: 'tx-1',
      type: 'keluar',
      itemId: 'item-2',
      itemName: 'Kertas HVS A4 80gr',
      sku: 'ATK-001',
      qty: 2,
      unit: 'Rim',
      date: '2026-12-16',
      counterparty: 'Ibu Siti Aminah, S.Pd',
      referenceNo: 'BAST-001',
    },
  ],
  opnames: [],
  assets: [
    {
      id: 'aset-1',
      code: 'KIB-B-001',
      name: 'Proyektor Epson Kelas 6A',
      kibType: 'KIB B',
      room: 'Kelas 6A',
      condition: 'Baik',
      year: 2024,
      value: 6500000,
      custodian: 'Pak Budi Santoso',
    },
  ],
  procurements: [
    {
      id: 'proc-1',
      title: 'Pengadaan Obat UKS Triwulan IV',
      itemName: 'Atropin sulfat 0,5% tetes mata',
      qty: 5,
      unit: 'Botol',
      estimatedCost: 125000,
      fundingSource: 'BOS Reguler',
      requester: 'Pembina UKS',
      dueDate: '2026-12-20',
      status: 'menunggu',
    },
    {
      id: 'proc-2',
      title: 'Pengadaan Spidol Terlambat',
      itemName: 'Spidol Hitam',
      qty: 10,
      unit: 'Pack',
      estimatedCost: 150000,
      fundingSource: 'BOS Reguler',
      requester: 'Tata Usaha',
      dueDate: '2026-12-10',
      status: 'menunggu',
    },
  ],
  templates: [],
  documents: [],
  notifications: [
    {
      id: 'notif-1',
      title: 'Info',
      message: 'Sudah dibaca',
      severity: 'info',
      date: '2026-12-16',
      read: true,
    },
  ],
};

test('computeDashboardMetrics calculates low stock tasks, approvals, and overdue procurements', () => {
  const metrics = computeDashboardMetrics(sampleState, '2026-12-17');
  assert.equal(metrics.tasksTodayCount, 1);
  assert.equal(metrics.overdueCount, 1);
  assert.equal(metrics.approvalCount, 2);
  assert.equal(metrics.unreadNotificationsCount, 0);
  assert.equal(metrics.tasksToday[0].title, 'Stok minimum: Atropin sulfat 0,5% tetes mata');
});

test('applyStockTransaction increments stock on incoming and prevents negative outgoing stock', () => {
  const incoming = applyStockTransaction(sampleState.items, {
    id: 'tx-in',
    type: 'masuk',
    itemId: 'item-1',
    qty: 5,
    date: '2026-12-17',
    counterparty: 'Apotek Sehat',
    referenceNo: 'FKT-102',
  });
  assert.equal(incoming.ok, true);
  if (incoming.ok) {
    assert.equal(incoming.updatedItem.stock, 6);
    assert.equal(incoming.generatedNotification, null);
  }

  const badOutgoing = applyStockTransaction(sampleState.items, {
    id: 'tx-bad',
    type: 'keluar',
    itemId: 'item-1',
    qty: 4,
    date: '2026-12-17',
    counterparty: 'UKS',
    referenceNo: 'BAST-99',
  });
  assert.equal(badOutgoing.ok, false);

  const lowTrigger = applyStockTransaction(sampleState.items, {
    id: 'tx-low',
    type: 'keluar',
    itemId: 'item-2',
    qty: 16,
    date: '2026-12-17',
    counterparty: 'Guru Kelas 5',
    referenceNo: 'BAST-100',
  });
  assert.equal(lowTrigger.ok, true);
  if (lowTrigger.ok) {
    assert.equal(lowTrigger.updatedItem.stock, 4);
    assert.ok(lowTrigger.generatedNotification !== null);
  }
});

test('computeOpnameRecord calculates variance and adjusts stock only when requested', () => {
  const res = computeOpnameRecord({
    id: 'op-1',
    item: sampleState.items[1],
    physicalQty: 18,
    auditor: 'Khoirul Fajri',
    date: '2026-12-17',
    adjustStock: true,
  });
  assert.equal(res.opname.variance, -2);
  assert.equal(res.opname.status, 'disesuaikan');
  assert.equal(res.updatedItem?.stock, 18);
});

test('evaluateStockHealth, searchWorkspace, and buildCsvContent protect against CSV injection', () => {
  const health = evaluateStockHealth(sampleState.items);
  assert.equal(health.totalItems, 2);
  assert.equal(health.healthyCount, 1);
  assert.equal(health.criticalCount, 1);
  assert.equal(health.healthPercentage, 50);

  const hits = searchWorkspace(sampleState, 'Siti');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].entityType, 'Transaksi');

  const csv = buildCsvContent(['SKU', 'Nama', 'Formula'], [['ATK-001', 'Kertas "A4", 80gr', '=CMD()']]);
  assert.equal(csv, 'SKU,Nama,Formula\nATK-001,"Kertas ""A4"", 80gr",\'=CMD()');
});

test('dynamic date helpers and buildDocumentFromTransaction work properly', () => {
  const refDate = new Date(2027, 1, 10); // Feb 2027 (non-leap)
  assert.deepEqual(getCurrentMonthRange(refDate), {
    startDate: '2027-02-01',
    endDate: '2027-02-28',
  });
  assert.equal(formatBastDocNo('BAST-KEL', 5, refDate), 'BAST-KEL/005/II/2027');

  const doc = buildDocumentFromTransaction(sampleState.transactions[0], 'Siti Rahma');
  assert.equal(doc.docType, 'BAST Keluar');
  assert.equal(doc.docNo, 'BAST-001');
  assert.equal(doc.signatory, 'Siti Rahma & Ibu Siti Aminah, S.Pd');

  const matched = matchProcurementTargetItem(sampleState.items, sampleState.procurements[0]);
  assert.equal(matched?.id, 'item-1');

  assert.equal(validateWorkspaceBackup({ invalid: true }), null);
  const valid = validateWorkspaceBackup(sampleState);
  assert.equal(valid?.items.length, 2);
});
