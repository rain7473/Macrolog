import { transaction, type Database } from '../database/connection';
import { allKeys, applyRecord, order, snapshot } from './records';

export interface Change { key: string; token: string; payload: string | null }
export interface RemoteChange extends Change { revision: number }
export interface Remote {
  pull(cursor: number): Promise<RemoteChange[]>;
  commit(cursor: number, rows: Change[]): Promise<boolean>;
}
type Pending = { key: string; token: string; conflict: number };

export function syncStatus(db: Database) {
  const state = db.getFirstSync<{ cursor: number; last_sync: string | null }>('SELECT cursor,last_sync FROM sync_state')!;
  const counts = db.getFirstSync<{ pending: number; conflicts: number }>(
    'SELECT count(*) AS pending, coalesce(sum(conflict),0) AS conflicts FROM sync_queue')!;
  return { ...state, ...counts };
}

export function importGuest(guest: Database, account: Database) {
  transaction(account, () => {
    if (account.getFirstSync('SELECT 1 FROM profiles')) throw new Error('Ya existe un diario');
    for (const key of allKeys(guest)) applyRecord(account, key, snapshot(guest, key));
  });
}

function priority(key: string) {
  return key === 'reset_main' ? -1 : order(key);
}

function pending(db: Database) {
  return db.getAllSync<Pending>('SELECT key, token, conflict FROM sync_queue')
    .sort((a,b) => priority(a.key) - priority(b.key));
}

function ingest(db: Database, incoming: RemoteChange[]) {
  transaction(db, () => {
    db.runSync('UPDATE sync_state SET applying=1');
    const reset = incoming.find(change => change.key === 'reset_main');
    const localReset = db.getFirstSync<{ token: string }>("SELECT token FROM sync_queue WHERE key='reset_main'");
    if (reset && !localReset) {
      // A remote wipe invalidates edits made offline against the previous diary.
      db.runSync('DELETE FROM profiles');
      db.runSync('DELETE FROM sync_queue');
    }
    if (reset && localReset?.token === reset.token) db.runSync("DELETE FROM sync_queue WHERE key='reset_main'");
    const local = new Map(pending(db).map(row => [row.key, row]));
    let cursor = syncStatus(db).cursor;
    for (const row of incoming.sort((a,b) => priority(a.key) - priority(b.key))) {
      cursor = Math.max(cursor, row.revision);
      if (row.key === 'reset_main' || (reset && row.revision < reset.revision)) continue;
      const dirty = local.get(row.key);
      if (localReset && reset?.token !== localReset.token) {
        if (!dirty && row.payload !== null) {
          db.runSync('INSERT INTO sync_queue(key,token) VALUES (?,lower(hex(randomblob(16))))', row.key);
        }
        continue;
      }
      if (dirty && dirty.token !== row.token && snapshot(db, row.key) !== row.payload) {
        db.runSync('UPDATE sync_queue SET conflict=1 WHERE key=?', row.key);
        db.runSync('INSERT OR REPLACE INTO sync_conflicts VALUES (?,?)', row.key, row.payload);
        continue;
      }
      if (!dirty) applyRecord(db, row.key, row.payload);
      db.runSync('DELETE FROM sync_queue WHERE key=?', row.key);
    }
    db.runSync('UPDATE sync_state SET applying=0, cursor=?', cursor);
  });
}

export function resolveConflicts(db: Database, useRemote: boolean) {
  transaction(db, () => {
    db.runSync('UPDATE sync_state SET applying=1');
    const conflicts = db.getAllSync<{ key: string; payload: string | null }>('SELECT * FROM sync_conflicts');
    db.runSync('DELETE FROM sync_conflicts');
    for (const { key, payload } of conflicts.sort((a,b) => order(a.key) - order(b.key))) {
      if (useRemote) {
        applyRecord(db, key, payload);
        db.runSync('DELETE FROM sync_queue WHERE key=?', key);
      } else db.runSync('UPDATE sync_queue SET conflict=0 WHERE key=?', key);
    }
    db.runSync('UPDATE sync_state SET applying=0');
  });
}

export async function synchronize(db: Database, remote: Remote, active = () => true, onImport?: () => void) {
  let retries = 0;
  while (active()) {
    const cursor = syncStatus(db).cursor;
    const incoming = await remote.pull(cursor);
    if (!active()) return;
    if (incoming.length) {
      ingest(db, incoming);
      onImport?.();
    }
    const batch: Change[] = [];
    let size = 0;
    for (const row of pending(db)) {
      if (row.conflict) continue;
      const payload = row.key === 'reset_main' ? null : snapshot(db, row.key);
      size += payload?.length ?? 1;
      if (batch.length >= 100 || (size > 450000 && batch.length)) break;
      batch.push({ key: row.key, token: row.token, payload });
    }
    if (!batch.length) {
      db.runSync('UPDATE sync_state SET last_sync=?', new Date().toISOString());
      return;
    }
    const base = syncStatus(db).cursor;
    const committed = await remote.commit(base, batch);
    if (!active()) return;
    if (!committed) {
      if (++retries > 5) throw new Error('Hay escrituras simultáneas');
      continue;
    }
    retries = 0;
    transaction(db, () => {
      for (const row of batch) db.runSync('DELETE FROM sync_queue WHERE key=? AND token=?', row.key, row.token);
      db.runSync('UPDATE sync_state SET cursor=?', base + 1);
    });
  }
}
