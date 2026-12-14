import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { estimate, request } from './estimate';

initializeApp();
const key = defineSecret('OPENAI_API_KEY');

// Private collection denied by the default Firestore rules. Count attempts, including failed requests.
async function quota(uid: string) {
  const db = getFirestore();
  const day = new Date().toISOString().slice(0, 10);
  const refs = [db.doc('estimate_limits/' + day), db.doc('estimate_limits/' + day + '_' + uid)];
  await db.runTransaction(async tx => {
    const docs = await tx.getAll(...refs);
    docs.forEach((doc, i) => {
      const count = Number(doc.get('count') ?? 0);
      if (count >= (i ? 20 : 200)) throw new HttpsError('resource-exhausted', 'Límite diario alcanzado.');
      tx.set(doc.ref, { count: count + 1, expires: Timestamp.fromMillis(Date.now() + 172800000) });
    });
  });
}

export const estimateMeal = onCall({
  region: 'us-east1', secrets: [key], maxInstances: 2, concurrency: 4, timeoutSeconds: 60,
}, async event => {
  if (!event.auth) throw new HttpsError('unauthenticated', 'Se requiere una cuenta.');
  if (event.data?.checkAvailability === true) return { ready: !!key.value() };
  const input = request.safeParse(event.data);
  if (!input.success) throw new HttpsError('invalid-argument', 'Comprueba el texto o la foto.');
  const apiKey = key.value();
  if (!apiKey) throw new HttpsError('failed-precondition', 'Servicio sin configurar.');
  await quota(event.auth.uid);
  try { return await estimate(input.data, apiKey); }
  catch { throw new HttpsError('unavailable', 'No fue posible estimar la comida.'); }
});
