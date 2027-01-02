'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { authClient } from '../../lib/auth-client';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup' | 'verify' | 'reset' | 'password'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const auth = authClient();
  useEffect(() => {
    if (!auth) return;
    try {
      const pending = sessionStorage.getItem('briefready:pending-email');
      if (pending) { setEmail(pending); setMode('verify'); }
    } catch { /* Users can still verify without storage. */ }
    const { data } = auth.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('password');
    });
    return () => data.subscription.unsubscribe();
  }, [auth]);
  useEffect(() => {
    if (mode !== 'verify') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [mode]);
  function choose(next: typeof mode) {
    setMode(next); setMessage(''); setPassword(''); setCode('');
    try { sessionStorage.removeItem('briefready:pending-email'); } catch { /* Optional convenience only. */ }
  }
  function cooldown() { const time = Date.now(); setNow(time); setRetryAt(time + 60000); }
  const remaining = Math.max(0, Math.ceil((retryAt - now) / 1000));
  async function resend() {
    if (!auth || busy || remaining) return;
    setBusy(true); setMessage('');
    try {
      const { error } = await auth.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
      if (error) setMessage('Could not send another code. Please wait a minute and try again.');
      else { cooldown(); setCode(''); setMessage('A new code was sent. Use the most recent code in your inbox.'); }
    } catch { setMessage('Could not reach the account service. Please try again.'); }
    finally { setBusy(false); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!auth || busy) return;
    setBusy(true); setMessage('');
    try {
      if (mode === 'login') {
        const { error } = await auth.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          setMessage('Could not sign in. Check your email, password and email verification.');
          if (error.code === 'email_not_confirmed') { setMode('verify'); setPassword(''); setCode(''); setMessage('Verify your email to finish signing up. Choose Resend code if you need a new code.'); }
          return;
        }
        window.location.assign('/');
      } else if (mode === 'signup') {
        const address = email.trim().toLowerCase();
        const { data, error } = await auth.auth.signUp({ email: address, password });
        if (error) {
          setMessage(error.status === 429
            ? 'Too many requests. Please wait before trying again.'
            : error.code === 'email_address_not_authorized' || error.code === 'unexpected_failure'
              ? 'Verification code could not be sent. Please try again later. Judge access remains available.'
              : 'Could not create the account. Please try again later or sign in if you already registered.');
          return;
        }
        if (data.session) window.location.assign('/');
        else {
          try { sessionStorage.setItem('briefready:pending-email', address); } catch { /* Optional convenience only. */ }
          setEmail(address); setPassword(''); setCode(''); setMode('verify'); cooldown(); setMessage('Check your inbox for your verification code. It may take a moment to arrive.');
        }
      } else if (mode === 'verify') {
        if (!/^\d{6,8}$/.test(code)) { setMessage('Enter the numeric code from your email.'); return; }
        const { data, error } = await auth.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type: 'email' });
        if (error || !data.session) { setMessage('That code is incorrect or has expired. Check your latest email or resend the code.'); return; }
        try { sessionStorage.removeItem('briefready:pending-email'); } catch { /* Optional convenience only. */ }
        setCode('');
        window.location.assign('/');
      } else if (mode === 'reset') {
        const { error } = await auth.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/login' });
        setMessage(error ? 'Could not request a reset. Please try again later.' : 'If this email has an account, a password reset link will arrive shortly.');
      } else {
        const { error } = await auth.auth.updateUser({ password });
        if (error) setMessage('Could not update the password. Request a new reset link and try again.');
        else { setPassword(''); setMode('login'); setMessage('Password updated. You can sign in with your new password.'); }
      }
    } catch { setMessage('Could not reach the account service. Please try again.'); }
    finally { setBusy(false); }
  }
  const title = mode === 'signup' ? 'Create your account' : mode === 'verify' ? 'Enter your verification code' : mode === 'reset' ? 'Reset your password' : mode === 'password' ? 'Choose a new password' : 'Welcome back';
  return <main className="loginShell">
    <Link className="brand" href="/">BriefReady</Link>
    <section className="panel loginCard">
      <h1>{title}</h1>
      <p>Review client requests with clearer scope and fewer open questions.</p>
      {!auth ? <p className="notice" role="status">Account sign-in is not available yet. You can use all review tools immediately through judge access or return to the workspace.</p> : <>
        <form onSubmit={submit} className="loginForm">
          {mode !== 'password' && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} disabled={busy || mode === 'verify'} /></label>}
          {mode === 'verify' && <>
            <label>Verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" minLength={6} maxLength={8} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} required disabled={busy} /></label>
            <small>Enter the code from your latest BriefReady email. Check spam if it has not arrived.</small>
          </>}
          {mode !== 'reset' && mode !== 'verify' && <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} required disabled={busy} /></label>}
          {(mode === 'signup' || mode === 'password') && <small>Use at least 12 characters.</small>}
          <button className="primary" disabled={busy || (mode === 'verify' && !/^\d{6,8}$/.test(code))}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'verify' ? 'Verify email' : mode === 'reset' ? 'Send reset link' : mode === 'password' ? 'Update password' : 'Sign in'}</button>
        </form>
        {message && <p role="status" aria-live="polite">{message}</p>}
        <div className="accessActions">
          <button className="link" disabled={busy} onClick={() => choose(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Create an account' : 'Back to sign in'}</button>
          {mode === 'login' && <button className="link" disabled={busy} onClick={() => choose('reset')}>Forgot password?</button>}
          {mode === 'verify' && <>
            <button className="link" disabled={busy || remaining > 0} onClick={resend}>{remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}</button>
            <button className="link" disabled={busy} onClick={() => choose('signup')}>Change email address</button>
          </>}
        </div>
      </>}
      <hr />
      <Link className="judgeEntry" href="/?mode=judge">Continue as judge</Link>
      <p className="loginNote">Judge access opens the complete review workspace without an account. It does not grant administrative access. Drafts stay in this browser, including when signed in.</p>
      <Link href="/">Back to workspace</Link>
    </section>
  </main>;
}
