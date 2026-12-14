import { v4 } from './migrations/v4';
import { v3 } from './migrations/v3';
import { v2 } from './migrations/v2';
import { v1 } from './migrations/v1';

type Parameter = string | number | null;

export interface Database {
  execSync(sql: string): void;
  runSync(sql: string, ...parameters: Parameter[]): { changes: number };
  getAllSync<T>(sql: string, ...parameters: Parameter[]): T[];
  getFirstSync<T>(sql: string, ...parameters: Parameter[]): T | null;
}

export function transaction<T>(db: Database, operation: () => T): T {
  db.execSync('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.execSync('COMMIT');
    return result;
  } catch (error) {
    db.execSync('ROLLBACK');
    throw error;
  }
}

const migrations = [v1, v2, v3, v4];

export function migrate(db: Database) {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
  transaction(db, () => {
    const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
    if (version > migrations.length) throw new Error('Actualiza MacroLog para abrir estos datos.');
    for (const [i, sql] of migrations.entries()) {
      if (i >= version) db.execSync(sql);
    }
    db.execSync(`PRAGMA user_version = ${migrations.length}`);
  });
}
