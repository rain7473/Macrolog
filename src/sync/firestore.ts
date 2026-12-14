import { collection, doc, getDocs, query, runTransaction, serverTimestamp, where, type Firestore } from 'firebase/firestore/lite';
import { z } from 'zod';
import type { Remote } from './engine';

const record = z.object({
  token: z.string().length(32), payload: z.string().nullable(), revision: z.number().int().positive(),
});

export function firestoreRemote(db: Firestore, uid: string): Remote {
  const journal = doc(db, 'journals', uid);
  const records = collection(journal, 'records');
  return {
    async pull(cursor) {
      const changes = await getDocs(query(records, where('revision', '>', cursor)));
      return changes.docs.map(row => ({ key: row.id, ...record.parse(row.data()) }));
    },
    async commit(cursor, rows) {
      return runTransaction(db, async tx => {
        const current = await tx.get(journal);
        if ((current.data()?.revision ?? 0) !== cursor) return false;
        const revision = cursor + 1;
        tx.set(journal, { revision });
        for (const { key, payload, token } of rows) {
          tx.set(doc(records, key), { revision, payload, token, modified: serverTimestamp() });
        }
        return true;
      });
    },
  };
}
