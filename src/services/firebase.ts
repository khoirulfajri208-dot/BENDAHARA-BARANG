import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AppNotification,
  FixedAsset,
  FormTemplate,
  InventoryItem,
  ProcurementRequest,
  SchoolDocument,
  StockOpname,
  StockTransaction,
  WorkspaceState,
} from '../types/inventory';

export const WORKSPACE_SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

const app = initializeApp(firebaseConfig);
const databaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-0d9c6de8-59b0-4736-9884-f14769834e7f';
export const db = getFirestore(app, databaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => googleProvider.addScope(scope));
googleProvider.setCustomParameters({ prompt: 'select_account' });

let cachedSheetsAccessToken: string | null = null;

export function getSheetsAccessToken(): string | null {
  return cachedSheetsAccessToken;
}

export function clearSheetsAccessToken(): void {
  cachedSheetsAccessToken = null;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export const ADMIN_EMAIL = 'khoirul.fajri208@admin.sd.belajar.id';

export function resolveWorkspaceId(user: User): string {
  if (user.email === ADMIN_EMAIL && user.emailVerified) {
    return 'sdn-tangerang-6';
  }
  return user.uid;
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string | null }> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedSheetsAccessToken = credential?.accessToken ?? null;
  return { user: result.user, accessToken: cachedSheetsAccessToken };
}

export async function signOutUser(): Promise<void> {
  cachedSheetsAccessToken = null;
  await signOut(auth);
}

function sortByRecentDate<T extends Record<string, unknown>>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const aKey = String(a.date ?? a.lastUpdated ?? a.updatedDate ?? '');
    const bKey = String(b.date ?? b.lastUpdated ?? b.updatedDate ?? '');
    return bKey.localeCompare(aKey);
  });
}

async function fetchSubcollection<T extends Record<string, unknown>>(
  workspaceId: string,
  sub: string,
): Promise<T[]> {
  const path = `workspaces/${workspaceId}/${sub}`;
  try {
    const q = query(collection(db, 'workspaces', workspaceId, sub), limit(500));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
    return sortByRecentDate(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadWorkspaceFromFirestore(workspaceId: string): Promise<WorkspaceState | null> {
  const wsPath = `workspaces/${workspaceId}`;
  try {
    const items = await fetchSubcollection<InventoryItem & Record<string, unknown>>(workspaceId, 'items');
    if (items.length === 0) {
      return null;
    }
    const [transactions, opnames, assets, procurements, templates, documents, notifications] =
      await Promise.all([
        fetchSubcollection<StockTransaction & Record<string, unknown>>(workspaceId, 'transactions'),
        fetchSubcollection<StockOpname & Record<string, unknown>>(workspaceId, 'opnames'),
        fetchSubcollection<FixedAsset & Record<string, unknown>>(workspaceId, 'assets'),
        fetchSubcollection<ProcurementRequest & Record<string, unknown>>(workspaceId, 'procurements'),
        fetchSubcollection<FormTemplate & Record<string, unknown>>(workspaceId, 'templates'),
        fetchSubcollection<SchoolDocument & Record<string, unknown>>(workspaceId, 'documents'),
        fetchSubcollection<AppNotification & Record<string, unknown>>(workspaceId, 'notifications'),
      ]);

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
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('{')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, wsPath);
  }
}

async function runChunkedBatchOps(ops: Array<(batch: WriteBatch) => void>): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    for (const op of chunk) {
      op(batch);
    }
    await batch.commit();
  }
}

async function writeWorkspaceCollections(
  workspaceId: string,
  user: User,
  state: WorkspaceState,
): Promise<void> {
  const uid = user.uid;
  const wsRef = doc(db, 'workspaces', workspaceId);
  const wsSnap = await getDoc(wsRef);
  const wsPayload = {
    schoolName: 'SDN TANGERANG 6',
    operatorName: (user.displayName || 'KHOIRUL FAJRI').slice(0, 120),
    seeded: true,
    updatedAt: serverTimestamp(),
  };

  if (wsSnap.exists()) {
    await updateDoc(wsRef, wsPayload);
  } else {
    await setDoc(wsRef, {
      ownerId: uid,
      ...wsPayload,
    });
  }

  // Commit items and independent collections first so transactions/opnames pass exists(itemId) rule.
  const baseOps: Array<(batch: WriteBatch) => void> = [];

  for (const item of state.items) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'items', item.id), {
        ownerId: uid,
        sku: item.sku.slice(0, 40),
        name: item.name.slice(0, 160),
        category: item.category,
        unit: item.unit.slice(0, 40),
        stock: item.stock,
        minStock: item.minStock,
        location: item.location.slice(0, 80),
        unitPrice: item.unitPrice,
        lastUpdated: item.lastUpdated.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const asset of state.assets) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'assets', asset.id), {
        ownerId: uid,
        code: asset.code.slice(0, 60),
        name: asset.name.slice(0, 160),
        kibType: asset.kibType,
        room: asset.room.slice(0, 100),
        condition: asset.condition,
        year: asset.year,
        value: asset.value,
        custodian: asset.custodian.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const proc of state.procurements) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'procurements', proc.id), {
        ownerId: uid,
        title: proc.title.slice(0, 160),
        itemName: proc.itemName.slice(0, 160),
        qty: proc.qty,
        unit: proc.unit.slice(0, 40),
        estimatedCost: proc.estimatedCost,
        fundingSource: proc.fundingSource,
        requester: proc.requester.slice(0, 120),
        dueDate: proc.dueDate.slice(0, 30),
        status: 'menunggu',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const tpl of state.templates) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'templates', tpl.id), {
        ownerId: uid,
        title: tpl.title.slice(0, 160),
        category: tpl.category,
        status: tpl.status,
        content: tpl.content.slice(0, 4000),
        updatedDate: tpl.updatedDate.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  for (const d of state.documents) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'documents', d.id), {
        ownerId: uid,
        docNo: d.docNo.slice(0, 60),
        title: d.title.slice(0, 160),
        docType: d.docType,
        date: d.date.slice(0, 30),
        signatory: d.signatory.slice(0, 120),
        summary: d.summary.slice(0, 1000),
        createdAt: serverTimestamp(),
      }),
    );
  }

  for (const n of state.notifications) {
    baseOps.push((batch) =>
      batch.set(doc(db, 'workspaces', workspaceId, 'notifications', n.id), {
        ownerId: uid,
        title: n.title.slice(0, 160),
        message: n.message.slice(0, 400),
        severity: n.severity,
        date: n.date.slice(0, 30),
        read: n.read,
        createdAt: serverTimestamp(),
      }),
    );
  }

  await runChunkedBatchOps(baseOps);

  const validItemIds = new Set(state.items.map((item) => item.id));
  const fallbackItemId = state.items[0]?.id;
  const dependentOps: Array<(batch: WriteBatch) => void> = [];

  if (fallbackItemId) {
    for (const tx of state.transactions) {
      const resolvedItemId = validItemIds.has(tx.itemId) ? tx.itemId : fallbackItemId;
      dependentOps.push((batch) =>
        batch.set(doc(db, 'workspaces', workspaceId, 'transactions', tx.id), {
          ownerId: uid,
          type: tx.type,
          itemId: resolvedItemId,
          itemName: tx.itemName.slice(0, 160),
          sku: tx.sku.slice(0, 40),
          qty: tx.qty,
          unit: tx.unit.slice(0, 40),
          date: tx.date.slice(0, 30),
          counterparty: tx.counterparty.slice(0, 120),
          referenceNo: tx.referenceNo.slice(0, 60),
          ...(tx.notes ? { notes: tx.notes.slice(0, 300) } : {}),
          createdAt: serverTimestamp(),
        }),
      );
    }

    for (const op of state.opnames) {
      const resolvedItemId = validItemIds.has(op.itemId) ? op.itemId : fallbackItemId;
      dependentOps.push((batch) =>
        batch.set(doc(db, 'workspaces', workspaceId, 'opnames', op.id), {
          ownerId: uid,
          itemId: resolvedItemId,
          itemName: op.itemName.slice(0, 160),
          systemQty: op.systemQty,
          physicalQty: op.physicalQty,
          variance: op.variance,
          auditor: op.auditor.slice(0, 120),
          date: op.date.slice(0, 30),
          status: op.status,
          ...(op.notes ? { notes: op.notes.slice(0, 300) } : {}),
          createdAt: serverTimestamp(),
        }),
      );
    }
  }

  for (const proc of state.procurements) {
    if (proc.status !== 'menunggu') {
      dependentOps.push((batch) =>
        batch.update(doc(db, 'workspaces', workspaceId, 'procurements', proc.id), {
          status: proc.status,
          updatedAt: serverTimestamp(),
        }),
      );
    }
  }

  await runChunkedBatchOps(dependentOps);
}

export async function seedWorkspaceToFirestore(
  workspaceId: string,
  user: User,
  state: WorkspaceState,
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  try {
    await writeWorkspaceCollections(workspaceId, user, state);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}

export async function syncFullWorkspaceToFirestore(
  workspaceId: string,
  user: User,
  state: WorkspaceState,
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  try {
    const subcollections = [
      'transactions',
      'opnames',
      'documents',
      'notifications',
      'procurements',
      'templates',
      'assets',
      'items',
    ] as const;

    const deleteOps: Array<(batch: WriteBatch) => void> = [];
    const snaps = await Promise.all(
      subcollections.map((sub) => getDocs(query(collection(db, 'workspaces', workspaceId, sub), limit(500)))),
    );
    snaps.forEach((snap, idx) => {
      const sub = subcollections[idx];
      snap.docs.forEach((docSnap) => {
        deleteOps.push((batch) => batch.delete(doc(db, 'workspaces', workspaceId, sub, docSnap.id)));
      });
    });

    await runChunkedBatchOps(deleteOps);
    await writeWorkspaceCollections(workspaceId, user, state);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}

export async function saveItemToFirestore(
  workspaceId: string,
  uid: string,
  item: InventoryItem,
  isNew: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/items/${item.id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'items', item.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        sku: item.sku.slice(0, 40),
        name: item.name.slice(0, 160),
        category: item.category,
        unit: item.unit.slice(0, 40),
        stock: item.stock,
        minStock: item.minStock,
        location: item.location.slice(0, 80),
        unitPrice: item.unitPrice,
        lastUpdated: item.lastUpdated.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: item.name.slice(0, 160),
        category: item.category,
        unit: item.unit.slice(0, 40),
        stock: item.stock,
        minStock: item.minStock,
        location: item.location.slice(0, 80),
        unitPrice: item.unitPrice,
        lastUpdated: item.lastUpdated.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteItemFromFirestore(workspaceId: string, itemId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTransactionToFirestore(
  workspaceId: string,
  uid: string,
  tx: StockTransaction,
  updatedItem: InventoryItem,
  notification: AppNotification | null,
  bastDoc: SchoolDocument | null = null,
): Promise<void> {
  const path = `workspaces/${workspaceId}/transactions/${tx.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', workspaceId, 'items', updatedItem.id), {
      stock: updatedItem.stock,
      lastUpdated: updatedItem.lastUpdated.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'workspaces', workspaceId, 'transactions', tx.id), {
      ownerId: uid,
      type: tx.type,
      itemId: tx.itemId,
      itemName: tx.itemName.slice(0, 160),
      sku: tx.sku.slice(0, 40),
      qty: tx.qty,
      unit: tx.unit.slice(0, 40),
      date: tx.date.slice(0, 30),
      counterparty: tx.counterparty.slice(0, 120),
      referenceNo: tx.referenceNo.slice(0, 60),
      ...(tx.notes ? { notes: tx.notes.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
    });
    if (notification) {
      batch.set(doc(db, 'workspaces', workspaceId, 'notifications', notification.id), {
        ownerId: uid,
        title: notification.title.slice(0, 160),
        message: notification.message.slice(0, 400),
        severity: notification.severity,
        date: notification.date.slice(0, 30),
        read: notification.read,
        createdAt: serverTimestamp(),
      });
    }
    if (bastDoc) {
      batch.set(doc(db, 'workspaces', workspaceId, 'documents', bastDoc.id), {
        ownerId: uid,
        docNo: bastDoc.docNo.slice(0, 60),
        title: bastDoc.title.slice(0, 160),
        docType: bastDoc.docType,
        date: bastDoc.date.slice(0, 30),
        signatory: bastDoc.signatory.slice(0, 120),
        summary: bastDoc.summary.slice(0, 1000),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOpnameToFirestore(
  workspaceId: string,
  uid: string,
  opname: StockOpname,
  updatedItem: InventoryItem | null,
): Promise<void> {
  const path = `workspaces/${workspaceId}/opnames/${opname.id}`;
  try {
    const batch = writeBatch(db);
    if (updatedItem) {
      batch.update(doc(db, 'workspaces', workspaceId, 'items', updatedItem.id), {
        stock: updatedItem.stock,
        lastUpdated: updatedItem.lastUpdated.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'workspaces', workspaceId, 'opnames', opname.id), {
      ownerId: uid,
      itemId: opname.itemId,
      itemName: opname.itemName.slice(0, 160),
      systemQty: opname.systemQty,
      physicalQty: opname.physicalQty,
      variance: opname.variance,
      auditor: opname.auditor.slice(0, 120),
      date: opname.date.slice(0, 30),
      status: opname.status,
      ...(opname.notes ? { notes: opname.notes.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function completeProcurementToFirestore(
  workspaceId: string,
  uid: string,
  proc: ProcurementRequest,
  txUpdate: {
    updatedItem: InventoryItem;
    isNewItem: boolean;
    transaction: StockTransaction;
  } | null,
): Promise<void> {
  const path = `workspaces/${workspaceId}/procurements/${proc.id}`;
  try {
    // Firestore rule on transactions requires exists(itemId), so newly created items must exist before the tx batch.
    if (txUpdate?.isNewItem) {
      await saveItemToFirestore(workspaceId, uid, txUpdate.updatedItem, true);
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', workspaceId, 'procurements', proc.id), {
      status: proc.status,
      updatedAt: serverTimestamp(),
    });

    if (txUpdate) {
      if (!txUpdate.isNewItem) {
        batch.update(doc(db, 'workspaces', workspaceId, 'items', txUpdate.updatedItem.id), {
          stock: txUpdate.updatedItem.stock,
          lastUpdated: txUpdate.updatedItem.lastUpdated.slice(0, 30),
          updatedAt: serverTimestamp(),
        });
      }
      const tx = txUpdate.transaction;
      batch.set(doc(db, 'workspaces', workspaceId, 'transactions', tx.id), {
        ownerId: uid,
        type: tx.type,
        itemId: tx.itemId,
        itemName: tx.itemName.slice(0, 160),
        sku: tx.sku.slice(0, 40),
        qty: tx.qty,
        unit: tx.unit.slice(0, 40),
        date: tx.date.slice(0, 30),
        counterparty: tx.counterparty.slice(0, 120),
        referenceNo: tx.referenceNo.slice(0, 60),
        ...(tx.notes ? { notes: tx.notes.slice(0, 300) } : {}),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAssetToFirestore(
  workspaceId: string,
  uid: string,
  asset: FixedAsset,
  isNew: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/assets/${asset.id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'assets', asset.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        code: asset.code.slice(0, 60),
        name: asset.name.slice(0, 160),
        kibType: asset.kibType,
        room: asset.room.slice(0, 100),
        condition: asset.condition,
        year: asset.year,
        value: asset.value,
        custodian: asset.custodian.slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        code: asset.code.slice(0, 60),
        name: asset.name.slice(0, 160),
        kibType: asset.kibType,
        room: asset.room.slice(0, 100),
        condition: asset.condition,
        year: asset.year,
        value: asset.value,
        custodian: asset.custodian.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteSubdocFromFirestore(
  workspaceId: string,
  subcollection:
    | 'assets'
    | 'procurements'
    | 'templates'
    | 'documents'
    | 'transactions'
    | 'opnames'
    | 'notifications',
  docId: string,
): Promise<void> {
  const path = `workspaces/${workspaceId}/${subcollection}/${docId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, subcollection, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveProcurementToFirestore(
  workspaceId: string,
  uid: string,
  proc: ProcurementRequest,
  isNew: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/procurements/${proc.id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'procurements', proc.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        title: proc.title.slice(0, 160),
        itemName: proc.itemName.slice(0, 160),
        qty: proc.qty,
        unit: proc.unit.slice(0, 40),
        estimatedCost: proc.estimatedCost,
        fundingSource: proc.fundingSource,
        requester: proc.requester.slice(0, 120),
        dueDate: proc.dueDate.slice(0, 30),
        status: proc.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: proc.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveTemplateToFirestore(
  workspaceId: string,
  uid: string,
  tpl: FormTemplate,
  isNew: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/templates/${tpl.id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'templates', tpl.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        title: tpl.title.slice(0, 160),
        category: tpl.category,
        status: tpl.status,
        content: tpl.content.slice(0, 4000),
        updatedDate: tpl.updatedDate.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: tpl.title.slice(0, 160),
        category: tpl.category,
        status: tpl.status,
        content: tpl.content.slice(0, 4000),
        updatedDate: tpl.updatedDate.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveDocumentToFirestore(
  workspaceId: string,
  uid: string,
  schoolDoc: SchoolDocument,
): Promise<void> {
  const path = `workspaces/${workspaceId}/documents/${schoolDoc.id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'documents', schoolDoc.id), {
      ownerId: uid,
      docNo: schoolDoc.docNo.slice(0, 60),
      title: schoolDoc.title.slice(0, 160),
      docType: schoolDoc.docType,
      date: schoolDoc.date.slice(0, 30),
      signatory: schoolDoc.signatory.slice(0, 120),
      summary: schoolDoc.summary.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationReadInFirestore(
  workspaceId: string,
  notifId: string,
): Promise<void> {
  const path = `workspaces/${workspaceId}/notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'notifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
