import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

// Public Firebase Web App configuration for project "gymmangmentsysyem".
// Can be overridden via VITE_FIREBASE_* environment variables (e.g., on Render).
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDAAbzX6aw8dEXr66MIBgxZgqDwQwhVJh4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'gymmangmentsysyem.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gymmangmentsysyem',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gymmangmentsysyem.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '909822705729',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:909822705729:web:876b711f7e227526b606c0',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage, firebaseConfig };
