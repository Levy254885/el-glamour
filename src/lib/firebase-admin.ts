import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

const REQUIRED = ['FIREBASE_ADMIN_PROJECT_ID', 'FIREBASE_ADMIN_CLIENT_EMAIL', 'FIREBASE_ADMIN_PRIVATE_KEY'];
/** Names (never values) of required admin variables that this running deployment cannot see. */
export const missingAdminEnv = () => REQUIRED.filter((k) => !process.env[k]?.trim());
export const adminConfigured = missingAdminEnv().length === 0;

let app: App | null = null;
let fs: Firestore | null = null;
function getApp(): App {
  if (app) return app;
  if (missingAdminEnv().length) throw new Error('Firebase Admin is not configured');
  // Tolerate keys pasted with wrapping quotes or literal "\n" sequences.
  const key = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  app = getApps()[0] ?? initializeApp({ credential: cert({ projectId: process.env.FIREBASE_ADMIN_PROJECT_ID!.trim(), clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL!.trim(), privateKey: key }) });
  return app;
}
export const db = (): Firestore => {
  if (fs) return fs;
  const f = getFirestore(getApp());
  // Skip fields whose value is undefined instead of failing the whole write. settings() may only be called once; ignore if already initialised.
  try { f.settings({ ignoreUndefinedProperties: true }); } catch { /* already initialised */ }
  fs = f;
  return fs;
};
export const adminAuth = (): Auth => getAuth(getApp());
