import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { openDatabaseAsync } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { migrate, type Database } from '@/database/connection';
import { Repository } from '@/database/repository';
import { backend } from '@/services/firebase';
import { importGuest, resolveConflicts, synchronize, syncStatus } from '@/sync/engine';
import { firestoreRemote } from '@/sync/firestore';
import { useLog } from './use-log';

type CloudState = {
  uid: string | null;
  email: string | null;
  switching: boolean;
  busy: boolean;
  problem: string | null;
  pending: number;
  conflicts: number;
  lastSync: string | null;
  canImport: boolean;
  ready: boolean;
};

const initial: CloudState = {
  uid: null, email: null, switching: false, busy: false, problem: null, pending: 0, conflicts: 0,
  lastSync: null, canImport: false, ready: false,
};
export const useCloud = create<CloudState>(() => initial);
type Context = { user: User; db: Database; running?: Promise<void> };
let account: Context | null = null;
let generation = 0;
let offline = false;
const disconnected = 'Sin conexión. Se sincronizará al volver a conectarte.';
let timer: ReturnType<typeof setTimeout> | undefined;
let guest: Database;
const databases = new Map<string, Database>();

function updateStatus(current: Context) {
  const state = syncStatus(current.db);
  useCloud.setState({
    pending: state.pending, conflicts: state.conflicts, lastSync: state.last_sync,
    ready: !!state.last_sync,
    canImport: !!state.last_sync && !useLog.getState().profile && !!guest.getFirstSync('SELECT 1 FROM profiles'),
  });
}

export function syncNow(): Promise<void> {
  const current = account;
  if (!current || !backend) return Promise.resolve();
  if (offline) {
    useCloud.setState({ busy: false, problem: disconnected });
    return Promise.resolve();
  }
  if (current.running) return current.running;
  const remote = firestoreRemote(backend.firestore, current.user.uid);
  const valid = () => account === current && backend?.auth.currentUser?.uid === current.user.uid;
  useCloud.setState({ busy: true, problem: null });
  let imported = false;
  current.running = synchronize(current.db, remote, valid, () => { imported = true; })
    .catch(() => {
      if (valid()) useCloud.setState({ problem: 'Sincronización pendiente. Revisa la conexión y el acceso a tu cuenta.' });
    })
    .finally(() => {
      current.running = undefined;
      if (!valid()) return;
      if (imported) useLog.getState().refresh();
      updateStatus(current);
      useCloud.setState({ busy: false });
    });
  return current.running;
}

export function chooseVersion(remote: boolean) {
  if (!account || account.running) return;
  resolveConflicts(account.db, remote);
  useLog.getState().refresh();
  void syncNow();
}

export function copyGuest() {
  if (!account || !useCloud.getState().canImport || account.running) return;
  importGuest(guest, account.db);
  useLog.getState().refresh();
  useCloud.setState({ canImport: false });
  void syncNow();
}

export function retryCloud() {
  if (useCloud.getState().switching && backend) return switchUser(backend.auth.currentUser);
  return syncNow();
}

export async function logout() {
  if (backend) await signOut(backend.auth);
}

async function switchUser(user: User | null) {
  const ticket = ++generation;
  account = null;
  clearTimeout(timer);
  useCloud.setState({ ...initial, switching: true, uid: user?.uid ?? null, email: user?.email ?? null });
  try {
    let db = guest;
    if (user) {
      const project = backend?.auth.app.options.projectId ?? 'default';
      const name = 'account-' + project + '-' + Array.from(user.uid).map(c => c.codePointAt(0)!.toString(16)).join('-') + '.sqlite';
      db = databases.get(name) ?? await openDatabaseAsync(name);
      migrate(db);
      databases.set(name, db);
    }
    if (ticket !== generation) return;
    const repository = new Repository(db, randomUUID);
    useLog.setState({ repository, openedDate: null });
    useLog.getState().refresh();
    if (user) {
      account = { user, db };
      updateStatus(account);
      void syncNow();
    }
    useCloud.setState({ switching: false });
  } catch {
    if (ticket === generation) useCloud.setState({ problem: 'No se pudo abrir el diario de esta cuenta.' });
  }
}

export async function initializeCloud(guestDb: Database) {
  guest = guestDb;
  if (!backend) return;
  const auth = backend.auth;
  await new Promise<void>(resolve => {
    onAuthStateChanged(auth, user => {
      void switchUser(user).finally(resolve);
    });
  });
  useLog.subscribe((state, previous) => {
    if (!account || state.revision === previous.revision) return;
    updateStatus(account);
    const { pending, conflicts, busy } = useCloud.getState();
    if (pending <= conflicts || busy) return;
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 1200);
  });
  AppState.addEventListener('change', state => { if (state === 'active') void syncNow(); });
  NetInfo.addEventListener(state => {
    if (state.isConnected === null) return;
    offline = !state.isConnected;
    if (!account) return;
    if (offline) {
      // Detach a stalled request. A late commit is reconciled by its token on reconnect.
      account = { user: account.user, db: account.db };
      clearTimeout(timer);
      useCloud.setState({ busy: false, problem: disconnected });
    } else void syncNow();
  });
  setInterval(() => { if (AppState.currentState === 'active') void syncNow(); }, 120000);
}
