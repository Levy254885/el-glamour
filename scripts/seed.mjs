// Seeds DEMO inventory (10 units per stocked demo variant). Products/collections fall back to built-in demo data until you add real ones in /admin.
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
initializeApp({ credential: cert({ projectId: process.env.FIREBASE_ADMIN_PROJECT_ID, clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL, privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n') }) });
const db = getFirestore();
const stocked = { d1: 'SSD', d3: 'PMS', d4: 'SBB', d5: 'WLT', d7: 'LCS' };
const colors = { SSD: ['BLU', 'BLA'], PMS: ['CHA'], SBB: ['IVO', 'BLU'], WLT: ['BLA'], LCS: ['IVO'] };
const fix = { SSD: ['BLU', 'BLA'] };
for (const [pid, pre] of Object.entries(stocked)) for (const c of colors[pre]) for (const s of ['XS', 'S', 'M', 'L']) {
  const sku = `${pre}-${c}-${s}`; await db.collection('inventory').doc(sku).set({ sku, productId: pid, onHand: 10, reserved: 0, lowStockThreshold: 2, demo: true }, { merge: true });
}
void fix; console.log('Seeded demo inventory. NOTE: SKU prefixes use the first 3 letters of colour names; verify against /admin/inventory.');
