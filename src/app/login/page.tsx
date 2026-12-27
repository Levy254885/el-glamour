'use client';
import { useState } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { clientAuth, clientConfigured } from '@/lib/firebase-client';
export default function Login() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('');
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setMsg('');
    if (!clientConfigured) { setErr('Accounts are not enabled yet (Firebase keys missing).'); return; }
    try {
      const a = clientAuth();
      if (mode === 'reset') { await sendPasswordResetEmail(a, email); setMsg('If that email has an account, a reset link is on its way.'); return; }
      if (mode === 'up') { const c = await createUserWithEmailAndPassword(a, email, pw); if (name) await updateProfile(c.user, { displayName: name }); }
      else await signInWithEmailAndPassword(a, email, pw);
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.href = next && next.startsWith('/') ? next : '/account';
    } catch (x) { setErr((x as Error).message.includes('auth/') ? 'Those details did not work. Please check and try again.' : 'Something went wrong.'); }
  }
  return (
    <div className="mx-auto max-w-sm px-4 py-16"><h1 className="text-center font-serif text-3xl">{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Reset password'}</h1>
      <form onSubmit={go} className="mt-8 space-y-5">
        {mode === 'up' && <label className="block"><span className="label">Full name</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>}
        <label className="block"><span className="label">Email</span><input required type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        {mode !== 'reset' && <label className="block"><span className="label">Password</span><input required minLength={8} type="password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></label>}
        {err && <p role="alert" className="text-[13px] text-[#b3261e]">{err}</p>}{msg && <p role="status" className="text-[13px] text-gold">{msg}</p>}
        <button className="btn w-full">{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Register' : 'Send reset link'}</button>
      </form>
      <div className="mt-6 flex justify-between text-[12px]"><button className="underline" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Create an account' : 'Back to sign in'}</button>{mode === 'in' && <button className="underline" onClick={() => setMode('reset')}>Forgot password?</button>}</div></div>
  );
}
