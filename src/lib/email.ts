import { Resend } from 'resend';
const wrap = (title: string, body: string) => `<div style="background:#FAF8F4;padding:32px;font-family:Helvetica,Arial,sans-serif;color:#151515"><div style="max-width:560px;margin:auto;background:#fff;padding:32px"><div style="font-family:Georgia,serif;letter-spacing:.2em;font-size:22px;text-align:center;border-bottom:1px solid #C5A46D;padding-bottom:16px">ELEG LAMOUR</div><h2 style="font-family:Georgia,serif;font-weight:400">${title}</h2>${body}<p style="font-size:12px;color:#777;margin-top:32px">Pieces of Eleglamour · @eleglamour_</p></div></div>`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const templates = {
  orderConfirmation: (n: string, name: string, total: string, url: string) => ({ subject: `Order ${n} received`, html: wrap('Thank you for your order', `<p>Hi ${esc(name)}, we have received order <b>${esc(n)}</b> (${esc(total)}).</p><p><a href="${url}">Track your order</a></p>`) }),
  paymentConfirmation: (n: string, name: string) => ({ subject: `Payment confirmed — ${n}`, html: wrap('Payment confirmed', `<p>Hi ${esc(name)}, payment for order <b>${esc(n)}</b> is confirmed. We are preparing your order.</p>`) }),
  paymentFailed: (n: string, name: string) => ({ subject: `Payment unsuccessful — ${n}`, html: wrap('Payment unsuccessful', `<p>Hi ${esc(name)}, payment for order <b>${esc(n)}</b> was not completed. Your items have been released; you can try again from your bag.</p>`) }),
  update: (n: string, name: string, headline: string, msg: string) => ({ subject: `${headline} — ${n}`, html: wrap(headline, `<p>Hi ${esc(name)}, ${esc(msg)}</p>`) }),
  welcome: (name: string) => ({ subject: 'Welcome to ELEG LAMOUR', html: wrap('Welcome', `<p>Hi ${esc(name)}, your account is ready.</p>`) }),
  contactAck: (name: string) => ({ subject: 'We received your message', html: wrap('Thank you', `<p>Hi ${esc(name)}, our team will reply shortly.</p>`) }),
};
export async function sendEmail(to: string, t: { subject: string; html: string }) {
  if (!process.env.RESEND_API_KEY) { console.warn('[email] RESEND_API_KEY missing; skipped:', t.subject); return false; }
  try { await new Resend(process.env.RESEND_API_KEY).emails.send({ from: process.env.EMAIL_FROM ?? 'ELEG LAMOUR <onboarding@resend.dev>', to, subject: t.subject, html: t.html }); return true; }
  catch (e) { console.error('[email] failed', e); return false; }
}
