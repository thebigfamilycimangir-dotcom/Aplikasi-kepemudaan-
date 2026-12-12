import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type User } from 'firebase/auth';
import { auth, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatWaNumber } from '../lib/defaultData';
import {
  enqueueOutboxMutation,
  getOutboxItems,
  loadLocalSnapshot,
  removeOutboxItem,
  saveLocalCollection,
  updateOutboxRetry,
} from '../lib/offlineDb';
import {
  ensureWorkspaceReady,
  flushOutboxToFirestore,
  subscribeWorkspaceCollections,
} from '../lib/syncEngine';
import type {
  AccessSession,
  CollectionName,
  EventItem,
  FinanceEntry,
  Officer,
  SyncState,
  YouthMember,
} from '../types/portal';

interface AuthServerStatus {
  loading: boolean;
  envConfigured: boolean;
  adminClaimed: boolean;
  staticMode: boolean;
}

interface PortalStateResponse {
  unchanged?: boolean;
  version?: number;
  updatedAt?: number;
  youthMembers?: YouthMember[];
  financeEntries?: FinanceEntry[];
  events?: EventItem[];
  officers?: Officer[];
}

interface PortalContextValue {
  isHydrated: boolean;
  accessSession: AccessSession | null;
  isAdmin: boolean;
  isMember: boolean;
  authServerStatus: AuthServerStatus;
  ownRegisteredIds: string[];
  user: User | null;
  authReady: boolean;
  workspaceId: string | null;
  members: YouthMember[];
  finance: FinanceEntry[];
  events: EventItem[];
  officers: Officer[];
  syncState: SyncState;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshAuthServerStatus: () => Promise<void>;
  setupAdminPassword: (password: string, position?: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdmin: (password: string, position?: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdminWithGoogle: (position?: string) => Promise<{ ok: boolean; error?: string }>;
  loginMember: (name: string, phone: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAccess: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncNow: () => Promise<void>;
  saveMember: (member: Omit<YouthMember, 'id'> & { id?: string }) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  saveFinance: (entry: Omit<FinanceEntry, 'id'> & { id?: string }) => Promise<void>;
  deleteFinance: (id: string) => Promise<void>;
  saveEvent: (ev: Omit<EventItem, 'id'> & { id?: string }) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  saveOfficer: (officer: Omit<Officer, 'id'> & { id?: string }) => Promise<void>;
  deleteOfficer: (id: string) => Promise<void>;
}

const PortalContext = createContext<PortalContextValue | null>(null);

function buildAuthHeaders(token?: string, isMutation = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (isMutation) {
    headers['Content-Type'] = 'application/json';
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }
  return headers;
}

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  // Session token kept strictly in React memory + HttpOnly server cookie (never localStorage)
  const [accessSession, setAccessSession] = useState<AccessSession | null>(null);
  const [ownRegisteredIds, setOwnRegisteredIds] = useState<string[]>([]);
  const [authServerStatus, setAuthServerStatus] = useState<AuthServerStatus>({
    loading: true,
    envConfigured: false,
    adminClaimed: false,
    staticMode: false,
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  const [members, setMembers] = useState<YouthMember[]>([]);
  const [finance, setFinance] = useState<FinanceEntry[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [officers, setOfficers] = useState<Officer[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const serverVersionRef = useRef<number>(0);
  const syncingRef = useRef(false);
  const accessSessionRef = useRef<AccessSession | null>(null);
  accessSessionRef.current = accessSession;

  const [syncState, setSyncState] = useState<SyncState>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: null,
    syncError: null,
  });

  const isAdmin = accessSession?.role === 'admin';
  const isMember = accessSession?.role === 'member';

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const refreshAuthServerStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { envConfigured?: boolean; adminClaimed?: boolean };
        setAuthServerStatus({
          loading: false,
          envConfigured: Boolean(data.envConfigured),
          adminClaimed: Boolean(data.adminClaimed),
          staticMode: false,
        });
        return;
      }
      if (res.status === 404 || res.status === 405 || (res.ok && !contentType.includes('application/json'))) {
        setAuthServerStatus({
          loading: false,
          envConfigured: false,
          adminClaimed: false,
          staticMode: true,
        });
        return;
      }
    } catch {
      // Offline or unreachable server
    }
    setAuthServerStatus((prev) => ({ ...prev, loading: false }));
  }, []);

  const applyServerSnapshot = useCallback(async (data: PortalStateResponse) => {
    if (typeof data.version === 'number') {
      serverVersionRef.current = data.version;
    }
    if (data.unchanged) {
      const now = Date.now();
      await saveLocalCollection('lastSyncedAt', now);
      setSyncState((prev) => ({ ...prev, lastSyncedAt: now, syncError: null }));
      return;
    }

    const tasks: Array<Promise<void>> = [];
    if (Array.isArray(data.youthMembers)) {
      setMembers(data.youthMembers);
      tasks.push(saveLocalCollection('youthMembers', data.youthMembers));
    }
    if (Array.isArray(data.financeEntries)) {
      setFinance(data.financeEntries);
      tasks.push(saveLocalCollection('financeEntries', data.financeEntries));
    }
    if (Array.isArray(data.events)) {
      setEvents(data.events);
      tasks.push(saveLocalCollection('events', data.events));
    }
    if (Array.isArray(data.officers)) {
      setOfficers(data.officers);
      tasks.push(saveLocalCollection('officers', data.officers));
    }
    const now = Date.now();
    tasks.push(saveLocalCollection('lastSyncedAt', now));
    await Promise.all(tasks);
    setSyncState((prev) => ({ ...prev, lastSyncedAt: now, syncError: null }));
  }, []);

  // Hydrate local IndexedDB state + restore HttpOnly cookie session if active
  useEffect(() => {
    let active = true;
    (async () => {
      const [snapshot, outbox] = await Promise.all([loadLocalSnapshot(), getOutboxItems()]);
      if (!active) return;
      setMembers(snapshot.youthMembers);
      setFinance(snapshot.financeEntries);
      setEvents(snapshot.events);
      setOfficers(snapshot.officers);
      setSyncState((prev) => ({
        ...prev,
        pendingCount: outbox.length,
        lastSyncedAt: snapshot.lastSyncedAt,
      }));

      if (navigator.onLine) {
        try {
          const verifyRes = await fetch('/api/auth/verify', { credentials: 'include' });
          const contentType = verifyRes.headers.get('content-type') || '';
          if (active && verifyRes.ok && contentType.includes('application/json')) {
            const vData = (await verifyRes.json()) as {
              valid?: boolean;
              token?: string;
              role?: 'admin' | 'member';
              position?: string;
              name?: string;
              phone?: string;
              expiresAt?: number;
            };
            if (vData.valid && vData.role) {
              setAccessSession({
                role: vData.role,
                token: vData.token || '',
                position: vData.position,
                name: vData.name,
                phone: vData.phone,
                expiresAt: vData.expiresAt,
              });
            }
          }
        } catch {
          // Offline or static web mode — user can sign in locally
        }
      }

      if (active) setIsHydrated(true);
    })();
    void refreshAuthServerStatus();
    return () => {
      active = false;
    };
  }, [refreshAuthServerStatus]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const syncWithSharedServer = useCallback(
    async (session: AccessSession | null, activeUser: User | null, activeWsId: string | null, silent = false) => {
      if (!session || !navigator.onLine || syncingRef.current) return;
      syncingRef.current = true;
      setSyncState((prev) => ({ ...prev, isSyncing: true, syncError: null }));

      try {
        if (authServerStatus.staticMode) {
          if (activeUser && activeWsId) {
            const result = await flushOutboxToFirestore(activeUser, activeWsId);
            const remaining = await getOutboxItems();
            setSyncState((prev) => ({
              ...prev,
              isSyncing: false,
              pendingCount: remaining.length,
              lastSyncedAt: remaining.length === 0 ? Date.now() : prev.lastSyncedAt,
              syncError: result.error,
            }));
            if (result.syncedCount > 0 && !silent) {
              showToast(`${result.syncedCount} perubahan berhasil disinkronkan ke cloud`);
            }
          } else {
            const remaining = await getOutboxItems();
            setSyncState((prev) => ({
              ...prev,
              isSyncing: false,
              pendingCount: remaining.length,
              syncError: null,
            }));
          }
          return;
        }

        // 1. If offline session was created without server token, obtain server session first
        let activeToken = session.token;
        if (session.offlineFallback && session.role === 'member' && session.name && session.phone) {
          const loginRes = await fetch('/api/auth/member/login', {
            method: 'POST',
            credentials: 'include',
            headers: buildAuthHeaders(undefined, true),
            body: JSON.stringify({ name: session.name, phone: session.phone }),
          });
          const loginType = loginRes.headers.get('content-type') || '';
          if (loginRes.ok && loginType.includes('application/json')) {
            const lData = (await loginRes.json()) as {
              token?: string;
              name?: string;
              phone?: string;
              expiresAt?: number;
            };
            if (lData.token) {
              activeToken = lData.token;
              setAccessSession({
                role: 'member',
                token: lData.token,
                name: lData.name || session.name,
                phone: lData.phone || session.phone,
                expiresAt: lData.expiresAt,
              });
            }
          }
        }

        // 2. Flush queued offline mutations to shared server (/api/portal/mutate)
        const outbox = await getOutboxItems();
        let flushedCount = 0;

        if (outbox.length > 0) {
          // If Firestore is also active for Admin, push outbox items to Firestore first
          if (activeUser && activeWsId) {
            await flushOutboxToFirestore(activeUser, activeWsId);
          }

          const remainingAfterFs = await getOutboxItems();
          const toSend = remainingAfterFs.length > 0 ? remainingAfterFs : outbox;

          const res = await fetch('/api/portal/mutate', {
            method: 'POST',
            credentials: 'include',
            headers: buildAuthHeaders(activeToken, true),
            body: JSON.stringify({
              mutations: toSend.map((item) => ({
                collectionName: item.collectionName,
                docId: item.docId,
                action: item.action,
                payload: item.payload,
              })),
            }),
          });

          if (res.ok) {
            const mData = (await res.json()) as PortalStateResponse;
            for (const item of toSend) {
              await removeOutboxItem(item.queueId);
            }
            flushedCount = toSend.length;
            await applyServerSnapshot(mData);
          } else {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            const errText = errJson.error || `Gagal sinkronisasi (${res.status})`;
            if (res.status === 401) {
              setAccessSession(null);
            }
            if (res.status === 403) {
              // Drop unauthorized local mutation to unblock queue
              for (const item of toSend) {
                await removeOutboxItem(item.queueId);
              }
            } else {
              for (const item of toSend) {
                await updateOutboxRetry(item.queueId, item.retryCount + 1, errText);
              }
            }
            throw new Error(errText);
          }
        } else {
          // 3. No local outbox: pull latest shared server state (lightweight delta check via ?since=)
          const stateRes = await fetch(
            `/api/portal/state?since=${encodeURIComponent(String(serverVersionRef.current))}`,
            {
              credentials: 'include',
              headers: buildAuthHeaders(activeToken, false),
            }
          );

          if (stateRes.status === 401) {
            setAccessSession(null);
          } else if (stateRes.ok) {
            const sData = (await stateRes.json()) as PortalStateResponse;
            await applyServerSnapshot(sData);
          }
        }

        const remaining = await getOutboxItems();
        setSyncState((prev) => ({
          ...prev,
          isSyncing: false,
          pendingCount: remaining.length,
          syncError: null,
        }));

        if (flushedCount > 0 && !silent) {
          showToast(`${flushedCount} perubahan offline berhasil disinkronkan`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal sinkronisasi';
        const remaining = await getOutboxItems();
        setSyncState((prev) => ({
          ...prev,
          isSyncing: false,
          pendingCount: remaining.length,
          syncError: msg,
        }));
      } finally {
        syncingRef.current = false;
      }
    },
    [applyServerSnapshot, authServerStatus.staticMode, showToast]
  );

  // Pull & keep shared server synced whenever accessSession becomes active or on periodic focus/interval
  useEffect(() => {
    if (!accessSession || !navigator.onLine) return;
    void syncWithSharedServer(accessSession, user, workspaceId, true);

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void syncWithSharedServer(accessSession, user, workspaceId, true);
      }
    }, 15000);

    return () => window.clearInterval(timer);
  }, [accessSession, syncWithSharedServer, user, workspaceId]);

  // Online / Offline stabilization listener + auto-sync on reconnect for ALL users
  useEffect(() => {
    let stabilizeTimer: number | null = null;

    const handleOnline = () => {
      setSyncState((prev) => ({ ...prev, isOnline: true, syncError: null }));
      void refreshAuthServerStatus();
      if (stabilizeTimer) window.clearTimeout(stabilizeTimer);
      stabilizeTimer = window.setTimeout(() => {
        if (navigator.onLine && accessSession) {
          void syncWithSharedServer(accessSession, user, workspaceId, false);
        }
      }, 1000);
    };

    const handleOffline = () => {
      if (stabilizeTimer) window.clearTimeout(stabilizeTimer);
      setSyncState((prev) => ({ ...prev, isOnline: false, isSyncing: false }));
      showToast('Mode Offline aktif. Perubahan tersimpan lokal & siap sinkronisasi otomatis.');
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && accessSession) {
        void syncWithSharedServer(accessSession, user, workspaceId, true);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (stabilizeTimer) window.clearTimeout(stabilizeTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [accessSession, refreshAuthServerStatus, showToast, syncWithSharedServer, user, workspaceId]);

  // Connect Firestore live listeners when Admin connects Google Cloud Sync & mirror updates to shared server
  useEffect(() => {
    if (!authReady || !user) {
      setWorkspaceId(null);
      return;
    }

    let cancelled = false;
    let unsubscribeCollections: (() => void) | null = null;
    let initialSnapshotSeen = false;

    const mirrorToSharedServer = async (partial: Partial<PortalStateResponse>) => {
      const currentSession = accessSessionRef.current;
      if (!currentSession || currentSession.role !== 'admin' || !navigator.onLine) return;
      try {
        const res = await fetch('/api/portal/cloud-sync', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(currentSession.token, true),
          body: JSON.stringify(partial),
        });
        if (res.ok) {
          const data = (await res.json()) as { version?: number };
          if (typeof data.version === 'number') {
            serverVersionRef.current = data.version;
          }
        }
      } catch {
        // Ignore transient network errors
      }
    };

    (async () => {
      try {
        const wsId = await ensureWorkspaceReady(user);
        if (cancelled) return;
        setWorkspaceId(wsId);

        if (navigator.onLine) {
          await flushOutboxToFirestore(user, wsId);
        }

        unsubscribeCollections = subscribeWorkspaceCollections(wsId, {
          onMembers: (items) => {
            if (!initialSnapshotSeen) {
              initialSnapshotSeen = true;
              // Preserve any member registrations already on shared server before overwriting
              setMembers((prev) => {
                const fsIds = new Set(items.map((i) => i.id));
                const serverOnly = prev.filter((p) => p.registeredByPhone && !fsIds.has(p.id));
                const merged = serverOnly.length > 0 ? [...serverOnly, ...items] : items;
                void mirrorToSharedServer({ youthMembers: merged });
                return merged;
              });
              return;
            }
            setMembers(items);
            void mirrorToSharedServer({ youthMembers: items });
          },
          onFinance: (items) => {
            setFinance(items);
            void mirrorToSharedServer({ financeEntries: items });
          },
          onEvents: (items) => {
            setEvents(items);
            void mirrorToSharedServer({ events: items });
          },
          onInventory: () => undefined,
          onOfficers: (items) => {
            setOfficers(items);
            void mirrorToSharedServer({ officers: items });
          },
          onError: (err, path) => {
            handleFirestoreError(err, OperationType.LIST, path);
          },
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Gagal menghubungkan cloud';
        setSyncState((prev) => ({ ...prev, syncError: msg }));
      }
    })();

    return () => {
      cancelled = true;
      if (unsubscribeCollections) unsubscribeCollections();
    };
  }, [authReady, user]);

  const setupAdminPassword = useCallback(
    async (password: string, position?: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanPosition = position?.trim() || 'Admin & Pengurus';
      try {
        const res = await fetch('/api/auth/admin/setup', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify({ password, position: cleanPosition }),
        });
        const data = (await res.json()) as {
          token?: string;
          position?: string;
          expiresAt?: number;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Gagal membuat password akun bersama.' };
        }
        const resolvedPosition = data.position || cleanPosition;
        setAccessSession({
          role: 'admin',
          token: data.token,
          position: resolvedPosition,
          expiresAt: data.expiresAt,
        });
        await refreshAuthServerStatus();
        showToast(`Password akun bersama berhasil dibuat (${resolvedPosition}).`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Server tidak dapat dijangkau. Pastikan koneksi online.' };
      }
    },
    [refreshAuthServerStatus, showToast]
  );

  const loginAdmin = useCallback(
    async (password: string, position?: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanPosition = position?.trim() || 'Admin & Pengurus';
      try {
        const res = await fetch('/api/auth/admin/login', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify({ password, position: cleanPosition }),
        });
        const data = (await res.json()) as {
          token?: string;
          position?: string;
          expiresAt?: number;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Password akun bersama salah.' };
        }
        const resolvedPosition = data.position || cleanPosition;
        setAccessSession({
          role: 'admin',
          token: data.token,
          position: resolvedPosition,
          expiresAt: data.expiresAt,
        });
        showToast(`Berhasil masuk ke Akun Bersama (${resolvedPosition}).`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Server tidak dapat dijangkau. Pastikan koneksi online.' };
      }
    },
    [showToast]
  );

  const loginAdminWithGoogle = useCallback(
    async (position?: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanPosition = position?.trim() || 'Admin & Pengurus';
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        await ensureWorkspaceReady(cred.user);
        setAccessSession({
          role: 'admin',
          token: '',
          position: cleanPosition,
          name: cred.user.displayName || 'Admin RW 06',
          offlineFallback: true,
        });
        showToast(`Berhasil masuk ke Akun Bersama (${cleanPosition}).`);
        return { ok: true };
      } catch (error) {
        await firebaseSignOut(auth).catch(() => undefined);
        const code = (error as { code?: string })?.code || '';
        if (code === 'auth/unauthorized-domain') {
          return {
            ok: false,
            error: 'Domain web ini belum ditambahkan ke Firebase Authentication (Authorized Domains).',
          };
        }
        if (code === 'auth/popup-blocked') {
          return {
            ok: false,
            error: 'Popup login Google diblokir browser. Izinkan popup lalu coba lagi.',
          };
        }
        if (code === 'auth/popup-closed-by-user') {
          return { ok: false, error: 'Login Google dibatalkan.' };
        }
        const msg = error instanceof Error ? error.message : '';
        if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
          return {
            ok: false,
            error: 'Akun Google ini tidak memiliki izin Admin RW 06. Gunakan akun resmi pengurus.',
          };
        }
        return { ok: false, error: msg || 'Gagal masuk dengan akun Google.' };
      }
    },
    [showToast]
  );

  const loginMember = useCallback(
    async (name: string, phone: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanName = name.trim();
      const cleanPhone = phone.trim().replace(/[^0-9+\-\s]/g, '');
      if (cleanName.length < 2 || cleanName.length > 100) {
        return { ok: false, error: 'Nama lengkap wajib diisi (2–100 karakter).' };
      }
      if (cleanPhone.length < 8 || cleanPhone.length > 20) {
        return { ok: false, error: 'Nomor WhatsApp wajib diisi dengan benar (8–20 digit).' };
      }

      if (!navigator.onLine || authServerStatus.staticMode) {
        setAccessSession({
          role: 'member',
          token: '',
          name: cleanName,
          phone: cleanPhone,
          offlineFallback: true,
        });
        showToast(
          authServerStatus.staticMode
            ? `Selamat datang, ${cleanName} (Akses Anggota).`
            : `Masuk offline sebagai Anggota (${cleanName}).`
        );
        return { ok: true };
      }

      try {
        const res = await fetch('/api/auth/member/login', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(undefined, true),
          body: JSON.stringify({ name: cleanName, phone: cleanPhone }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.status === 404 || res.status === 405 || !contentType.includes('application/json')) {
          setAccessSession({
            role: 'member',
            token: '',
            name: cleanName,
            phone: cleanPhone,
            offlineFallback: true,
          });
          showToast(`Selamat datang, ${cleanName} (Akses Anggota).`);
          return { ok: true };
        }
        const data = (await res.json()) as {
          token?: string;
          name?: string;
          phone?: string;
          expiresAt?: number;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Gagal masuk sebagai anggota.' };
        }
        setAccessSession({
          role: 'member',
          token: data.token,
          name: data.name || cleanName,
          phone: data.phone || cleanPhone,
          expiresAt: data.expiresAt,
        });
        showToast(`Selamat datang, ${data.name || cleanName} (Akses Anggota).`);
        return { ok: true };
      } catch {
        setAccessSession({
          role: 'member',
          token: '',
          name: cleanName,
          phone: cleanPhone,
          offlineFallback: true,
        });
        showToast(`Masuk lokal sebagai Anggota (${cleanName}).`);
        return { ok: true };
      }
    },
    [authServerStatus.staticMode, showToast]
  );

  const logoutAccess = useCallback(async () => {
    setAccessSession(null);
    if (navigator.onLine) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(undefined, true),
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    showToast('Keluar dari sesi akses.');
  }, [showToast]);

  const queueMutation = useCallback(
    async (
      collectionName: CollectionName,
      docId: string,
      action: 'upsert' | 'delete',
      payload?: Record<string, unknown>
    ) => {
      const updatedQueue = await enqueueOutboxMutation(collectionName, docId, action, payload);
      setSyncState((prev) => ({ ...prev, pendingCount: updatedQueue.length }));

      if (navigator.onLine && accessSession) {
        void syncWithSharedServer(accessSession, user, workspaceId, true);
      }
    },
    [accessSession, syncWithSharedServer, user, workspaceId]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!isAdmin) {
      showToast('Sinkronisasi akun cloud hanya tersedia di Akun Bersama Admin & Pengurus.');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk. Sinkronisasi cloud bersama aktif.');
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        showToast('Domain web ini belum terdaftar di Firebase Authorized Domains.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        showToast('Popup login Google diblokir browser. Izinkan popup lalu coba lagi.');
        return;
      }
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google';
      showToast(msg);
    }
  }, [isAdmin, showToast]);

  const signOutUser = useCallback(async () => {
    await firebaseSignOut(auth);
    showToast('Keluar dari akun cloud. Data lokal & server tetap aktif.');
  }, [showToast]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) {
      showToast('Tidak ada koneksi internet. Perubahan tetap aman di penyimpanan offline.');
      return;
    }
    await syncWithSharedServer(accessSession, user, workspaceId, false);
    showToast('Data portal sudah disinkronkan dengan server.');
  }, [accessSession, showToast, syncWithSharedServer, user, workspaceId]);

  // --- Role-Enforced CRUD Handlers ---
  const saveMember = useCallback(
    async (input: Omit<YouthMember, 'id'> & { id?: string }) => {
      if (!accessSession) {
        showToast('Silakan masuk terlebih dahulu.');
        return;
      }
      const sessionPhone = formatWaNumber(accessSession.phone || '');
      const existingMember = input.id ? members.find((m) => m.id === input.id) : undefined;
      const isOwnRecord =
        Boolean(input.id && ownRegisteredIds.includes(input.id)) ||
        Boolean(
          existingMember &&
            sessionPhone &&
            formatWaNumber(existingMember.registeredByPhone || existingMember.phone) === sessionPhone
        );

      if (accessSession.role === 'member' && input.id && !isOwnRecord) {
        showToast('Akses anggota terbatas: tidak dapat mengubah data anggota lain.');
        return;
      }

      const docId = input.id || String(Date.now());
      const item: YouthMember = {
        ...input,
        id: docId,
        registeredByPhone:
          accessSession.role === 'member'
            ? sessionPhone
            : existingMember?.registeredByPhone,
      };
      const next = input.id
        ? members.map((m) => (m.id === docId ? item : m))
        : [item, ...members];
      setMembers(next);
      if (accessSession.role === 'member' && !input.id) {
        setOwnRegisteredIds((prev) => [...prev, docId]);
      }
      await saveLocalCollection('youthMembers', next);
      await queueMutation('youthMembers', docId, 'upsert', item as unknown as Record<string, unknown>);
      showToast(
        input.id
          ? 'Data anggota diperbarui'
          : 'Pendaftaran anggota kepemudaan RW 06 berhasil disimpan'
      );
    },
    [accessSession, members, ownRegisteredIds, queueMutation, showToast]
  );

  const deleteMember = useCallback(
    async (id: string) => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus data anggota.');
        return;
      }
      const next = members.filter((m) => m.id !== id);
      setMembers(next);
      await saveLocalCollection('youthMembers', next);
      await queueMutation('youthMembers', id, 'delete');
      showToast('Data anggota dihapus');
    },
    [isAdmin, members, queueMutation, showToast]
  );

  const saveFinance = useCallback(
    async (input: Omit<FinanceEntry, 'id'> & { id?: string }) => {
      if (!isAdmin) {
        showToast('Akses anggota hanya dapat melihat Kas Kepemudaan.');
        return;
      }
      const docId = input.id || String(Date.now());
      const item: FinanceEntry = { ...input, id: docId };
      const next = input.id
        ? finance.map((f) => (f.id === docId ? item : f))
        : [item, ...finance];
      setFinance(next);
      await saveLocalCollection('financeEntries', next);
      await queueMutation('financeEntries', docId, 'upsert', item as unknown as Record<string, unknown>);
      showToast('Transaksi kas RW 06 berhasil dicatat');
    },
    [finance, isAdmin, queueMutation, showToast]
  );

  const deleteFinance = useCallback(
    async (id: string) => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus transaksi kas.');
        return;
      }
      const next = finance.filter((f) => f.id !== id);
      setFinance(next);
      await saveLocalCollection('financeEntries', next);
      await queueMutation('financeEntries', id, 'delete');
      showToast('Transaksi kas dihapus');
    },
    [finance, isAdmin, queueMutation, showToast]
  );

  const saveEvent = useCallback(
    async (input: Omit<EventItem, 'id'> & { id?: string }) => {
      if (!isAdmin) {
        showToast('Akses anggota hanya dapat melihat Kegiatan & Agenda.');
        return;
      }
      const docId = input.id || String(Date.now());
      const item: EventItem = { ...input, id: docId };
      const next = input.id
        ? events.map((ev) => (ev.id === docId ? item : ev))
        : [item, ...events];
      setEvents(next);
      await saveLocalCollection('events', next);
      await queueMutation('events', docId, 'upsert', item as unknown as Record<string, unknown>);
      showToast(input.id ? 'Agenda diperbarui' : 'Agenda baru berhasil dibuat');
    },
    [events, isAdmin, queueMutation, showToast]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus agenda.');
        return;
      }
      const next = events.filter((ev) => ev.id !== id);
      setEvents(next);
      await saveLocalCollection('events', next);
      await queueMutation('events', id, 'delete');
      showToast('Agenda dihapus');
    },
    [events, isAdmin, queueMutation, showToast]
  );

  const saveOfficer = useCallback(
    async (input: Omit<Officer, 'id'> & { id?: string }) => {
      if (!isAdmin) {
        showToast('Akses anggota hanya dapat melihat Struktur Pengurus.');
        return;
      }
      const docId = input.id || String(Date.now());
      const item: Officer = { ...input, id: docId };
      const next = input.id
        ? officers.map((off) => (off.id === docId ? item : off))
        : [...officers, item];
      setOfficers(next);
      await saveLocalCollection('officers', next);
      await queueMutation('officers', docId, 'upsert', item as unknown as Record<string, unknown>);
      showToast(input.id ? 'Data pengurus diperbarui' : 'Pengurus baru berhasil ditambahkan');
    },
    [isAdmin, officers, queueMutation, showToast]
  );

  const deleteOfficer = useCallback(
    async (id: string) => {
      if (!isAdmin) {
        showToast('Hanya Admin yang dapat menghapus pengurus.');
        return;
      }
      const next = officers.filter((off) => off.id !== id);
      setOfficers(next);
      await saveLocalCollection('officers', next);
      await queueMutation('officers', id, 'delete');
      showToast('Jabatan pengurus dihapus');
    },
    [isAdmin, officers, queueMutation, showToast]
  );

  return (
    <PortalContext.Provider
      value={{
        isHydrated,
        accessSession,
        isAdmin,
        isMember,
        authServerStatus,
        ownRegisteredIds,
        user,
        authReady,
        workspaceId,
        members,
        finance,
        events,
        officers,
        syncState,
        toastMessage,
        showToast,
        refreshAuthServerStatus,
        setupAdminPassword,
        loginAdmin,
        loginAdminWithGoogle,
        loginMember,
        logoutAccess,
        signInWithGoogle,
        signOutUser,
        syncNow,
        saveMember,
        deleteMember,
        saveFinance,
        deleteFinance,
        saveEvent,
        deleteEvent,
        saveOfficer,
        deleteOfficer,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
