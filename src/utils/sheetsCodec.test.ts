import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSeedState } from '../data/seedData';
import {
  extractSpreadsheetId,
  parseSheetTabsToWorkspace,
  serializeSingleTransactionRow,
  serializeWorkspaceToSheetTabs,
  SHEET_TAB_NAMES,
} from './sheetsCodec';

test('extractSpreadsheetId parses full Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
  );
  assert.equal(extractSpreadsheetId('invalid-short'), null);
  assert.equal(extractSpreadsheetId(''), null);
});

test('serializeWorkspaceToSheetTabs round-trips cleanly via parseSheetTabsToWorkspace', () => {
  const serialized = serializeWorkspaceToSheetTabs(initialSeedState, 'Khoirul Fajri', '2026-12-17T00:00:00Z');
  assert.ok(serialized[SHEET_TAB_NAMES.items].length === initialSeedState.items.length + 1);
  assert.ok(serialized[SHEET_TAB_NAMES.info][1][1] === 'SDN Tangerang 6');

  const stringifiedTabs: Record<string, string[][]> = {};
  for (const [tabName, rows] of Object.entries(serialized)) {
    stringifiedTabs[tabName] = rows.map((row) => row.map((cell) => String(cell)));
  }

  const parsed = parseSheetTabsToWorkspace(stringifiedTabs);
  assert.equal(parsed.items.length, initialSeedState.items.length);
  assert.equal(parsed.items[0].sku, initialSeedState.items[0].sku);
  assert.equal(parsed.items[0].stock, initialSeedState.items[0].stock);
  assert.equal(parsed.transactions.length, initialSeedState.transactions.length);
  assert.equal(parsed.assets.length, initialSeedState.assets.length);
  assert.equal(parsed.procurements.length, initialSeedState.procurements.length);
  assert.equal(parsed.documents.length, initialSeedState.documents.length);
  assert.equal(parsed.templates.length, initialSeedState.templates.length);
});

test('parseSheetTabsToWorkspace provides safe defaults for empty dates and invalid IDs', () => {
  const parsed = parseSheetTabsToWorkspace({
    [SHEET_TAB_NAMES.items]: [
      ['ID', 'SKU', 'Nama', 'Kategori', 'Satuan', 'Stok', 'Min', 'Lokasi', 'Harga', 'Diperbarui'],
      ['id with spaces!', 'ATK 99', '', 'unknown', '', '-5', '2', '', '1000', ''],
    ],
    [SHEET_TAB_NAMES.transactions]: [
      ['ID', 'Jenis', 'Item ID', 'Nama Barang', 'SKU', 'Qty', 'Satuan', 'Tanggal', 'Pihak', 'Ref', 'Catatan'],
      ['tx 1', 'masuk', '', '', '', '0', '', '', '', '', ''],
    ],
  });
  assert.match(parsed.items[0].id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(parsed.items[0].stock, 0);
  assert.ok(parsed.items[0].lastUpdated.length > 0);
  assert.equal(parsed.transactions[0].qty, 1);
  assert.ok(parsed.transactions[0].date.length > 0);
});

test('serializeSingleTransactionRow preserves transaction fields in tab column order', () => {
  const tx = initialSeedState.transactions[0];
  const row = serializeSingleTransactionRow(tx);
  assert.equal(row[0], tx.id);
  assert.equal(row[1], tx.type);
  assert.equal(row[5], tx.qty);
  assert.equal(row[9], tx.referenceNo);
});
