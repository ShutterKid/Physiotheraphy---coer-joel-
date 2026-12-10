import { FirebaseOptions } from 'firebase/app';

/**
 * Web app config from the Firebase console:
 * Project settings → General → Your apps → (Web app) → SDK setup and configuration → Config.
 * These values identify the project; they are not secret (access is controlled by database.rules.json).
 */
export const FIREBASE_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyDHQp7r4gpmnKPCiXD2DiovCNCjvrMqPlc',
  authDomain: 'physio-866fb.firebaseapp.com',
  databaseURL: 'https://physio-866fb-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'physio-866fb',
  storageBucket: 'physio-866fb.firebasestorage.app',
  messagingSenderId: '751410318513',
  appId: '1:751410318513:web:1b5821e4250af4313ea690',
};

/** Top-level nodes ("tables") in the Realtime Database. */
export const PATHS = {
  /** patients/{phone} — one entry per patient. */
  patients: 'patients',
  /** bookings/{id} — one entry per booking. */
  bookings: 'bookings',
  /** settings/schedule — weekly hours, slot length and per-date lunch breaks. */
  schedule: 'settings/schedule',
} as const;

export const isFirebaseConfigured = () => !!FIREBASE_CONFIG.databaseURL && !FIREBASE_CONFIG.projectId?.startsWith('PASTE_');
