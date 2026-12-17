import type { InventoryItem, StockTransaction, WorkspaceState } from '../types/inventory';
import {
  ALL_SHEET_TABS,
  parseSheetTabsToWorkspace,
  serializeSingleTransactionRow,
  serializeWorkspaceToSheetTabs,
  SHEET_TAB_NAMES,
} from '../utils/sheetsCodec';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SpreadsheetSummary {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetTitles: string[];
}

export class SheetsAuthExpiredError extends Error {
  constructor(message = 'Sesi izin Google Sheets telah berakhir. Silakan masuk ulang dengan Google.') {
    super(message);
    this.name = 'SheetsAuthExpiredError';
  }
}

async function sheetsFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401 || response.status === 403) {
    const errText = await response.text().catch(() => '');
    if (response.status === 401) {
      throw new SheetsAuthExpiredError();
    }
    throw new Error(
      `Akses Google Sheets ditolak (${response.status}). Pastikan izin Spreadsheet telah diberikan.${errText ? ` Detail: ${errText.slice(0, 140)}` : ''}`,
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gagal mengakses Google Sheets (${response.status}): ${errText.slice(0, 160)}`);
  }

  return (await response.json()) as T;
}

export async function readSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetSummary> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    accessToken,
  );

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    title: data.properties?.title || 'Spreadsheet Inventaris',
    sheetTitles: (data.sheets ?? []).map((s) => s.properties?.title || '').filter(Boolean),
  };
}

export async function createSchoolSpreadsheet(
  accessToken: string,
  title = 'Bendahara Barang SDN Tangerang 6',
): Promise<SpreadsheetSummary> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'id_ID',
      },
      sheets: ALL_SHEET_TABS.map((tabTitle) => ({
        properties: {
          title: tabTitle,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    title: data.properties?.title || title,
    sheetTitles: (data.sheets ?? []).map((s) => s.properties?.title || '').filter(Boolean),
  };
}

async function ensureTabsExist(
  accessToken: string,
  spreadsheetId: string,
  existingTitles: string[],
): Promise<void> {
  const missing = ALL_SHEET_TABS.filter((tab) => !existingTitles.includes(tab));
  if (missing.length === 0) return;

  await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: missing.map((tabTitle) => ({
        addSheet: {
          properties: {
            title: tabTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      })),
    }),
  });
}

export async function pushWorkspaceToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  state: WorkspaceState,
  operator: string,
): Promise<{ syncedAt: string; summary: SpreadsheetSummary }> {
  const summary = await readSpreadsheetMetadata(accessToken, spreadsheetId);
  await ensureTabsExist(accessToken, spreadsheetId, summary.sheetTitles);

  const syncedAt = new Date().toISOString();
  const serializedTabs = serializeWorkspaceToSheetTabs(state, operator, syncedAt);

  await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      ranges: ALL_SHEET_TABS.map((tab) => `${tab}!A:Z`),
    }),
  });

  await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: Object.entries(serializedTabs).map(([tabName, values]) => ({
        range: `${tabName}!A1`,
        majorDimension: 'ROWS',
        values,
      })),
    }),
  });

  return { syncedAt, summary };
}

export async function pullWorkspaceFromSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
): Promise<{ state: WorkspaceState; summary: SpreadsheetSummary }> {
  const summary = await readSpreadsheetMetadata(accessToken, spreadsheetId);
  const availableTabs = ALL_SHEET_TABS.filter((tab) => summary.sheetTitles.includes(tab));

  if (availableTabs.length === 0) {
    throw new Error(
      `Spreadsheet "${summary.title}" belum memiliki tab data Bendahara Barang (${SHEET_TAB_NAMES.items}, ${SHEET_TAB_NAMES.transactions}, dll).`,
    );
  }

  const rangeParams = availableTabs.map((tab) => `ranges=${encodeURIComponent(`${tab}!A:Z`)}`).join('&');
  const data = await sheetsFetch<{
    valueRanges?: { range?: string; values?: string[][] }[];
  }>(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${rangeParams}`, accessToken);

  const tabsMap: Record<string, string[][]> = {};
  (data.valueRanges ?? []).forEach((vr, index) => {
    const tabName = availableTabs[index];
    if (tabName) {
      tabsMap[tabName] = vr.values ?? [];
    }
  });

  return {
    state: parseSheetTabsToWorkspace(tabsMap),
    summary,
  };
}

export async function appendTransactionToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  tx: StockTransaction,
  updatedItems?: InventoryItem[],
  operator = 'Khoirul Fajri',
): Promise<void> {
  const summary = await readSpreadsheetMetadata(accessToken, spreadsheetId);
  await ensureTabsExist(accessToken, spreadsheetId, summary.sheetTitles);

  const range = `${SHEET_TAB_NAMES.transactions}!A:K`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: [serializeSingleTransactionRow(tx)],
      }),
    },
  );

  if (updatedItems && updatedItems.length > 0) {
    const tabs = serializeWorkspaceToSheetTabs(
      {
        items: updatedItems,
        transactions: [tx],
        opnames: [],
        assets: [],
        procurements: [],
        templates: [],
        documents: [],
        notifications: [],
      },
      operator,
    );

    await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        ranges: [`${SHEET_TAB_NAMES.items}!A:Z`],
      }),
    });

    await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `${SHEET_TAB_NAMES.items}!A1`,
            majorDimension: 'ROWS',
            values: tabs[SHEET_TAB_NAMES.items],
          },
        ],
      }),
    });
  }
}
