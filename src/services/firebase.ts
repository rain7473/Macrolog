import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, initializeAuth, type Persistence } from 'firebase/auth';
import * as authSdk from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore/lite';
import { credentials } from './credentials';

const host = __DEV__ ? process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST : undefined;
const config = host ? {
  apiKey: 'demo-macrolog', projectId: 'demo-macrolog', appId: 'demo-macrolog',
} : {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function createBackend() {
  if (!config.apiKey || !config.projectId || !config.appId) return null;
  if (getApps().length) return { auth: getAuth(getApp()), firestore: getFirestore(getApp()) };
  const app = initializeApp(config);
  // The public typings omit the React Native conditional export selected by Metro.
  const native = authSdk as typeof authSdk & {
    getReactNativePersistence(storage: typeof credentials): Persistence;
  };
  const auth = initializeAuth(app, { persistence: native.getReactNativePersistence(credentials) });
  const firestore = getFirestore(app);
  if (host) {
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(firestore, host, 8085);
  }
  return { auth, firestore };
}

export const backend = createBackend();
