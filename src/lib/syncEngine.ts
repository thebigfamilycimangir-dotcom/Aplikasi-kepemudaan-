import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  DEFAULT_EVENTS,
  DEFAULT_FINANCE,
  DEFAULT_INVENTORY,
  DEFAULT_MEMBERS,
  DEFAULT_OFFICERS,
  OFFICIAL_ADMIN_EMAIL,
  OFFICIAL_WORKSPACE_ID,
} from './defaultData';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getOutboxItems,
  removeOutboxItem,
  saveLocalCollection,
  updateOutboxRetry,
} from './offlineDb';
import type {
  CollectionName,
  EventItem,
  FinanceEntry,
  InventoryItem,
  Officer,
  SyncOutboxItem,
  YouthMember,
} from '../types/portal';

export function resolveWorkspaceId(user: User | null): string {
  if (!user) return OFFICIAL_WORKSPACE_ID;
  if (user.emailVerified && user.email === OFFICIAL_ADMIN_EMAIL) {
    return OFFICIAL_WORKSPACE_ID;
  }
  const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return `ws-${safeUid}`;
}

function sanitizeId(rawId: string): string {
  const cleaned = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 128) || `id_${Date.now()}`;
}

function sanitizeDocForFirestore(
  collectionName: CollectionName,
  payload: Record<string, unknown>,
  uid: string,
  isUpdate: boolean
): Record<string, unknown> {
  const baseTimestamps = isUpdate
    ? { updatedAt: serverTimestamp() }
    : { ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };

  switch (collectionName) {
    case 'youthMembers': {
      const rt = ['RT 01', 'RT 02', 'RT 03'].includes(String(payload.rt))
        ? String(payload.rt)
        : 'RT 01';
      const gender = payload.gender === 'Perempuan' ? 'Perempuan' : 'Laki-laki';
      const job = ['Pelajar', 'Mahasiswa', 'Bekerja', 'Wirausaha', 'Belum Bekerja'].includes(
        String(payload.job)
      )
        ? String(payload.job)
        : 'Pelajar';
      const status = payload.status === 'Pasif' ? 'Pasif' : 'Aktif';
      const rawPhone = String(payload.phone || '081200000000').replace(/[^0-9+\-\s]/g, '');
      const phone = rawPhone.length >= 8 ? rawPhone.slice(0, 20) : '081200000000';
      return {
        name: String(payload.name || 'Pemuda RW 06').trim().slice(0, 100),
        rt,
        gender,
        dob: String(payload.dob || '2003-01-01').slice(0, 10),
        job,
        phone,
        status,
        ...baseTimestamps,
      };
    }
    case 'financeEntries': {
      const type = payload.type === 'Pengeluaran' ? 'Pengeluaran' : 'Pemasukan';
      const numAmount = Math.min(1000000000, Math.max(100, Number(payload.amount) || 100));
      return {
        date: String(payload.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
        type,
        amount: numAmount,
        desc: String(payload.desc || 'Transaksi Kas').trim().slice(0, 240),
        pic: String(payload.pic || 'Pengurus RW 06').trim().slice(0, 100),
        ...baseTimestamps,
      };
    }
    case 'events': {
      const category = [
        'Sosial & Lingkungan',
        'Olahraga',
        'Rapat Koordinasi',
        'Keagamaan',
        'Kreativitas',
      ].includes(String(payload.category))
        ? String(payload.category)
        : 'Sosial & Lingkungan';
      const status = ['Mendatang', 'Berlangsung', 'Selesai'].includes(String(payload.status))
        ? String(payload.status)
        : 'Mendatang';
      const participants = Math.min(10000, Math.max(0, Math.round(Number(payload.participants) || 0)));
      return {
        title: String(payload.title || 'Agenda RW 06').trim().slice(0, 140),
        date: String(payload.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
        category,
        location: String(payload.location || 'Balai RW 06').trim().slice(0, 160),
        status,
        desc: String(payload.desc || '').trim().slice(0, 500),
        participants,
        ...baseTimestamps,
      };
    }
    case 'inventoryItems': {
      const category = ['Elektronik', 'Olahraga', 'Perlengkapan Acara', 'Kebersihan'].includes(
        String(payload.category)
      )
        ? String(payload.category)
        : 'Perlengkapan Acara';
      const condition = ['Baik', 'Perlu Perbaikan', 'Rusak'].includes(String(payload.condition))
        ? String(payload.condition)
        : 'Baik';
      const qty = Math.min(100000, Math.max(1, Math.round(Number(payload.qty) || 1)));
      return {
        name: String(payload.name || 'Perlengkapan').trim().slice(0, 120),
        category,
        qty,
        condition,
        location: String(payload.location || 'Sekretariat RW 06').trim().slice(0, 140),
        ...baseTimestamps,
      };
    }
    case 'officers': {
      const rt = ['RT 01 / RW 06', 'RT 02 / RW 06', 'RT 03 / RW 06'].includes(String(payload.rt))
        ? String(payload.rt)
        : 'RT 01 / RW 06';
      const rawPhone = String(payload.phone || '081200000000').replace(/[^0-9+\-\s]/g, '');
      const phone = rawPhone.length >= 8 ? rawPhone.slice(0, 20) : '081200000000';
      return {
        role: String(payload.role || 'Pengurus').trim().slice(0, 80),
        name: String(payload.name || 'Pengurus RW 06').trim().slice(0, 100),
        rt,
        phone,
        icon: String(payload.icon || 'award').slice(0, 40),
        gradient: String(payload.gradient || 'from-orange-500 to-amber-500').slice(0, 80),
        signature: String(payload.signature || '').slice(0, 50000),
        ...baseTimestamps,
      };
    }
  }
}

export async function ensureWorkspaceReady(user: User): Promise<string> {
  const workspaceId = resolveWorkspaceId(user);
  const wsPath = `workspaces/${workspaceId}`;
  const wsRef = doc(db, 'workspaces', workspaceId);

  try {
    const snap = await getDoc(wsRef);
    if (!snap.exists()) {
      await setDoc(wsRef, {
        name: 'THE BIG FAMILY CIMANGIR 06',
        region: 'RW 06 Kp. Cimangir, Dusun II, Desa Gunungsindur',
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Seed initial dataset once upon workspace creation
      const batch = writeBatch(db);
      DEFAULT_MEMBERS.forEach((m) => {
        batch.set(
          doc(db, `${wsPath}/youthMembers`, sanitizeId(m.id)),
          sanitizeDocForFirestore('youthMembers', m as unknown as Record<string, unknown>, user.uid, false)
        );
      });
      DEFAULT_FINANCE.forEach((f) => {
        batch.set(
          doc(db, `${wsPath}/financeEntries`, sanitizeId(f.id)),
          sanitizeDocForFirestore('financeEntries', f as unknown as Record<string, unknown>, user.uid, false)
        );
      });
      DEFAULT_EVENTS.forEach((ev) => {
        batch.set(
          doc(db, `${wsPath}/events`, sanitizeId(ev.id)),
          sanitizeDocForFirestore('events', ev as unknown as Record<string, unknown>, user.uid, false)
        );
      });
      DEFAULT_INVENTORY.forEach((inv) => {
        batch.set(
          doc(db, `${wsPath}/inventoryItems`, sanitizeId(inv.id)),
          sanitizeDocForFirestore('inventoryItems', inv as unknown as Record<string, unknown>, user.uid, false)
        );
      });
      DEFAULT_OFFICERS.forEach((off) => {
        batch.set(
          doc(db, `${wsPath}/officers`, sanitizeId(off.id)),
          sanitizeDocForFirestore('officers', off as unknown as Record<string, unknown>, user.uid, false)
        );
      });
      await batch.commit();
    }
    return workspaceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }
}

export async function flushOutboxToFirestore(user: User, workspaceId: string): Promise<{
  syncedCount: number;
  remainingCount: number;
  error: string | null;
}> {
  const queue = await getOutboxItems();
  if (queue.length === 0) {
    return { syncedCount: 0, remainingCount: 0, error: null };
  }

  let syncedCount = 0;
  let lastError: string | null = null;

  for (const item of queue) {
    if (!navigator.onLine) {
      break;
    }

    const docId = sanitizeId(item.docId);
    const colPath = `workspaces/${workspaceId}/${item.collectionName}`;
    const docRef = doc(db, colPath, docId);

    try {
      if (item.action === 'delete') {
        await deleteDoc(docRef);
      } else if (item.payload) {
        const existingSnap = await getDocs(query(collection(db, colPath), limit(1))).catch(() => null);
        void existingSnap;
        const targetSnap = await getDoc(docRef);
        if (targetSnap.exists()) {
          const updateData = sanitizeDocForFirestore(item.collectionName, item.payload, user.uid, true);
          await updateDoc(docRef, updateData);
        } else {
          const createData = sanitizeDocForFirestore(item.collectionName, item.payload, user.uid, false);
          await setDoc(docRef, createData);
        }
      }

      await removeOutboxItem(item.queueId);
      syncedCount++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
        handleFirestoreError(err, OperationType.WRITE, `${colPath}/${docId}`);
      }
      await updateOutboxRetry(item.queueId, item.retryCount + 1, msg);
      break;
    }
  }

  const remaining = await getOutboxItems();
  if (remaining.length === 0) {
    await saveLocalCollection('lastSyncedAt', Date.now());
  }

  return {
    syncedCount,
    remainingCount: remaining.length,
    error: lastError,
  };
}

export function subscribeWorkspaceCollections(
  workspaceId: string,
  callbacks: {
    onMembers: (items: YouthMember[]) => void;
    onFinance: (items: FinanceEntry[]) => void;
    onEvents: (items: EventItem[]) => void;
    onInventory: (items: InventoryItem[]) => void;
    onOfficers: (items: Officer[]) => void;
    onError: (err: unknown, path: string) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const bindCollection = <T extends { id: string }>(
    colName: CollectionName,
    handler: (items: T[]) => void
  ) => {
    const path = `workspaces/${workspaceId}/${colName}`;
    const q = query(collection(db, path), limit(100));
    const unsub = onSnapshot(
      q,
      async (snapshot) => {
        const outbox = await getOutboxItems();
        const pendingMap = new Map<string, SyncOutboxItem>();
        outbox
          .filter((item) => item.collectionName === colName)
          .forEach((item) => pendingMap.set(item.docId, item));

        const items: T[] = [];
        const seenIds = new Set<string>();

        snapshot.forEach((docSnap) => {
          const id = docSnap.id;
          seenIds.add(id);
          const pending = pendingMap.get(id);
          if (pending?.action === 'delete') {
            return;
          }
          if (pending?.action === 'upsert' && pending.payload) {
            items.push({ ...(pending.payload as unknown as T), id });
            return;
          }
          items.push({ ...(docSnap.data() as Omit<T, 'id'>), id } as T);
        });

        pendingMap.forEach((pending, docId) => {
          if (!seenIds.has(docId) && pending.action === 'upsert' && pending.payload) {
            items.unshift({ ...(pending.payload as unknown as T), id: docId });
          }
        });

        await saveLocalCollection(colName, items);
        handler(items);
      },
      (error) => {
        callbacks.onError(error, path);
      }
    );
    unsubs.push(unsub);
  };

  bindCollection<YouthMember>('youthMembers', callbacks.onMembers);
  bindCollection<FinanceEntry>('financeEntries', callbacks.onFinance);
  bindCollection<EventItem>('events', callbacks.onEvents);
  bindCollection<InventoryItem>('inventoryItems', callbacks.onInventory);
  bindCollection<Officer>('officers', callbacks.onOfficers);

  return () => {
    unsubs.forEach((u) => u());
  };
}
