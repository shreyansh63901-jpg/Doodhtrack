import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging';

const firebaseEnv = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseEnv.apiKey &&
    firebaseEnv.authDomain &&
    firebaseEnv.projectId &&
    firebaseEnv.appId
);

export const isFcmConfigured = Boolean(isFirebaseConfigured && firebaseEnv.vapidKey);

export const isDemoModeEnabled =
  import.meta.env.VITE_ENABLE_DEMO_MODE === 'true' || !isFirebaseConfigured;

export const firebasePublicConfig = {
  apiKey: firebaseEnv.apiKey ?? '',
  authDomain: firebaseEnv.authDomain ?? '',
  projectId: firebaseEnv.projectId ?? '',
  storageBucket: firebaseEnv.storageBucket ?? '',
  messagingSenderId: firebaseEnv.messagingSenderId ?? '',
  appId: firebaseEnv.appId ?? '',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let functionsInstance: Functions | null = null;
let emulatorsConnected = false;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
} | null {
  if (!isFirebaseConfigured) return null;

  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebasePublicConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    functionsInstance = getFunctions(appInstance, 'asia-south1');

    if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' && !emulatorsConnected) {
      connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080);
      connectFunctionsEmulator(functionsInstance, '127.0.0.1', 5001);
      emulatorsConnected = true;
    }
  }

  return {
    app: appInstance,
    auth: authInstance!,
    db: dbInstance!,
    functions: functionsInstance!,
  };
}

export async function getFirebaseMessagingIfSupported(): Promise<Messaging | null> {
  if (!isFcmConfigured) return null;
  const services = getFirebaseServices();
  if (!services) return null;
  const supported = await isSupported();
  if (!supported) return null;
  return getMessaging(services.app);
}

/** Register FCM service worker and pass public config safely when credentials exist. */
export async function registerMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    if (isFirebaseConfigured && registration.active) {
      registration.active.postMessage({ type: 'INIT_FIREBASE', config: firebasePublicConfig });
    }
    return registration;
  } catch (err) {
    console.warn('[DoodhTrack] Service worker registration skipped:', err);
    return null;
  }
}

export const vapidKey = firebaseEnv.vapidKey ?? '';
