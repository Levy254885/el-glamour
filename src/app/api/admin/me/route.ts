import { NextResponse } from 'next/server';
import { missingAdminEnv, db } from '@/lib/firebase-admin';
import { verifyUser } from '@/lib/auth';
// Tells the admin UI who is signed in and what they may do. Server routes still enforce permissions independently.
export async function GET(req: Request) {
  const missing = missingAdminEnv();
  if (missing.length) return NextResponse.json({ error: `This deployment cannot see: ${missing.join(', ')}. (Environment: ${process.env.VERCEL_ENV ?? 'unknown'}, address: ${req.headers.get('host')}). In Vercel → Settings → Environment Variables, make sure each is ticked for this environment, then redeploy.`, code: 'no_admin_env' }, { status: 500 });
  try {
    const t = await verifyUser(req);
    if (!t) return NextResponse.json({ error: 'Your sign-in token was rejected. Check the FIREBASE_ADMIN_* values belong to the same Firebase project as NEXT_PUBLIC_FIREBASE_*, then sign in again.', code: 'bad_token' }, { status: 401 });
    const a = await db().collection('admin_users').doc(t.uid).get();
    if (!a.exists) return NextResponse.json({ error: `No admin_users document with ID ${t.uid}`, code: 'no_admin_doc', uid: t.uid }, { status: 403 });
    const d = a.data()!;
    if (d.active === false) return NextResponse.json({ error: 'This admin account is marked inactive', code: 'inactive' }, { status: 403 });
    return NextResponse.json({ uid: t.uid, email: t.email ?? d.email ?? '', role: d.role, permissions: d.permissions ?? [] });
  } catch (e) { return NextResponse.json({ error: `Server error: ${(e as Error).message}`, code: 'server_error' }, { status: 500 }); }
}
