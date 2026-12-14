import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrate, type Database } from '../src/database/connection';
import { Repository } from '../src/database/repository';

export function connect(path = ':memory:') {
  const sql = new DatabaseSync(path);
  const db: Database = {
    execSync: statement => sql.exec(statement),
    runSync: (statement, ...params) => ({ changes: Number(sql.prepare(statement).run(...params).changes) }),
    getAllSync: <T>(statement: string, ...params: (string | number | null)[]) => sql.prepare(statement).all(...params) as T[],
    getFirstSync: <T>(statement: string, ...params: (string | number | null)[]) =>
      (sql.prepare(statement).get(...params) as T | undefined) ?? null,
  };
  migrate(db);
  return { db, sql, repo: new Repository(db, randomUUID, () => new Date(2026, 11, 9, 3, 15)) };
}

