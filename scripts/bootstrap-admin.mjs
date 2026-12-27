// One-time owner creation. Reads credentials from env (never hardcoded). Run: npm run bootstrap-admin
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
const need = ['FIREBASE_ADMIN_PROJECT_ID', 'FIREBASE_ADMIN_CLIENT_EMAIL', 'FIREBASE_ADMIN_PRIVATE_KEY', 'BOOTSTRAP_ADMIN_EMAIL'];
for (const k of need) if (!process.env[k]) { console.error(`Missing ${k}`); process.exit(1); }
initializeApp({ credential: cert({ projectId: process.env.FIREBASE_ADMIN_PROJECT_ID, clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL, privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n') }) });
const auth = getAuth(); const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
let user;
try { user = await auth.getUserByEmail(email); }
catch { if (!process.env.BOOTSTRAP_ADMIN_PASSWORD) { console.error('User does not exist: set BOOTSTRAP_ADMIN_PASSWORD (min 8 chars) once.'); process.exit(1); } user = await auth.createUser({ email, password: process.env.BOOTSTRAP_ADMIN_PASSWORD, emailVerified: true }); }
await getFirestore().collection('admin_users').doc(user.uid).set({ uid: user.uid, email, role: 'owner', permissions: [], active: true, createdAt: Date.now() });
console.log(`Owner ready: ${email} (uid ${user.uid}). Remove BOOTSTRAP_ADMIN_PASSWORD from your env now.`);
