import { type FirebaseApp, initializeApp } from 'firebase/app';
import { type Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  type Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const env = import.meta.env;

/**
 * Development (`bun run dev`) and the end-to-end build (`--mode emulator`) talk
 * to the Firebase Emulator Suite under the demo project, which needs no
 * credentials and never touches production data.
 */
export const usesEmulators =
  env.MODE === 'development' || env.VITE_FIREBASE_USE_EMULATORS === 'true';

const EMULATOR_HOST = '127.0.0.1';

/**
 * The emulators keep each project's data apart. Development uses `demo-trunfo`;
 * the end-to-end build uses its own project (`.env.emulator`), so the tests,
 * which clear their data, never touch the development data.
 */
const EMULATOR_PROJECT = env.VITE_FIREBASE_EMULATOR_PROJECT ?? 'demo-trunfo';

const config = usesEmulators
  ? {
      apiKey: 'demo-api-key',
      authDomain: `${EMULATOR_PROJECT}.firebaseapp.com`,
      projectId: EMULATOR_PROJECT,
      appId: 'demo-app',
    }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
      measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
    };

export const app: FirebaseApp = initializeApp(config);

export const auth: Auth = getAuth(app);

/**
 * The persistent cache keeps the last known state of a match on the device, so
 * a match can be shown offline, marked as possibly out of date.
 */
export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (usesEmulators) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, EMULATOR_HOST, 8180);
}

/**
 * Loads Analytics after the app is up, in production only, so it never delays
 * the first screen.
 */
export function startAnalytics(): void {
  if (usesEmulators || !config.measurementId) {
    return;
  }

  import('firebase/analytics').then(async ({ getAnalytics, isSupported }) => {
    if (await isSupported()) {
      getAnalytics(app);
    }
  });
}
