// Server-side Firebase access over REST. The firebase-admin SDK cannot run on Cloudflare Workers (it generates code at runtime).
import { Firestore } from './firestore-rest';
import { authClient } from './firebase-auth-rest';

export { FieldValue } from './firestore-values';
export { Firestore, Transaction } from './firestore-rest';

const REQUIRED = ['FIREBASE_ADMIN_PROJECT_ID', 'FIREBASE_ADMIN_CLIENT_EMAIL', 'FIREBASE_ADMIN_PRIVATE_KEY'];
/** Names (never values) of required admin variables that this running deployment cannot see. */
export const missingAdminEnv = () => REQUIRED.filter((k) => !process.env[k]?.trim());
export const adminConfigured = missingAdminEnv().length === 0;

function assertConfigured() { if (missingAdminEnv().length) throw new Error('Firebase Admin is not configured'); }
const firestore = new Firestore();
export const db = (): Firestore => { assertConfigured(); return firestore; };
export const adminAuth = () => { assertConfigured(); return authClient; };
