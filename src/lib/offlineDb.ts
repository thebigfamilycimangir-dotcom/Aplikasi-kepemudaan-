import type {
  CollectionName,
  EventItem,
  FinanceEntry,
  InventoryItem,
  Officer,
  SyncOutboxItem,
  YouthMember,
} from '../types/portal';
import {
  DEFAULT_EVENTS,
  DEFAULT_FINANCE,
  DEFAULT_INVENTORY,
  DEFAULT_MEMBERS,
  DEFAULT_OFFICERS,
} from './defaultData';

const DB_NAME = 'tbf_cimangir_06_offline_db';
const DB_VERSION = 1;
const STORE_COLLECTIONS = 'collections';
const STORE_OUTBOX = 'sync_outbox';

export interface LocalPortalSnapshot {
  youthMembers: YouthMember[];
  financeEntries: FinanceEntry[];
  events: EventItem[];
  inventoryItems: InventoryItem[];
  officers: Officer[];
  rsvpLog: Record<string, boolean>;
  lastSyncedAt: number | null;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_COLLECTIONS)) {
        database.createObjectStore(STORE_COLLECTIONS, { keyPath: 'key' });
      }
      if (!database.objectStoreNames.contains(STORE_OUTBOX)) {
        const outboxStore = database.createObjectStore(STORE_OUTBOX, { keyPath: 'queueId' });
        outboxStore.createIndex('by_timestamp', 'timestamp', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getKV<T>(key: string): Promise<T | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_COLLECTIONS, 'readonly');
    const store = tx.objectStore(STORE_COLLECTIONS);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
    req.onerror = () => reject(req.error);
  });
}

async function setKV<T>(key: string, value: T): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_COLLECTIONS, 'readwrite');
    const store = tx.objectStore(STORE_COLLECTIONS);
    const req = store.put({ key, value, updatedAt: Date.now() });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function readLegacyStorage<T>(legacyKey: string): T | null {
  try {
    const raw = localStorage.getItem(legacyKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return null;
  }
}

export async function loadLocalSnapshot(): Promise<LocalPortalSnapshot> {
  try {
    const [members, finance, events, inventory, officers, rsvpLog, lastSyncedAt] = await Promise.all([
      getKV<YouthMember[]>('youthMembers'),
      getKV<FinanceEntry[]>('financeEntries'),
      getKV<EventItem[]>('events'),
      getKV<InventoryItem[]>('inventoryItems'),
      getKV<Officer[]>('officers'),
      getKV<Record<string, boolean>>('rsvpLog'),
      getKV<number | null>('lastSyncedAt'),
    ]);

    const normalizeIds = <T extends { id: string | number }>(arr: T[]): Array<Omit<T, 'id'> & { id: string }> =>
      arr.map((item) => ({ ...item, id: String(item.id) }));

    const resolvedMembers =
      members ??
      normalizeIds(readLegacyStorage<YouthMember[]>('tbf_cimangir06_members') ?? DEFAULT_MEMBERS);
    const resolvedFinance =
      finance ??
      normalizeIds(readLegacyStorage<FinanceEntry[]>('tbf_cimangir06_finance') ?? DEFAULT_FINANCE);
    const resolvedEvents =
      events ??
      normalizeIds(readLegacyStorage<EventItem[]>('tbf_cimangir06_events') ?? DEFAULT_EVENTS);
    const resolvedInventory =
      inventory ??
      normalizeIds(readLegacyStorage<InventoryItem[]>('tbf_cimangir06_inventory') ?? DEFAULT_INVENTORY);
    const resolvedOfficers =
      officers ??
      normalizeIds(readLegacyStorage<Officer[]>('tbf_cimangir06_structure') ?? DEFAULT_OFFICERS);
    const resolvedRsvp = rsvpLog ?? readLegacyStorage<Record<string, boolean>>('tbf_cimangir06_rsvp') ?? {};

    if (!members) await setKV('youthMembers', resolvedMembers);
    if (!finance) await setKV('financeEntries', resolvedFinance);
    if (!events) await setKV('events', resolvedEvents);
    if (!inventory) await setKV('inventoryItems', resolvedInventory);
    if (!officers) await setKV('officers', resolvedOfficers);
    if (!rsvpLog) await setKV('rsvpLog', resolvedRsvp);

    return {
      youthMembers: resolvedMembers,
      financeEntries: resolvedFinance,
      events: resolvedEvents,
      inventoryItems: resolvedInventory,
      officers: resolvedOfficers,
      rsvpLog: resolvedRsvp,
      lastSyncedAt: lastSyncedAt ?? null,
    };
  } catch {
    return {
      youthMembers: DEFAULT_MEMBERS,
      financeEntries: DEFAULT_FINANCE,
      events: DEFAULT_EVENTS,
      inventoryItems: DEFAULT_INVENTORY,
      officers: DEFAULT_OFFICERS,
      rsvpLog: {},
      lastSyncedAt: null,
    };
  }
}

export async function saveLocalCollection<T>(key: CollectionName | 'rsvpLog' | 'lastSyncedAt', value: T): Promise<void> {
  try {
    await setKV(key, value);
  } catch {
    // Fallback gracefully if IndexedDB is blocked in private browsing
    try {
      localStorage.setItem(`tbf_idb_fallback_${key}`, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function getOutboxItems(): Promise<SyncOutboxItem[]> {
  try {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(STORE_OUTBOX, 'readonly');
      const store = tx.objectStore(STORE_OUTBOX);
      const index = store.index('by_timestamp');
      const req = index.getAll();
      req.onsuccess = () => resolve((req.result || []) as SyncOutboxItem[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function enqueueOutboxMutation(
  collectionName: CollectionName,
  docId: string,
  action: 'upsert' | 'delete',
  payload?: Record<string, unknown>
): Promise<SyncOutboxItem[]> {
  const queueId = `${collectionName}:${docId}`;
  const item: SyncOutboxItem = {
    queueId,
    collectionName,
    docId,
    action,
    payload,
    timestamp: Date.now(),
    retryCount: 0,
  };

  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_OUTBOX, 'readwrite');
      const store = tx.objectStore(STORE_OUTBOX);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore if IDB unavailable
  }
  return getOutboxItems();
}

export async function removeOutboxItem(queueId: string): Promise<void> {
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_OUTBOX, 'readwrite');
      const store = tx.objectStore(STORE_OUTBOX);
      const req = store.delete(queueId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export async function updateOutboxRetry(queueId: string, retryCount: number, lastError: string): Promise<void> {
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_OUTBOX, 'readwrite');
      const store = tx.objectStore(STORE_OUTBOX);
      const getReq = store.get(queueId);
      getReq.onsuccess = () => {
        const existing = getReq.result as SyncOutboxItem | undefined;
        if (!existing) {
          resolve();
          return;
        }
        store.put({ ...existing, retryCount, lastError });
        resolve();
      };
      getReq.onerror = () => reject(getReq.error);
    });
  } catch {
    // Ignore
  }
}
