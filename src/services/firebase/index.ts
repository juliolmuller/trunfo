import { type FirebaseOptions, getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(firebaseApp);
export const database = getDatabase(firebaseApp);

async function initializeTelemetry(): Promise<void> {
  const [{ getAnalytics, isSupported }, { getPerformance }] = await Promise.all([
    import('firebase/analytics'),
    import('firebase/performance'),
  ]);

  if (await isSupported()) {
    getAnalytics(firebaseApp);
  }

  getPerformance(firebaseApp);
}

if (import.meta.env.PROD) {
  initializeTelemetry().catch((error: unknown) => {
    console.error('Failed to initialize Firebase telemetry', error);
  });
}
