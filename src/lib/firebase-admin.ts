import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

const REQUIRED = ['FIREBASE_ADMIN_PROJECT_ID', 'FIREBASE_ADMIN_CLIENT_EMAIL', 'FIREBASE_ADMIN_PRIVATE_KEY'];
/** Names (never values) of required admin variables that this running deployment cannot see. */
export const missingAdminEnv = () => REQUIRED.filter((k) => !process.env[k]?.trim());
export const adminConfigured = missingAdminEnv().length === 0;

let app: App | null = null;
function getApp(): App {
  if (app) return app;
  if (missingAdminEnv().length) throw new Error('Firebase Admin is not configured');
  // Tolerate keys pasted with wrapping quotes or literal "\n" sequences.
  const key = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
  app = getApps()[0] ?? initializeApp({ credential: cert({ projectId: process.env.FIREBASE_ADMIN_PROJECT_ID!.trim(), clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL!.trim(), privateKey: key }) });
  return app;
}
export const db = (): Firestore => getFirestore(getApp());
export const adminAuth = (): Auth => getAuth(getApp());
