import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';
const strip = (id: string, d: FirebaseFirestore.DocumentData) => { const { accessToken, txRef, txRefs, ...rest } = d; void accessToken; void txRef; void txRefs; return { id, ...rest }; };
// GET ?id=&t=  (guest tracking via secret token)  or authenticated list of own orders
export async function GET(req: Request) {
  const u = new URL(req.url); const id = u.searchParams.get('id'); const t = u.searchParams.get('t');
  const user = await verifyUser(req);
  if (id) {
    const s = await db().collection('orders').doc(id).get(); const d = s.data();
    if (!d || !((t && d.accessToken === t) || (user && d.uid === user.uid))) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(strip(s.id, d));
  }
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const q = await db().collection('orders').where('uid', '==', user.uid).orderBy('createdAt', 'desc').limit(50).get();
  return NextResponse.json(q.docs.map((d) => strip(d.id, d.data())));
}
