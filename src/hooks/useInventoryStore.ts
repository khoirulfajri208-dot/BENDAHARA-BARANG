import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { initialSeedState } from '../data/seedData';
import {
  auth,
  clearSheetsAccessToken,
  completeProcurementToFirestore,
  deleteItemFromFirestore,
  deleteSubdocFromFirestore,
  getSheetsAccessToken,
  loadWorkspaceFromFirestore,
  markNotificationReadInFirestore,
  resolveWorkspaceId,
  saveAssetToFirestore,
  saveDocumentToFirestore,
  saveItemToFirestore,
  saveOpnameToFirestore,
  saveProcurementToFirestore,
  saveTemplateToFirestore,
  saveTransactionToFirestore,
  seedWorkspaceToFirestore,
  signInWithGoogle,
  signOutUser,
  syncFullWorkspaceToFirestore,
} from '../services/firebase';
import {
  appendTransactionToSpreadsheet,
  createSchoolSpreadsheet,
  pullWorkspaceFromSpreadsheet,
  pushWorkspaceToSpreadsheet,
  readSpreadsheetMetadata,
  SheetsAuthExpiredError,
} from '../services/googleSheets';
import type {
  FixedAsset,
  FormTemplate,
  InventoryItem,
  ProcurementRequest,
  ProcurementStatus,
  SchoolDocument,
  WorkspaceState,
} from '../types/inventory';
import {
  applyStockTransaction,
  buildDocumentFromTransaction,
  computeOpnameRecord,
  getTodayIsoDate,
  matchProcurementTargetItem,
  sanitizeId,
  validateWorkspaceBackup,
  type TransactionInput,
} from '../utils/inventoryLogic';
import { extractSpreadsheetId } from '../utils/sheetsCodec';

const STORAGE_KEY = 'bendahara_barang_sdnt6_v1';
const SHEETS_PREF_KEY = 'bendahara_sheets_pref_v1';

export interface SheetsConfig {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  lastSyncedAt?: string;
  autoAppendTransactions: boolean;
}

function formatReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const raw = err.message.trim();
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) return `${fallback} (${parsed.error})`;
    } catch {
      // fall through
    }
  }
  return raw || fallback;
}

function readSheetsPref(): SheetsConfig | null {
  try {
    const raw = window.localStorage.getItem(SHEETS_PREF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SheetsConfig>;
    if (!parsed.spreadsheetId || typeof parsed.spreadsheetId !== 'string') return null;
    return {
      spreadsheetId: parsed.spreadsheetId,
      spreadsheetUrl:
        typeof parsed.spreadsheetUrl === 'string'
          ? parsed.spreadsheetUrl
          : `https://docs.google.com/spreadsheets/d/${parsed.spreadsheetId}/edit`,
      spreadsheetTitle:
        typeof parsed.spreadsheetTitle === 'string' ? parsed.spreadsheetTitle : 'Spreadsheet Sekolah',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
      autoAppendTransactions: Boolean(parsed.autoAppendTransactions),
    };
  } catch {
    return null;
  }
}

function readLocalState(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialSeedState;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!Array.isArray(parsed.items)) return initialSeedState;
    return {
      items: parsed.items,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : initialSeedState.transactions,
      opnames: Array.isArray(parsed.opnames) ? parsed.opnames : initialSeedState.opnames,
      assets: Array.isArray(parsed.assets) ? parsed.assets : initialSeedState.assets,
      procurements: Array.isArray(parsed.procurements) ? parsed.procurements : initialSeedState.procurements,
      templates: Array.isArray(parsed.templates) ? parsed.templates : initialSeedState.templates,
      documents: Array.isArray(parsed.documents) ? parsed.documents : initialSeedState.documents,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : initialSeedState.notifications,
    };
  } catch {
    return initialSeedState;
  }
}

export function useInventoryStore() {
  const [state, setState] = useState<WorkspaceState>(() => readLocalState());
  const stateRef = useRef<WorkspaceState>(state);
  stateRef.current = state;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [sheetsSyncing, setSheetsSyncing] = useState(false);
  const [hasSheetsToken, setHasSheetsToken] = useState<boolean>(() => Boolean(getSheetsAccessToken()));
  const [sheetsConfig, setSheetsConfig] = useState<SheetsConfig | null>(() => readSheetsPref());
  const [cloudSeedNeeded, setCloudSeedNeeded] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [state]);

  useEffect(() => {
    try {
      if (sheetsConfig) {
        window.localStorage.setItem(SHEETS_PREF_KEY, JSON.stringify(sheetsConfig));
      } else {
        window.localStorage.removeItem(SHEETS_PREF_KEY);
      }
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [sheetsConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        clearSheetsAccessToken();
        setHasSheetsToken(false);
      } else {
        setHasSheetsToken(Boolean(getSheetsAccessToken()));
      }
      if (nextUser && nextUser.emailVerified) {
        const wsId = resolveWorkspaceId(nextUser);
        setSyncing(true);
        try {
          const cloudState = await loadWorkspaceFromFirestore(wsId);
          if (cloudState) {
            setState(cloudState);
            setCloudSeedNeeded(false);
          } else {
            setCloudSeedNeeded(true);
          }
        } catch (err) {
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal memuat data cloud.'),
          });
        } finally {
          setSyncing(false);
        }
      } else {
        setCloudSeedNeeded(false);
      }
    });
    return unsub;
  }, []);

  const clearFeedback = useCallback(() => setFeedback(null), []);

  const activeCloudContext =
    authReady && user && user.emailVerified
      ? { workspaceId: resolveWorkspaceId(user), uid: user.uid }
      : null;

  const operatorName = user?.displayName || 'Khoirul Fajri';

  const loginGoogle = useCallback(async () => {
    try {
      const { accessToken } = await signInWithGoogle();
      setHasSheetsToken(Boolean(accessToken));
      setFeedback({
        type: 'success',
        text: accessToken
          ? 'Berhasil masuk dengan akun Google & izin Google Sheets aktif.'
          : 'Berhasil masuk dengan akun Google.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatReadableError(err, 'Login Google dibatalkan atau gagal.'),
      });
    }
  }, []);

  const logoutGoogle = useCallback(async () => {
    try {
      await signOutUser();
      setHasSheetsToken(false);
      setCloudSeedNeeded(false);
      setFeedback({ type: 'success', text: 'Keluar dari sesi Google. Beralih ke penyimpanan lokal.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatReadableError(err, 'Gagal keluar dari sesi Google.'),
      });
    }
  }, []);

  const seedCloudFromCurrent = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    setSyncing(true);
    try {
      await seedWorkspaceToFirestore(resolveWorkspaceId(user), user, stateRef.current);
      setCloudSeedNeeded(false);
      setFeedback({ type: 'success', text: 'Data inventaris SDN Tangerang 6 berhasil disinkronkan ke Cloud.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatReadableError(err, 'Gagal menyimpan data awal ke Firestore.'),
      });
    } finally {
      setSyncing(false);
    }
  }, [user]);

  const addItem = useCallback(
    async (itemInput: Omit<InventoryItem, 'id' | 'lastUpdated'>) => {
      const cleanSku = itemInput.sku.trim();
      const duplicate = stateRef.current.items.some(
        (it) => it.sku.trim().toLowerCase() === cleanSku.toLowerCase(),
      );
      if (duplicate) {
        setFeedback({
          type: 'error',
          text: `SKU "${cleanSku}" sudah terdaftar di gudang. Gunakan kode SKU lain atau edit barang yang ada.`,
        });
        return null;
      }

      const id = sanitizeId(`item-${cleanSku}-${Date.now()}`);
      const newItem: InventoryItem = {
        ...itemInput,
        sku: cleanSku,
        id,
        lastUpdated: getTodayIsoDate(),
      };
      const snapshot = stateRef.current;
      setState((prev) => ({ ...prev, items: [newItem, ...prev.items] }));

      if (activeCloudContext) {
        try {
          await saveItemToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, newItem, true);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menyimpan barang baru ke Firestore. Perubahan dibatalkan.'),
          });
          return null;
        }
      }

      setFeedback({ type: 'success', text: `Barang "${newItem.name}" ditambahkan ke gudang.` });
      return newItem;
    },
    [activeCloudContext],
  );

  const updateItem = useCallback(
    async (updated: InventoryItem) => {
      const next: InventoryItem = { ...updated, lastUpdated: getTodayIsoDate() };
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === next.id ? next : it)),
      }));

      if (activeCloudContext) {
        try {
          await saveItemToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, next, false);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal memperbarui barang ke Firestore. Perubahan dibatalkan.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: `Data barang "${next.name}" diperbarui.` });
      return true;
    },
    [activeCloudContext],
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        items: prev.items.filter((it) => it.id !== itemId),
      }));

      if (activeCloudContext) {
        try {
          await deleteItemFromFirestore(activeCloudContext.workspaceId, itemId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus barang dari Firestore. Perubahan dibatalkan.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Barang dihapus dari daftar gudang.' });
      return true;
    },
    [activeCloudContext],
  );

  const recordTransaction = useCallback(
    async (input: Omit<TransactionInput, 'id'> & { generateBast?: boolean }) => {
      const id = sanitizeId(`tx-${input.type}-${Date.now()}`);
      const snapshot = stateRef.current;
      const result = applyStockTransaction(snapshot.items, { ...input, id });
      if (!result.ok) {
        setFeedback({ type: 'error', text: result.error });
        return result;
      }

      const bastDoc: SchoolDocument | null = input.generateBast
        ? {
            id: sanitizeId(`doc-${id}`),
            ...buildDocumentFromTransaction(result.transaction, operatorName),
          }
        : null;

      const updatedItemsList = snapshot.items.map((it) =>
        it.id === result.updatedItem.id ? result.updatedItem : it,
      );

      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === result.updatedItem.id ? result.updatedItem : it)),
        transactions: [result.transaction, ...prev.transactions],
        documents: bastDoc ? [bastDoc, ...prev.documents] : prev.documents,
        notifications: result.generatedNotification
          ? [result.generatedNotification, ...prev.notifications]
          : prev.notifications,
      }));

      if (activeCloudContext) {
        try {
          await saveTransactionToFirestore(
            activeCloudContext.workspaceId,
            activeCloudContext.uid,
            result.transaction,
            result.updatedItem,
            result.generatedNotification,
            bastDoc,
          );
        } catch (err) {
          setState(snapshot);
          const message = formatReadableError(
            err,
            'Gagal menyimpan transaksi ke Firestore. Perubahan dibatalkan.',
          );
          setFeedback({ type: 'error', text: message });
          return { ok: false as const, error: message };
        }
      }

      let sheetsNote = '';
      const token = getSheetsAccessToken();
      if (sheetsConfig?.autoAppendTransactions && token && sheetsConfig.spreadsheetId) {
        try {
          await appendTransactionToSpreadsheet(
            token,
            sheetsConfig.spreadsheetId,
            result.transaction,
            updatedItemsList,
            operatorName,
          );
          sheetsNote = ' & tercatat di Google Sheets';
        } catch (err) {
          if (err instanceof SheetsAuthExpiredError) {
            clearSheetsAccessToken();
            setHasSheetsToken(false);
            sheetsNote = ' (izin Google Sheets berakhir, sinkron manual setelah masuk ulang)';
          } else {
            sheetsNote = ' (gagal auto-append Google Sheets, silakan sinkron manual)';
          }
        }
      }

      setFeedback({
        type: 'success',
        text: `Transaksi ${input.type === 'masuk' ? 'Barang Masuk' : 'Barang Keluar'} (${result.transaction.qty} ${result.transaction.unit}) berhasil dicatat${bastDoc ? ' & BAST diarsipkan' : ''}${sheetsNote}.`,
      });
      return result;
    },
    [activeCloudContext, operatorName, sheetsConfig],
  );

  const recordOpname = useCallback(
    async (params: {
      itemId: string;
      physicalQty: number;
      auditor: string;
      date: string;
      adjustStock: boolean;
      notes?: string;
    }) => {
      const snapshot = stateRef.current;
      const item = snapshot.items.find((it) => it.id === params.itemId);
      if (!item) {
        const error = 'Barang tidak ditemukan.';
        setFeedback({ type: 'error', text: error });
        return { ok: false as const, error };
      }
      if (!Number.isFinite(params.physicalQty) || params.physicalQty < 0) {
        const error = 'Jumlah fisik tidak boleh negatif.';
        setFeedback({ type: 'error', text: error });
        return { ok: false as const, error };
      }

      const id = sanitizeId(`op-${Date.now()}`);
      const { opname, updatedItem } = computeOpnameRecord({
        id,
        item,
        physicalQty: params.physicalQty,
        auditor: params.auditor || operatorName,
        date: params.date,
        adjustStock: params.adjustStock,
        notes: params.notes,
      });

      setState((prev) => ({
        ...prev,
        items: updatedItem
          ? prev.items.map((it) => (it.id === updatedItem.id ? updatedItem : it))
          : prev.items,
        opnames: [opname, ...prev.opnames],
      }));

      if (activeCloudContext) {
        try {
          await saveOpnameToFirestore(
            activeCloudContext.workspaceId,
            activeCloudContext.uid,
            opname,
            updatedItem,
          );
        } catch (err) {
          setState(snapshot);
          const error = formatReadableError(
            err,
            'Gagal menyimpan hasil Stock Opname ke Firestore. Perubahan dibatalkan.',
          );
          setFeedback({ type: 'error', text: error });
          return { ok: false as const, error };
        }
      }

      setFeedback({
        type: 'success',
        text: `Stock Opname "${item.name}" dicatat (selisih ${opname.variance}).`,
      });
      return { ok: true as const, opname };
    },
    [activeCloudContext, operatorName],
  );

  const saveAsset = useCallback(
    async (assetInput: Omit<FixedAsset, 'id'> & { id?: string }) => {
      const isNew = !assetInput.id;
      const asset: FixedAsset = {
        ...assetInput,
        id: assetInput.id ?? sanitizeId(`aset-${Date.now()}`),
      };
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        assets: isNew ? [asset, ...prev.assets] : prev.assets.map((a) => (a.id === asset.id ? asset : a)),
      }));

      if (activeCloudContext) {
        try {
          await saveAssetToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, asset, isNew);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menyimpan aset KIB ke Firestore. Perubahan dibatalkan.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: `Aset "${asset.name}" berhasil disimpan.` });
      return true;
    },
    [activeCloudContext],
  );

  const deleteAsset = useCallback(
    async (assetId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        assets: prev.assets.filter((a) => a.id !== assetId),
      }));

      if (activeCloudContext) {
        try {
          await deleteSubdocFromFirestore(activeCloudContext.workspaceId, 'assets', assetId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus aset dari Firestore. Perubahan dibatalkan.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Aset berhasil dihapus dari daftar KIB.' });
      return true;
    },
    [activeCloudContext],
  );

  const createProcurement = useCallback(
    async (procInput: Omit<ProcurementRequest, 'id' | 'status'>) => {
      const proc: ProcurementRequest = {
        ...procInput,
        id: sanitizeId(`proc-${Date.now()}`),
        status: 'menunggu',
      };
      const snapshot = stateRef.current;
      setState((prev) => ({ ...prev, procurements: [proc, ...prev.procurements] }));

      if (activeCloudContext) {
        try {
          await saveProcurementToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, proc, true);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menyimpan usulan pengadaan ke Firestore.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: `Usulan pengadaan "${proc.title}" diajukan.` });
      return true;
    },
    [activeCloudContext],
  );

  const updateProcurementStatus = useCallback(
    async (procId: string, nextStatus: ProcurementStatus, receiveIntoStock = false) => {
      const snapshot = stateRef.current;
      const existing = snapshot.procurements.find((p) => p.id === procId);
      if (!existing || existing.status === nextStatus) return;

      const updated: ProcurementRequest = { ...existing, status: nextStatus };

      let txUpdate: {
        updatedItem: InventoryItem;
        isNewItem: boolean;
        transaction: WorkspaceState['transactions'][number];
      } | null = null;

      if (nextStatus === 'selesai' && receiveIntoStock) {
        const matched = matchProcurementTargetItem(snapshot.items, existing);
        const today = getTodayIsoDate();
        if (matched) {
          const nextItem: InventoryItem = {
            ...matched,
            stock: matched.stock + existing.qty,
            lastUpdated: today,
          };
          txUpdate = {
            updatedItem: nextItem,
            isNewItem: false,
            transaction: {
              id: sanitizeId(`tx-proc-${procId}-${Date.now()}`),
              type: 'masuk',
              itemId: matched.id,
              itemName: matched.name,
              sku: matched.sku,
              qty: existing.qty,
              unit: matched.unit,
              date: today,
              counterparty: `Pengadaan (${existing.fundingSource})`,
              referenceNo: `PENGADAAN/${procId.toUpperCase()}`.slice(0, 60),
              notes: existing.title,
            },
          };
        } else {
          const newItemId = sanitizeId(`item-proc-${Date.now()}`);
          const sku = `PRC-${String(snapshot.items.length + 1).padStart(3, '0')}`;
          const unitPrice = existing.qty > 0 ? Math.round(existing.estimatedCost / existing.qty) : 0;
          const newItem: InventoryItem = {
            id: newItemId,
            sku,
            name: existing.itemName,
            category: 'persediaan',
            unit: existing.unit,
            stock: existing.qty,
            minStock: Math.max(1, Math.floor(existing.qty / 3)),
            location: 'Gudang Utama',
            unitPrice,
            lastUpdated: today,
          };
          txUpdate = {
            updatedItem: newItem,
            isNewItem: true,
            transaction: {
              id: sanitizeId(`tx-proc-${procId}-${Date.now()}`),
              type: 'masuk',
              itemId: newItem.id,
              itemName: newItem.name,
              sku: newItem.sku,
              qty: existing.qty,
              unit: newItem.unit,
              date: today,
              counterparty: `Pengadaan (${existing.fundingSource})`,
              referenceNo: `PENGADAAN/${procId.toUpperCase()}`.slice(0, 60),
              notes: existing.title,
            },
          };
        }
      }

      setState((prev) => ({
        ...prev,
        procurements: prev.procurements.map((p) => (p.id === procId ? updated : p)),
        items: txUpdate
          ? txUpdate.isNewItem
            ? [txUpdate.updatedItem, ...prev.items]
            : prev.items.map((it) => (it.id === txUpdate!.updatedItem.id ? txUpdate!.updatedItem : it))
          : prev.items,
        transactions: txUpdate ? [txUpdate.transaction, ...prev.transactions] : prev.transactions,
      }));

      if (activeCloudContext) {
        try {
          await completeProcurementToFirestore(
            activeCloudContext.workspaceId,
            activeCloudContext.uid,
            updated,
            txUpdate,
          );
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal memperbarui status pengadaan di Firestore.'),
          });
          return;
        }
      }

      setFeedback({
        type: 'success',
        text: txUpdate
          ? `Pengadaan selesai & stok "${txUpdate.updatedItem.name}" bertambah +${existing.qty} ${txUpdate.updatedItem.unit}.`
          : `Status pengadaan diperbarui menjadi "${nextStatus}".`,
      });
    },
    [activeCloudContext],
  );

  const deleteProcurement = useCallback(
    async (procId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        procurements: prev.procurements.filter((p) => p.id !== procId),
      }));

      if (activeCloudContext) {
        try {
          await deleteSubdocFromFirestore(activeCloudContext.workspaceId, 'procurements', procId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus usulan pengadaan dari Firestore.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Usulan pengadaan dihapus.' });
      return true;
    },
    [activeCloudContext],
  );

  const saveTemplate = useCallback(
    async (tplInput: Omit<FormTemplate, 'id' | 'updatedDate'> & { id?: string }) => {
      const isNew = !tplInput.id;
      const tpl: FormTemplate = {
        ...tplInput,
        id: tplInput.id ?? sanitizeId(`tpl-${Date.now()}`),
        updatedDate: getTodayIsoDate(),
      };
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        templates: isNew ? [tpl, ...prev.templates] : prev.templates.map((t) => (t.id === tpl.id ? tpl : t)),
      }));

      if (activeCloudContext) {
        try {
          await saveTemplateToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, tpl, isNew);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menyimpan template ke Firestore. Perubahan dibatalkan.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: `Template/Draft "${tpl.title}" disimpan.` });
      return true;
    },
    [activeCloudContext],
  );

  const deleteTemplate = useCallback(
    async (tplId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== tplId),
      }));

      if (activeCloudContext) {
        try {
          await deleteSubdocFromFirestore(activeCloudContext.workspaceId, 'templates', tplId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus template dari Firestore.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Template/Draft dihapus.' });
      return true;
    },
    [activeCloudContext],
  );

  const createDocument = useCallback(
    async (docInput: Omit<SchoolDocument, 'id'>) => {
      const schoolDoc: SchoolDocument = {
        ...docInput,
        id: sanitizeId(`doc-${Date.now()}`),
      };
      const snapshot = stateRef.current;
      setState((prev) => ({ ...prev, documents: [schoolDoc, ...prev.documents] }));

      if (activeCloudContext) {
        try {
          await saveDocumentToFirestore(activeCloudContext.workspaceId, activeCloudContext.uid, schoolDoc);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal mengarsipkan dokumen ke Firestore.'),
          });
          return null;
        }
      }

      setFeedback({ type: 'success', text: `Dokumen "${schoolDoc.docNo}" diarsipkan.` });
      return schoolDoc;
    },
    [activeCloudContext],
  );

  const deleteDocument = useCallback(
    async (docId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== docId),
      }));

      if (activeCloudContext) {
        try {
          await deleteSubdocFromFirestore(activeCloudContext.workspaceId, 'documents', docId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus dokumen dari Firestore.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Dokumen dihapus dari arsip.' });
      return true;
    },
    [activeCloudContext],
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
      }));

      if (activeCloudContext) {
        try {
          await markNotificationReadInFirestore(activeCloudContext.workspaceId, notifId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal memperbarui status notifikasi di Firestore.'),
          });
        }
      }
    },
    [activeCloudContext],
  );

  const markAllNotificationsRead = useCallback(async () => {
    const snapshot = stateRef.current;
    const unreadIds = snapshot.notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));

    if (activeCloudContext) {
      try {
        await Promise.all(
          unreadIds.map((id) => markNotificationReadInFirestore(activeCloudContext.workspaceId, id)),
        );
      } catch (err) {
        setState(snapshot);
        setFeedback({
          type: 'error',
          text: formatReadableError(err, 'Gagal menandai semua notifikasi di Firestore.'),
        });
      }
    }
  }, [activeCloudContext]);

  const deleteNotification = useCallback(
    async (notifId: string) => {
      const snapshot = stateRef.current;
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== notifId),
      }));

      if (activeCloudContext) {
        try {
          await deleteSubdocFromFirestore(activeCloudContext.workspaceId, 'notifications', notifId);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menghapus notifikasi dari Firestore.'),
          });
          return false;
        }
      }

      setFeedback({ type: 'success', text: 'Notifikasi dihapus.' });
      return true;
    },
    [activeCloudContext],
  );

  const restoreFromBackup = useCallback(
    async (raw: unknown) => {
      const validated = validateWorkspaceBackup(raw);
      if (!validated) {
        setFeedback({ type: 'error', text: 'Format berkas cadangan JSON tidak valid.' });
        return false;
      }

      const snapshot = stateRef.current;
      setState(validated);

      if (activeCloudContext && user) {
        setSyncing(true);
        try {
          await syncFullWorkspaceToFirestore(activeCloudContext.workspaceId, user, validated);
          setCloudSeedNeeded(false);
        } catch (err) {
          setState(snapshot);
          setFeedback({
            type: 'error',
            text: formatReadableError(err, 'Gagal menyinkronkan data pemulihan JSON ke Cloud.'),
          });
          setSyncing(false);
          return false;
        }
        setSyncing(false);
      }

      setFeedback({
        type: 'success',
        text: activeCloudContext
          ? 'Data inventaris berhasil dipulihkan & disinkronkan ke Cloud.'
          : 'Data inventaris berhasil dipulihkan dari berkas cadangan.',
      });
      return true;
    },
    [activeCloudContext, user],
  );

  const resetLocalDemoData = useCallback(async () => {
    const snapshot = stateRef.current;
    setState(initialSeedState);

    if (activeCloudContext && user) {
      setSyncing(true);
      try {
        await syncFullWorkspaceToFirestore(activeCloudContext.workspaceId, user, initialSeedState);
        setCloudSeedNeeded(false);
      } catch (err) {
        setState(snapshot);
        setFeedback({
          type: 'error',
          text: formatReadableError(err, 'Gagal mereset data Cloud ke kondisi awal.'),
        });
        setSyncing(false);
        return false;
      }
      setSyncing(false);
    }

    setFeedback({
      type: 'success',
      text: activeCloudContext
        ? 'Data lokal dan Cloud dikembalikan ke kondisi awal.'
        : 'Data simulasi lokal dikembalikan ke kondisi awal.',
    });
    return true;
  }, [activeCloudContext, user]);

  const handleSheetsError = useCallback((err: unknown) => {
    if (err instanceof SheetsAuthExpiredError) {
      clearSheetsAccessToken();
      setHasSheetsToken(false);
    }
    setFeedback({
      type: 'error',
      text: formatReadableError(err, 'Gagal mengakses Google Sheets.'),
    });
  }, []);

  const createAndConnectSpreadsheet = useCallback(
    async (title?: unknown) => {
      const resolvedTitle =
        typeof title === 'string' && title.trim()
          ? title.trim()
          : 'Bendahara Barang SDN Tangerang 6';
      const token = getSheetsAccessToken();
      if (!token) {
        setFeedback({
          type: 'error',
          text: 'Silakan masuk Google terlebih dahulu untuk menghubungkan Google Sheets.',
        });
        return null;
      }
      setSheetsSyncing(true);
      try {
        const created = await createSchoolSpreadsheet(token, resolvedTitle);
        // Save connection immediately so any push retry doesn't orphan/duplicate spreadsheets in Drive.
        const initialConfig: SheetsConfig = {
          spreadsheetId: created.spreadsheetId,
          spreadsheetUrl: created.spreadsheetUrl,
          spreadsheetTitle: created.title,
          autoAppendTransactions: true,
        };
        setSheetsConfig(initialConfig);

        const { syncedAt } = await pushWorkspaceToSpreadsheet(
          token,
          created.spreadsheetId,
          stateRef.current,
          operatorName,
        );
        const nextConfig: SheetsConfig = {
          ...initialConfig,
          lastSyncedAt: syncedAt,
        };
        setSheetsConfig(nextConfig);
        setFeedback({
          type: 'success',
          text: `Spreadsheet "${created.title}" berhasil dibuat dan seluruh data tercatat.`,
        });
        return nextConfig;
      } catch (err) {
        handleSheetsError(err);
        return null;
      } finally {
        setSheetsSyncing(false);
      }
    },
    [handleSheetsError, operatorName],
  );

  const connectExistingSpreadsheet = useCallback(
    async (urlOrId: string) => {
      const token = getSheetsAccessToken();
      if (!token) {
        setFeedback({
          type: 'error',
          text: 'Silakan masuk Google terlebih dahulu untuk mengakses Google Sheets.',
        });
        return null;
      }
      const id = extractSpreadsheetId(urlOrId);
      if (!id) {
        setFeedback({ type: 'error', text: 'URL atau ID Spreadsheet Google tidak valid.' });
        return null;
      }
      setSheetsSyncing(true);
      try {
        const summary = await readSpreadsheetMetadata(token, id);
        const nextConfig: SheetsConfig = {
          spreadsheetId: summary.spreadsheetId,
          spreadsheetUrl: summary.spreadsheetUrl,
          spreadsheetTitle: summary.title,
          lastSyncedAt: sheetsConfig?.lastSyncedAt,
          autoAppendTransactions: sheetsConfig?.autoAppendTransactions ?? true,
        };
        setSheetsConfig(nextConfig);
        setFeedback({
          type: 'success',
          text: `Terhubung ke Google Sheets "${summary.title}".`,
        });
        return nextConfig;
      } catch (err) {
        handleSheetsError(err);
        return null;
      } finally {
        setSheetsSyncing(false);
      }
    },
    [handleSheetsError, sheetsConfig?.autoAppendTransactions, sheetsConfig?.lastSyncedAt],
  );

  const pushAllToSpreadsheet = useCallback(async () => {
    const token = getSheetsAccessToken();
    if (!token || !sheetsConfig?.spreadsheetId) {
      setFeedback({ type: 'error', text: 'Hubungkan akun Google dan Spreadsheet target terlebih dahulu.' });
      return false;
    }
    setSheetsSyncing(true);
    try {
      const { syncedAt, summary } = await pushWorkspaceToSpreadsheet(
        token,
        sheetsConfig.spreadsheetId,
        stateRef.current,
        operatorName,
      );
      setSheetsConfig((prev) =>
        prev
          ? {
              ...prev,
              spreadsheetTitle: summary.title,
              spreadsheetUrl: summary.spreadsheetUrl,
              lastSyncedAt: syncedAt,
            }
          : prev,
      );
      setFeedback({
        type: 'success',
        text: `Seluruh data berhasil dicatat ke Google Sheets "${summary.title}".`,
      });
      return true;
    } catch (err) {
      handleSheetsError(err);
      return false;
    } finally {
      setSheetsSyncing(false);
    }
  }, [handleSheetsError, operatorName, sheetsConfig]);

  const pullAllFromSpreadsheet = useCallback(async () => {
    const token = getSheetsAccessToken();
    if (!token || !sheetsConfig?.spreadsheetId) {
      setFeedback({ type: 'error', text: 'Hubungkan akun Google dan Spreadsheet sumber terlebih dahulu.' });
      return false;
    }
    setSheetsSyncing(true);
    const snapshot = stateRef.current;
    try {
      const { state: sheetState, summary } = await pullWorkspaceFromSpreadsheet(
        token,
        sheetsConfig.spreadsheetId,
      );
      setState(sheetState);

      if (activeCloudContext && user) {
        await syncFullWorkspaceToFirestore(activeCloudContext.workspaceId, user, sheetState);
        setCloudSeedNeeded(false);
      }

      setSheetsConfig((prev) =>
        prev
          ? {
              ...prev,
              spreadsheetTitle: summary.title,
              spreadsheetUrl: summary.spreadsheetUrl,
              lastSyncedAt: new Date().toISOString(),
            }
          : prev,
      );
      setFeedback({
        type: 'success',
        text: `Berhasil mengambil ${sheetState.items.length} barang & ${sheetState.transactions.length} transaksi dari "${summary.title}"${activeCloudContext ? ' dan menyinkronkannya ke Cloud' : ''}.`,
      });
      return true;
    } catch (err) {
      setState(snapshot);
      handleSheetsError(err);
      return false;
    } finally {
      setSheetsSyncing(false);
    }
  }, [activeCloudContext, handleSheetsError, sheetsConfig, user]);

  const disconnectSpreadsheet = useCallback(() => {
    setSheetsConfig(null);
    setFeedback({ type: 'success', text: 'Tautan Google Sheets dilepaskan dari browser ini.' });
  }, []);

  const setAutoAppendSheets = useCallback((enabled: boolean) => {
    setSheetsConfig((prev) => (prev ? { ...prev, autoAppendTransactions: enabled } : prev));
  }, []);

  return {
    state,
    user,
    authReady,
    syncing,
    sheetsSyncing,
    hasSheetsToken,
    sheetsConfig,
    cloudSeedNeeded,
    feedback,
    clearFeedback,
    loginGoogle,
    logoutGoogle,
    seedCloudFromCurrent,
    addItem,
    updateItem,
    deleteItem,
    recordTransaction,
    recordOpname,
    saveAsset,
    deleteAsset,
    createProcurement,
    updateProcurementStatus,
    deleteProcurement,
    saveTemplate,
    deleteTemplate,
    createDocument,
    deleteDocument,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    restoreFromBackup,
    resetLocalDemoData,
    createAndConnectSpreadsheet,
    connectExistingSpreadsheet,
    pushAllToSpreadsheet,
    pullAllFromSpreadsheet,
    disconnectSpreadsheet,
    setAutoAppendSheets,
  };
}
