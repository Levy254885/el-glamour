const API = 'https://api.flutterwave.com/v3';
const key = () => { const k = process.env.FLW_SECRET_KEY; if (!k) throw new Error('FLW_SECRET_KEY missing'); return k; };
export const flwConfigured = () => Boolean(process.env.FLW_SECRET_KEY);

export async function initPayment(p: { txRef: string; amount: number; currency: string; email: string; name: string; phone?: string; redirectUrl: string; country: string; meta: Record<string, string> }) {
  // M-Pesa is only offered for KES + Kenya; cards otherwise. Flutterwave validates final availability for your account.
  const options = p.currency === 'KES' && p.country === 'KE' ? 'mpesa,card' : 'card';
  const r = await fetch(`${API}/payments`, {
    method: 'POST', headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ tx_ref: p.txRef, amount: p.amount, currency: p.currency, redirect_url: p.redirectUrl, payment_options: options, customer: { email: p.email, name: p.name, phonenumber: p.phone }, customizations: { title: 'ELEG LAMOUR', description: 'Order payment' }, meta: p.meta }),
  });
  const j = await r.json();
  if (!r.ok || j.status !== 'success') throw new Error(j.message ?? 'Flutterwave init failed');
  return j.data.link as string;
}
/** Server-side verification by our own tx_ref. Never trust redirect query params. */
export async function verifyByRef(txRef: string) {
  const r = await fetch(`${API}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`, { headers: { Authorization: `Bearer ${key()}` }, cache: 'no-store' });
  const j = await r.json();
  return j?.status === 'success' ? (j.data as { id: number; status: string; amount: number; currency: string; tx_ref: string; flw_ref: string; payment_type?: string }) : null;
}
export async function refund(transactionId: number, amount?: number) {
  const r = await fetch(`${API}/transactions/${transactionId}/refund`, { method: 'POST', headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(amount ? { amount } : {}) });
  return r.json();
}
