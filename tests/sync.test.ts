import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from './sqlite';
import { profile, targets } from './fixtures';
import { synchronize, syncStatus, resolveConflicts } from '../src/sync/engine';

test('la cola sobrevive a errores y conserva cambios hechos durante la subida', async context => {
  const { db, repo, sql } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  await assert.rejects(synchronize(db, {
    async pull() { throw new Error('Sin conexión'); }, async commit() { return false; },
  }));
  assert.equal(syncStatus(db).pending, 3);
  const commits: string[] = [];
  await synchronize(db, {
    async pull() { return []; },
    async commit(_, batch) {
      commits.push(batch.find(item => item.key === 'profile_main')!.token);
      if (commits.length === 1) repo.updateProfile({ ...profile, name: 'Cambio durante subida' });
      return true;
    },
  });
  assert.equal(new Set(commits).size, 2);
  assert.equal(syncStatus(db).pending, 0);
});

test('conflicto al reconectar, conservar cambios locales y reintentar una transacción', async context => {
  const { db, repo, sql } = connect();
  context.after(() => sql.close());
  repo.onboard(profile, targets);
  let attempts = 0;
  const remote = {
    async pull(cursor: number) {
      return cursor ? [] : [{ key: 'profile_main', token: 'x'.repeat(32), revision: 1, payload: null }];
    },
    async commit() { return ++attempts > 1; },
  };
  let imports = 0;
  const refresh = () => { imports += 1; };
  await synchronize(db, remote, () => true, refresh);
  assert.equal(imports, 1);
  assert.equal(syncStatus(db).conflicts, 1);
  resolveConflicts(db, false);
  assert.equal(db.getFirstSync('SELECT * FROM sync_conflicts'), null);
  await synchronize(db, remote, () => true, refresh);
  assert.equal(imports, 1, 'una sincronización sin datos nuevos no vuelve a cargar el diario');
  assert.equal(syncStatus(db).pending, 0);
  assert.deepEqual(repo.profile(), profile);
});
