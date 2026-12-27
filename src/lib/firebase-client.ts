'use client';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
export const clientConfigured = Boolean(cfg.apiKey && cfg.projectId);
export function clientAuth() {
  if (!clientConfigured) throw new Error('Firebase client is not configured');
  const app = getApps()[0] ?? initializeApp(cfg);
  return getAuth(app);
}
export async function authHeader(): Promise<Record<string, string>> {
  if (!clientConfigured) return {};
  const u = clientAuth().currentUser;
  return u ? { Authorization: `Bearer ${await u.getIdToken()}` } : {};
}
