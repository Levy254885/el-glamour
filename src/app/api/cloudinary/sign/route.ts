import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { signUpload } from '@/lib/cloudinary';
export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { kind } = await req.json().catch(() => ({ kind: 'products' }));
  const folder = ['products', 'banners', 'collections', 'editorial', 'brand'].includes(kind) ? `eleg-lamour/${kind}` : 'eleg-lamour/products';
  const s = signUpload(folder);
  return s ? NextResponse.json(s) : NextResponse.json({ error: 'Cloudinary not configured' }, { status: 503 });
}
